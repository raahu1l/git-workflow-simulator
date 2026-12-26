const WebSocket = require("ws");

const { execFile } = require("child_process");

const {
  getSandbox,
} = require("./services/sandbox.service");

const {
  startTerminal,
} = require("./services/docker.service");

const {
  recordSandboxAction,
  incrementSandboxAttempt,
} = require("./services/sandbox.service");

const {
  createSubmittedLineTracker,
} = require("./services/command-analytics");

const {
  captureEvent,
  captureSimulatorError,
} = require("./services/analytics.service");

const {
  maxWebSocketMessageBytes,
} = require("./config");

const setupWebSocket = (server) => {
  const wss = new WebSocket.Server({
    server,
    maxPayload: maxWebSocketMessageBytes,
  });

  wss.on("connection", (ws) => {
    console.log("Client connected");

    let terminal = null;
    let terminalSessionId = null;
    let authorizedSessionId = null;
    let shuttingDown = false;

    /*
     * =========================================
     * COMMAND BUFFER
     * =========================================
     *
     * Stores what the learner is typing until
     * Enter is pressed.
     *
     * This is intentionally generic.
     * The WebSocket layer does NOT know anything
     * about Git or individual scenarios.
     */
    let commandBuffer = "";

    const trackSubmittedLine =
      createSubmittedLineTracker((submittedLine) => {
        const sandbox = incrementSandboxAttempt(
          authorizedSessionId
        );

        if (!sandbox?.analyticsDistinctId) {
          return;
        }

        const commandCategory =
          /^git(?:\s|$)/i.test(submittedLine) &&
          !/[|;&<>]/.test(submittedLine)
            ? "git"
            : "other";

        void captureEvent(
          "command_executed",
          sandbox.analyticsDistinctId,
          {
            scenario_id: sandbox.scenarioId,
            scenario_run_id: sandbox.analyticsRunId,
            run_number: sandbox.runNumber,
            attempt_count: sandbox.attemptCount,
            command_category: commandCategory,
          }
        );
      });

    ws.send(
      JSON.stringify({
        type: "info",
        data:
          "Connected to Git Workflow Simulator!\r\n",
      })
    );

    /* =========================================
       SEND MESSAGE SAFELY
    ========================================== */

    const send = (message) => {
      if (
        !shuttingDown &&
        ws.readyState === WebSocket.OPEN
      ) {
        try {
          ws.send(JSON.stringify(message));
        } catch (error) {
          captureSimulatorError(
            getSandbox(authorizedSessionId),
            "websocket"
          );
          console.error(
            "WebSocket send error:",
            error
          );
        }
      }
    };

    /* =========================================
       RECORD SUBMITTED COMMAND
    ========================================== */

    const recordSubmittedCommand = (
      sessionId
    ) => {
      const command = commandBuffer.trim();

      commandBuffer = "";

      if (!command) {
        return;
      }

      /*
       * Ignore terminal escape sequences or
       * other non-command input.
       *
       * We only record normal submitted text.
       */
      const cleanedCommand = command
        .replace(
          /\x1b\[[0-9;?]*[ -/]*[@-~]/g,
          ""
        )
        .trim();

      if (!cleanedCommand) {
        return;
      }

      console.log(
        `Learner command recorded [${sessionId}]`
      );

      recordSandboxAction(
        sessionId,
        cleanedCommand
      );
    };

    /* =========================================
       DESTROY TERMINAL SAFELY
    ========================================== */

    const destroyTerminal = () => {
      const oldTerminal = terminal;

      if (!oldTerminal) {
        terminalSessionId = null;
        return;
      }

      terminal = null;
      terminalSessionId = null;

      /*
       * Clear command state when the terminal
       * itself is destroyed.
       */
      commandBuffer = "";

      /*
       * Windows:
       * terminate process tree directly.
       */
      if (process.platform === "win32") {
        const pid = oldTerminal.pid;

        if (!pid) {
          console.log(
            "Terminal has no PID; skipping process cleanup."
          );

          return;
        }

        console.log(
          `Stopping terminal process tree (PID ${pid})`
        );

        execFile(
          "taskkill",
          [
            "/PID",
            String(pid),
            "/T",
            "/F",
          ],
          {
            windowsHide: true,
          },
          (error) => {
            if (error) {
              console.log(
                `Terminal process cleanup finished: ${error.message}`
              );

              return;
            }

            console.log(
              `Terminal process tree stopped (PID ${pid})`
            );
          }
        );

        return;
      }

      /*
       * Linux/macOS
       */
      try {
        oldTerminal.kill();
      } catch (error) {
        console.log(
          "Terminal already exited during cleanup."
        );
      }
    };

    /* =========================================
       CREATE TERMINAL
    ========================================== */

    const ensureTerminal = (sessionId) => {
      if (shuttingDown) {
        return null;
      }

      /*
       * Reuse terminal for same session.
       */
      if (
        terminal &&
        terminalSessionId === sessionId
      ) {
        return terminal;
      }

      /*
       * One terminal per WebSocket.
       */
      if (terminal) {
        destroyTerminal();
      }

      const sandbox = getSandbox(sessionId);

      if (
        !sandbox ||
        sandbox.status !== "created"
      ) {
        send({
          type: "error",
          data: "Session is not ready.\r\n",
        });

        return null;
      }

      let newTerminal;
      const ptyStartedAt = Date.now();

      try {
        newTerminal = startTerminal(
          sandbox.containerId
        );
      } catch (error) {
        captureSimulatorError(
          getSandbox(sessionId),
          "terminal"
        );
        console.error(
          `Failed to start terminal for session ${sessionId} after ${Date.now() - ptyStartedAt}ms:`,
          error
        );

        send({
          type: "error",
          data:
            `Failed to start terminal: ${error.message}\r\n`,
        });

        return null;
      }

      console.log(
        `PTY created for session ${sessionId} in ${Date.now() - ptyStartedAt}ms`
      );

      terminal = newTerminal;
      terminalSessionId = sessionId;

      /*
       * Fresh terminal means fresh input buffer.
       */
      commandBuffer = "";

      const firstOutputStartedAt = Date.now();
      let firstOutputLogged = false;

      /* =========================================
         PTY OUTPUT → WEBSOCKET
      ========================================== */

      newTerminal.onData((output) => {
        if (
          !firstOutputLogged &&
          terminal === newTerminal
        ) {
          firstOutputLogged = true;
          console.log(
            `PTY first output for session ${sessionId} in ${Date.now() - firstOutputStartedAt}ms`
          );
        }

        if (
          shuttingDown ||
          terminal !== newTerminal ||
          ws.readyState !== WebSocket.OPEN
        ) {
          return;
        }

        try {
          ws.send(
            JSON.stringify({
              type: "output",
              data: output,
            })
          );
        } catch (error) {
          captureSimulatorError(
            getSandbox(sessionId),
            "websocket"
          );
          console.error(
            "PTY output send error:",
            error
          );
        }
      });

      /* =========================================
         PTY EXIT
      ========================================== */

      newTerminal.onExit(
        ({ exitCode, signal }) => {
          console.log(
            `Terminal exited with code ${exitCode}${
              signal
                ? ` (signal ${signal})`
                : ""
            }`
          );

          if (terminal !== newTerminal) {
            return;
          }

          terminal = null;
          terminalSessionId = null;
          commandBuffer = "";

          if (
            !shuttingDown &&
            ws.readyState === WebSocket.OPEN
          ) {
            try {
              ws.send(
                JSON.stringify({
                  type: "info",
                  data:
                    `\r\nTerminal exited (${exitCode}).\r\n`,
                })
              );
            } catch (error) {
              console.error(
                "Failed to send PTY exit message:",
                error
              );
            }
          }
        }
      );

      return newTerminal;
    };

    /* =========================================
       WEBSOCKET MESSAGE
    ========================================== */

    ws.on("message", (message) => {
      if (shuttingDown) {
        return;
      }

      try {
        const rawMessage =
          message.toString();

        const data =
          JSON.parse(rawMessage);

        /* =====================================
           TERMINAL INPUT
        ====================================== */

        if (data.type === "input") {
          if (
            typeof data.data !== "string" ||
            data.data.length > maxWebSocketMessageBytes
          ) {
            return;
          }

          const sandbox = getSandbox(
            data.sessionId
          );

          if (
            !sandbox ||
            sandbox.accessToken !== data.token
          ) {
            send({
              type: "error",
              data: "Invalid session token.\r\n",
            });
            return;
          }

          if (
            authorizedSessionId &&
            authorizedSessionId !== data.sessionId
          ) {
            send({
              type: "error",
              data: "This connection is already bound to another session.\r\n",
            });
            return;
          }

          authorizedSessionId = data.sessionId;

          const pty = ensureTerminal(
            data.sessionId
          );

          if (!pty) {
            return;
          }

          if (
            shuttingDown ||
            terminal !== pty
          ) {
            return;
          }

          /*
           * =====================================
           * GENERIC COMMAND TRACKING
           * =====================================
           *
           * Record the command when Enter is
           * pressed.
           *
           * We don't record every keystroke.
           */

          const input = data.data;

          trackSubmittedLine(input);

          /*
           * Ctrl+C:
           * cancel the current command buffer.
           */
          if (input.includes("\u0003")) {
            commandBuffer = "";
          }

          /*
           * Backspace.
           */
          if (
            input.includes("\u007f") ||
            input.includes("\b")
          ) {
            commandBuffer =
              commandBuffer.slice(
                0,
                -1
              );
          }

          /*
           * Add normal printable characters.
           *
           * Ignore escape sequences used by
           * arrows/function keys.
           */
          const printable = input
            .replace(
              /\x1b\[[0-9;?]*[ -/]*[@-~]/g,
              ""
            )
            .replace(
              /[\r\n\u0003\u007f\b]/g,
              ""
            );

          if (printable) {
            commandBuffer += printable;
          }

          /*
           * Enter submits the command.
           */
          if (
            input.includes("\r") ||
            input.includes("\n")
          ) {
            recordSubmittedCommand(
              data.sessionId
            );
          }

          try {
            pty.write(input);
          } catch (error) {
            captureSimulatorError(
              getSandbox(data.sessionId),
              "terminal"
            );
            if (!shuttingDown) {
              console.error(
                "PTY write error:",
                error
              );
            }
          }

          return;
        }

        /* =====================================
           TERMINAL RESIZE
        ====================================== */

        if (data.type === "resize") {
          const sandbox = getSandbox(
            data.sessionId
          );

          if (
            !sandbox ||
            sandbox.accessToken !== data.token ||
            (authorizedSessionId &&
              authorizedSessionId !== data.sessionId)
          ) {
            return;
          }

          authorizedSessionId = data.sessionId;

          const pty = ensureTerminal(
            data.sessionId
          );

          if (!pty) {
            return;
          }

          const cols = Number(
            data.cols
          );

          const rows = Number(
            data.rows
          );

          if (
            !Number.isInteger(cols) ||
            !Number.isInteger(rows) ||
            cols <= 0 ||
            rows <= 0
          ) {
            return;
          }

          if (
            shuttingDown ||
            terminal !== pty
          ) {
            return;
          }

          try {
            pty.resize(cols, rows);
          } catch (error) {
            if (!shuttingDown) {
              console.error(
                "PTY resize error:",
                error
              );
            }
          }

          return;
        }

        console.log(
          "Unknown WebSocket message type:",
          data.type
        );
      } catch (error) {
        if (shuttingDown) {
          return;
        }

        console.error(
          "WebSocket message error:",
          error
        );

        send({
          type: "error",
          data:
            `Server error: ${error.message}\r\n`,
        });
      }
    });

    /* =========================================
       CLIENT DISCONNECTED
    ========================================== */

    ws.on("close", () => {
      console.log(
        "Client disconnected"
      );

      shuttingDown = true;

      destroyTerminal();
    });

    /* =========================================
       CLIENT ERROR
    ========================================== */

    ws.on("error", (error) => {
      captureSimulatorError(
        getSandbox(authorizedSessionId),
        "websocket"
      );
      console.error(
        "WebSocket error:",
        error.message
      );
    });
  });
};

module.exports = {
  setupWebSocket,
};
