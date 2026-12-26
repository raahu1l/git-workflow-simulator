const assert = require("node:assert/strict");
const { test } = require("node:test");

const {
  createSandbox,
  incrementSandboxAttempt,
  startSandboxRun,
  completeSandboxRun,
  resetSandbox,
  deleteSandbox,
} = require("../src/services/sandbox.service");
const {
  createSubmittedLineTracker,
} = require("../src/services/command-analytics");

const scenarioRunner =
  require("../src/services/scenario-runner.service");
const originalStartScenarioRunner =
  scenarioRunner.startScenarioRunner;
let capturedStartArguments;
scenarioRunner.startScenarioRunner = async (...args) => {
  capturedStartArguments = args;
  return {
    sessionId: "internal-session-id",
    accessToken: "session-secret",
    scenarioId: "scenario-test",
    analyticsDistinctId: args[1],
    analyticsRunId: "123e4567-e89b-42d3-a456-426614174001",
    runNumber: 1,
    runStartedAt: null,
    runStartEventEmitted: false,
    attemptCount: 0,
    completedAt: null,
    reportedErrorCategories: new Set(),
  };
};
delete require.cache[
  require.resolve("../src/controllers/scenario.controller")
];
const { startScenarioById } = require(
  "../src/controllers/scenario.controller"
);
scenarioRunner.startScenarioRunner =
  originalStartScenarioRunner;

test("run starts and completions are deduplicated and reset creates a fresh run", () => {
  const distinctId = "123e4567-e89b-42d3-a456-426614174000";
  const sandbox = createSandbox(
    "scenario-test",
    null,
    "starting",
    distinctId
  );
  const firstRunId = sandbox.analyticsRunId;

  assert.equal(sandbox.analyticsDistinctId, distinctId);
  assert.deepEqual(startSandboxRun(sandbox.sessionId), {
    scenarioRunId: firstRunId,
    runNumber: 1,
  });
  assert.equal(startSandboxRun(sandbox.sessionId), null);

  const trackSubmittedLine = createSubmittedLineTracker(() => {
    incrementSandboxAttempt(sandbox.sessionId);
  });
  trackSubmittedLine("git status\r\ngit log\r");
  const completion = completeSandboxRun(sandbox.sessionId);

  assert.equal(completion.attemptCount, 2);
  assert.ok(completion.completionDurationMs >= 0);
  assert.equal(completeSandboxRun(sandbox.sessionId), null);

  resetSandbox(sandbox.sessionId);
  assert.notEqual(sandbox.analyticsRunId, firstRunId);
  assert.equal(sandbox.runNumber, 2);
  assert.equal(sandbox.attemptCount, 0);
  assert.equal(sandbox.completedAt, null);
  assert.deepEqual(startSandboxRun(sandbox.sessionId), {
    scenarioRunId: sandbox.analyticsRunId,
    runNumber: 2,
  });

  deleteSandbox(sandbox.sessionId);
});

test("submitted-line tracker counts nonempty lines across paste and key events", () => {
  const submittedLines = [];
  const trackLine = createSubmittedLineTracker((line) => {
    submittedLines.push(line);
  });

  trackLine("git statuss");
  trackLine("\u007f\r\n   \nhello\u0003\ngit log\n");

  assert.deepEqual(submittedLines, [
    "git status",
    "git log",
  ]);

  trackLine("git commit -m safe\n\u001b[A\r");
  assert.deepEqual(submittedLines.slice(2), [
    "git commit -m safe",
    "history",
  ]);
});

test("scenario start associates the anonymous identity without returning analytics internals", async () => {
  const distinctId = "123e4567-e89b-42d3-a456-426614174000";
  const response = {
    statusCode: 200,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  await startScenarioById(
    {
      params: { id: "scenario-test" },
      get: () => distinctId,
    },
    response
  );

  assert.deepEqual(capturedStartArguments, [
    "scenario-test",
    distinctId,
  ]);
  assert.equal(response.statusCode, 201);
  assert.equal(response.body.sessionId, "internal-session-id");
  assert.equal(response.body.accessToken, "session-secret");
  assert.equal("analyticsDistinctId" in response.body, false);
  assert.equal("analyticsRunId" in response.body, false);
});

test("PostHog capture sends only allowlisted properties and anonymous identity", async () => {
  const originalToken = process.env.POSTHOG_PROJECT_TOKEN;
  const originalHost = process.env.POSTHOG_HOST;
  const configPath = require.resolve("../src/config");
  process.env.POSTHOG_PROJECT_TOKEN = "test-project-token";
  process.env.POSTHOG_HOST = "https://us.i.posthog.com";

  const analyticsPath =
    require.resolve("../src/services/analytics.service");
  delete require.cache[configPath];
  delete require.cache[analyticsPath];
  const {
    captureEvent,
    captureSimulatorError,
  } = require(analyticsPath);

  const originalFetch = global.fetch;
  const requestBodies = [];
  global.fetch = async (_url, options) => {
    requestBodies.push(JSON.parse(options.body));
    return { ok: true };
  };

  try {
    const result = await captureEvent(
      "command_executed",
      "123e4567-e89b-42d3-a456-426614174000",
      {
        scenario_id: "scenario-test",
        scenario_run_id: "123e4567-e89b-42d3-a456-426614174001",
        run_number: 1,
        attempt_count: 3,
        command_category: "git",
        raw_command: "git commit -m private input",
        terminal_output: "private terminal output",
        access_token: "private-session-token",
        docker_id: "private-container-id",
      }
    );

    assert.equal(result, true);
    const requestBody = requestBodies[0];
    assert.equal(requestBody.event, "command_executed");
    assert.equal(
      requestBody.distinct_id,
      "123e4567-e89b-42d3-a456-426614174000"
    );
    assert.deepEqual(requestBody.properties, {
      scenario_id: "scenario-test",
      scenario_run_id: "123e4567-e89b-42d3-a456-426614174001",
      run_number: 1,
      attempt_count: 3,
      command_category: "git",
      app_name: "git-workflow-simulator",
    });
    assert.equal(
      JSON.stringify(requestBody).includes("private"),
      false
    );

    const sandbox = {
      analyticsDistinctId:
        "123e4567-e89b-42d3-a456-426614174000",
      scenarioId: "scenario-test",
      analyticsRunId:
        "123e4567-e89b-42d3-a456-426614174001",
      reportedErrorCategories: new Set(),
    };
    captureSimulatorError(sandbox, "docker");
    captureSimulatorError(sandbox, "docker");
    captureSimulatorError(sandbox, "unbounded-category");
    await new Promise((resolve) => setImmediate(resolve));

    assert.equal(requestBodies.length, 3);
    assert.deepEqual(
      requestBodies.slice(1).map((body) =>
        body.properties.error_category
      ),
      ["docker", "other"]
    );
  } finally {
    global.fetch = originalFetch;
    if (originalToken === undefined) {
      delete process.env.POSTHOG_PROJECT_TOKEN;
    } else {
      process.env.POSTHOG_PROJECT_TOKEN = originalToken;
    }
    if (originalHost === undefined) {
      delete process.env.POSTHOG_HOST;
    } else {
      process.env.POSTHOG_HOST = originalHost;
    }
    delete require.cache[analyticsPath];
    delete require.cache[configPath];
  }
});
