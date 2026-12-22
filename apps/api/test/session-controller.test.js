const assert = require("node:assert/strict");
const { test } = require("node:test");

const validationRunner =
  require("../src/services/validation-runner.service");
const originalValidateScenario =
  validationRunner.validateScenario;
let validationRuns = 0;
let resolveValidation;

validationRunner.validateScenario = () => {
  validationRuns += 1;
  return new Promise((resolve) => {
    resolveValidation = resolve;
  });
};

const controllerPath =
  require.resolve("../src/controllers/session.controller");
delete require.cache[controllerPath];
const { validateSession } = require(controllerPath);

validationRunner.validateScenario =
  originalValidateScenario;

const createResponse = () => ({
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
});

test("manual and automatic requests share validation and reset-state requests do no work", async () => {
  const request = {
    params: {
      sessionId: "session-a",
    },
    sandbox: {
      status: "created",
    },
  };
  const automaticResponse = createResponse();
  const manualResponse = createResponse();

  const automaticRequest = validateSession(
    request,
    automaticResponse
  );
  const manualRequest = validateSession(
    request,
    manualResponse
  );

  await Promise.resolve();
  assert.equal(validationRuns, 1);

  resolveValidation({ success: true });

  await Promise.all([
    automaticRequest,
    manualRequest,
  ]);

  assert.deepEqual(automaticResponse.body, {
    success: true,
  });
  assert.deepEqual(manualResponse.body, {
    success: true,
  });

  const resettingResponse = createResponse();
  await validateSession(
    {
      ...request,
      sandbox: {
        status: "resetting",
      },
    },
    resettingResponse
  );

  assert.equal(validationRuns, 1);
  assert.deepEqual(resettingResponse.body, {
    success: false,
    resetting: true,
    message: "Scenario is currently resetting.",
  });
});
