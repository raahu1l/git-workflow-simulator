const assert = require("node:assert/strict");
const { test } = require("node:test");

const createSingleFlight =
  require("../src/services/single-flight");

test("automatic and manual validation share one in-flight result per session", async () => {
  const runSingleFlight = createSingleFlight();
  let resolveValidation;
  let validationRuns = 0;

  const automaticRequest = runSingleFlight(
    "session-a",
    () => {
      validationRuns += 1;
      return new Promise((resolve) => {
        resolveValidation = resolve;
      });
    }
  );

  const manualRequest = runSingleFlight(
    "session-a",
    () => {
      validationRuns += 1;
      return Promise.resolve({ success: false });
    }
  );

  assert.strictEqual(manualRequest, automaticRequest);
  assert.equal(validationRuns, 0);

  await Promise.resolve();
  assert.equal(validationRuns, 1);

  resolveValidation({ success: true });

  assert.deepEqual(
    await Promise.all([
      automaticRequest,
      manualRequest,
    ]),
    [
      { success: true },
      { success: true },
    ]
  );
});

test("validations for different sessions run concurrently", async () => {
  const runSingleFlight = createSingleFlight();
  const started = [];
  let releaseValidations;
  const validationGate = new Promise((resolve) => {
    releaseValidations = resolve;
  });

  const first = runSingleFlight(
    "session-a",
    async () => {
      started.push("session-a");
      await validationGate;
      return "a";
    }
  );

  const second = runSingleFlight(
    "session-b",
    async () => {
      started.push("session-b");
      await validationGate;
      return "b";
    }
  );

  await Promise.resolve();
  assert.deepEqual(started.sort(), [
    "session-a",
    "session-b",
  ]);

  releaseValidations();

  assert.deepEqual(
    await Promise.all([first, second]),
    ["a", "b"]
  );
});

test("a failed validation releases its session lock for retry", async () => {
  const runSingleFlight = createSingleFlight();
  let validationRuns = 0;

  await assert.rejects(
    runSingleFlight("session-a", async () => {
      validationRuns += 1;
      throw new Error("validation failed");
    }),
    /validation failed/
  );

  const retryResult = await runSingleFlight(
    "session-a",
    async () => {
      validationRuns += 1;
      return { success: true };
    }
  );

  assert.equal(validationRuns, 2);
  assert.deepEqual(retryResult, { success: true });
});
