const crypto = require("crypto");

const { sessions } = require("../store/sessions");

const {
  sessionTtlMs,
} = require("../config");

/* =========================================
   CREATE SANDBOX
========================================= */

const createSandbox = (
  scenarioId,
  containerId = null,
  status = "created",
  analyticsDistinctId = ""
) => {
  const sessionId = crypto.randomUUID();
  const accessToken = crypto.randomBytes(32).toString("hex");

  const createdAt = new Date();

  const expiresAt = new Date(
    createdAt.getTime() + sessionTtlMs
  );

  const sandbox = {
    sessionId,
    scenarioId,
    status,
    createdAt: createdAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
    containerId,
    accessToken,

    /*
     * Generic learner action history.
     *
     * Kept separate from scenario validation.
     */
    actions: [],

    /*
     * Raw stdout captured from this session's
     * most recent setup.sh run.
     */
    setupOutput: "",
    analyticsDistinctId,
    runNumber: 1,
    analyticsRunId: crypto.randomUUID(),
    runStartedAt: null,
    runStartEventEmitted: false,
    attemptCount: 0,
    completedAt: null,
    reportedErrorCategories: new Set(),
  };

  sessions[sessionId] = sandbox;

  return sandbox;
};

/* =========================================
   GET SANDBOX
========================================= */

const getSandbox = (sessionId) => {
  return sessions[sessionId];
};

/* =========================================
   UPDATE SANDBOX STATUS
========================================= */

const updateSandboxStatus = (
  sessionId,
  status
) => {
  const sandbox = sessions[sessionId];

  if (!sandbox) {
    return null;
  }

  sandbox.status = status;

  return sandbox;
};

/* =========================================
   RECORD LEARNER ACTION
========================================= */

const recordSandboxAction = (
  sessionId,
  action
) => {
  const sandbox = sessions[sessionId];

  if (!sandbox) {
    return null;
  }

  if (
    typeof action !== "string" ||
    !action.trim()
  ) {
    return sandbox;
  }

  if (!Array.isArray(sandbox.actions)) {
    sandbox.actions = [];
  }

  sandbox.actions.push(action.trim());

  return sandbox;
};

const incrementSandboxAttempt = (sessionId) => {
  const sandbox = sessions[sessionId];

  if (!sandbox) {
    return null;
  }

  sandbox.attemptCount =
    (Number.isInteger(sandbox.attemptCount)
      ? sandbox.attemptCount
      : 0) + 1;

  return sandbox;
};

const startSandboxRun = (sessionId) => {
  const sandbox = sessions[sessionId];

  if (!sandbox || sandbox.runStartEventEmitted) {
    return null;
  }

  sandbox.runStartedAt = Date.now();
  sandbox.runStartEventEmitted = true;

  return {
    scenarioRunId: sandbox.analyticsRunId,
    runNumber: sandbox.runNumber,
  };
};

const completeSandboxRun = (sessionId) => {
  const sandbox = sessions[sessionId];

  if (
    !sandbox ||
    !sandbox.runStartEventEmitted ||
    sandbox.completedAt !== null
  ) {
    return null;
  }

  sandbox.completedAt = Date.now();

  return {
    scenarioRunId: sandbox.analyticsRunId,
    attemptCount: sandbox.attemptCount,
    completionDurationMs: Math.max(
      0,
      sandbox.completedAt - sandbox.runStartedAt
    ),
  };
};

/* =========================================
   RESET SANDBOX
========================================= */

const resetSandbox = (sessionId) => {
  const sandbox = sessions[sessionId];

  if (!sandbox) {
    return null;
  }

  sandbox.status = "created";

  /*
   * A fresh scenario means a fresh action
   * history as well.
   */
  sandbox.actions = [];

  /*
   * Previously captured setup output is stale
   * until the new setup.sh run completes.
   */
  sandbox.setupOutput = "";

  sandbox.runNumber += 1;
  sandbox.analyticsRunId = crypto.randomUUID();
  sandbox.runStartedAt = null;
  sandbox.runStartEventEmitted = false;
  sandbox.attemptCount = 0;
  sandbox.completedAt = null;
  sandbox.reportedErrorCategories = new Set();

  return sandbox;
};

/* =========================================
   DELETE SANDBOX
========================================= */

const deleteSandbox = (sessionId) => {
  const sandbox = sessions[sessionId];

  if (!sandbox) {
    return null;
  }

  delete sessions[sessionId];

  return sandbox;
};

const getAllSandboxes = () =>
  Object.values(sessions);

module.exports = {
  createSandbox,
  getSandbox,
  updateSandboxStatus,
  recordSandboxAction,
  incrementSandboxAttempt,
  startSandboxRun,
  completeSandboxRun,
  resetSandbox,
  deleteSandbox,
  getAllSandboxes,
};
