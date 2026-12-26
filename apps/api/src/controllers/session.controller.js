const {
  validateScenario,
} = require("../services/validation-runner.service");

const {
  getSandbox,
  resetSandbox,
} = require("../services/sandbox.service");

const {
  runSetupScript,
} = require("../services/docker.service");

const createSingleFlight =
  require("../services/single-flight");

const {
  emitScenarioStarted,
  emitScenarioCompleted,
} = require("../services/scenario-analytics.service");

const {
  captureSimulatorError,
} = require("../services/analytics.service");

const runValidationSingleFlight =
  createSingleFlight();

/* =========================================
   VALIDATE SESSION
========================================= */

const validateSession = async (req, res) => {
  try {
    if (req.sandbox.status === "starting") {
      return res.status(409).json({
        success: false,
        message: "Scenario is still preparing.",
      });
    }

    if (req.sandbox.status === "failed") {
      return res.status(409).json({
        success: false,
        message: "Scenario preparation failed.",
      });
    }

    if (req.sandbox.status === "resetting") {
      return res.json({
        success: false,
        resetting: true,
        message:
          "Scenario is currently resetting.",
      });
    }

    const validatingRunId = req.sandbox.analyticsRunId;
    const result = await runValidationSingleFlight(
      req.params.sessionId,
      () =>
        validateScenario(
          req.params.sessionId
        )
    );

    if (!result) {
      return res.status(404).json({
        message: "Session not found",
      });
    }

    if (
      result.success === true &&
      req.sandbox.analyticsRunId === validatingRunId
    ) {
      emitScenarioCompleted(req.sandbox);
    }

    res.json(result);
  } catch (error) {
    captureSimulatorError(req.sandbox, "other");

    console.error(
      "Validation failed:",
      error
    );

    res.status(500).json({
      message: "Validation failed",
    });
  }
};

/* =========================================
   GET SESSION
========================================= */

const getSession = (req, res) => {
  const sandbox = getSandbox(
    req.params.sessionId
  );

  if (!sandbox) {
    return res.status(404).json({
      message: "Session not found",
    });
  }

  res.json({
    sessionId: sandbox.sessionId,
    scenarioId: sandbox.scenarioId,
    status: sandbox.status,
    accessToken: sandbox.accessToken,
  });
};

/* =========================================
   RESET SESSION
========================================= */

const resetSession = async (req, res) => {
  const sessionId =
    req.params.sessionId;
  const resetStartedAt = Date.now();

  try {
    const sandbox =
      getSandbox(sessionId);

    if (!sandbox) {
      return res.status(404).json({
        message: "Session not found",
      });
    }

    if (
      sandbox.status === "starting" ||
      !sandbox.containerId
    ) {
      return res.status(409).json({
        success: false,
        message: "Scenario is not ready to reset.",
      });
    }

    /*
     * Prevent multiple resets from running
     * against the same sandbox at once.
     */
    if (
      sandbox.status ===
      "resetting"
    ) {
      return res.status(409).json({
        success: false,
        message:
          "Session is already resetting.",
      });
    }

    console.log(
      `Resetting session ${sessionId}`
    );

    /*
     * Mark the sandbox as resetting BEFORE
     * changing anything inside the container.
     */
    sandbox.status = "resetting";

    /*
     * setup.sh owns the actual repository reset.
     *
     * The shared backend does not know how a
     * particular scenario should be initialized.
     */
    const setupOutput =
      await runSetupScript(
        sandbox.containerId,
        sandbox.scenarioId,
        "reset"
      );

    /*
     * Reset generic session state after the
     * scenario setup completed successfully.
     */
    resetSandbox(sessionId);

    /*
     * Preserve the fresh setup output.
     */
    sandbox.setupOutput =
      typeof setupOutput === "string"
        ? setupOutput
        : "";

    emitScenarioStarted(sandbox);

    console.log(
      `Session ${sessionId} reset successfully in ${Date.now() - resetStartedAt}ms`
    );

    res.json({
      success: true,
      message:
        "Scenario reset successfully.",
    });
  } catch (error) {
    console.error(
      `Reset failed after ${Date.now() - resetStartedAt}ms:`,
      error
    );

    /*
     * Never leave the sandbox permanently
     * stuck in "resetting" after a failure.
     */
    const sandbox =
      getSandbox(sessionId);

    captureSimulatorError(sandbox, "docker");

    if (sandbox) {
      sandbox.status = sandbox.containerId
        ? "created"
        : "failed";
    }

    res.status(500).json({
      success: false,
      message:
        "Failed to reset scenario.",
    });
  }
};

module.exports = {
  validateSession,
  getSession,
  resetSession,
};
