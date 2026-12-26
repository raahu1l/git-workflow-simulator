const {
  createContainer,
  runSetupScript,
  destroyContainer,
} = require("./docker.service");

const {
  createSandbox,
  getSandbox,
  updateSandboxStatus,
} = require("./sandbox.service");

const {
  startScenario,
} = require("./scenario.service");

const {
  emitScenarioStarted,
} = require("./scenario-analytics.service");

const {
  captureSimulatorError,
} = require("./analytics.service");

/* =========================================
   START SCENARIO
========================================= */

const startScenarioRunner = async (
  scenarioId,
  analyticsDistinctId = ""
) => {
  const scenario =
    startScenario(scenarioId);

  if (!scenario) {
    return null;
  }

  /*
   * =========================================
   * CREATE SESSION IMMEDIATELY
   * =========================================
   *
   * No Docker work is awaited here.
   *
   * This allows the API to return the session
   * immediately.
   */

  const sandbox = createSandbox(
    scenario.id,
    null,
    "starting",
    analyticsDistinctId
  );

  /*
   * =========================================
   * PREPARE SANDBOX IN BACKGROUND
   * =========================================
   */

  (async () => {
    const startupStartedAt = Date.now();

    try {
      /*
       * Create Docker container.
       */
      const containerStartedAt = Date.now();
      const containerId =
        await createContainer();
      const containerDurationMs =
        Date.now() - containerStartedAt;

      /*
       * Session may have been deleted while
       * Docker was starting.
       */
      const currentSandbox =
        getSandbox(sandbox.sessionId);

      if (!currentSandbox) {
        await destroyContainer(containerId);
        return;
      }

      /*
       * Attach container to the session.
       */
      currentSandbox.containerId =
        containerId;

      /*
       * Run scenario setup.
       */
      const setupOutput = await runSetupScript(
        containerId,
        scenario.id,
        "startup"
      );

      /*
       * Persist the raw setup output on this
       * session's own sandbox record. See
       * sandbox.service.js and docker.service.js
       * for why this exists and why it is safe.
       */
      currentSandbox.setupOutput =
        typeof setupOutput === "string"
          ? setupOutput
          : "";

      /*
       * Scenario is now ready.
       */
      updateSandboxStatus(
        sandbox.sessionId,
        "created"
      );

      emitScenarioStarted(currentSandbox);

      console.log(
        `Scenario ${sandbox.sessionId} started successfully: container=${containerDurationMs}ms total=${Date.now() - startupStartedAt}ms`
      );
    } catch (error) {
      console.error(
        `Failed to prepare scenario ${sandbox.sessionId} after ${Date.now() - startupStartedAt}ms:`,
        error
      );

      updateSandboxStatus(
        sandbox.sessionId,
        "failed"
      );

      captureSimulatorError(
        getSandbox(sandbox.sessionId),
        "docker"
      );

      const currentSandbox = getSandbox(
        sandbox.sessionId
      );

      if (currentSandbox?.containerId) {
        await destroyContainer(
          currentSandbox.containerId
        );
        currentSandbox.containerId = null;
      }
    }
  })();

  /*
   * =========================================
   * RETURN IMMEDIATELY
   * =========================================
   */

  return sandbox;
};

module.exports = {
  startScenarioRunner,
};
