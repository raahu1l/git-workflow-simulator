import assert from "node:assert/strict";
import { test } from "node:test";

import { startSequentialPolling } from "./sequential-poller.mjs";

const delay = (duration) =>
  new Promise((resolve) =>
    setTimeout(resolve, duration)
  );

const waitFor = async (predicate) => {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (predicate()) {
      return;
    }

    await delay(2);
  }

  assert.fail("Condition was not reached");
};

test("slow validation never overlaps the next automatic request", async (t) => {
  const pendingResults = [];
  let requests = 0;
  let activeRequests = 0;
  let maximumActiveRequests = 0;

  const stop = startSequentialPolling({
    intervalMs: 5,
    poll: () => {
      requests += 1;
      activeRequests += 1;
      maximumActiveRequests = Math.max(
        maximumActiveRequests,
        activeRequests
      );

      return new Promise((resolve) => {
        pendingResults.push((result) => {
          activeRequests -= 1;
          resolve(result);
        });
      });
    },
    onResult: () => true,
    onError: (error) => {
      throw error;
    },
  });

  t.after(stop);

  await waitFor(() => requests === 1);
  await delay(20);
  assert.equal(requests, 1);

  pendingResults[0]({});
  await waitFor(() => requests === 2);

  assert.equal(maximumActiveRequests, 1);
});

test("polling stops when all milestone progress is complete", async () => {
  let requests = 0;

  const stop = startSequentialPolling({
    intervalMs: 5,
    poll: async () => {
      requests += 1;
      return { complete: true };
    },
    onResult: (result) => !result.complete,
    onError: (error) => {
      throw error;
    },
  });

  await delay(20);
  stop();

  assert.equal(requests, 1);
});

test("session cleanup or unmount aborts a pending request and ignores its stale result", async (t) => {
  let resolvePoll;
  let signal;
  let resultUpdates = 0;

  const stop = startSequentialPolling({
    intervalMs: 5,
    poll: (requestSignal) => {
      signal = requestSignal;
      return new Promise((resolve) => {
        resolvePoll = resolve;
      });
    },
    onResult: () => {
      resultUpdates += 1;
      return true;
    },
    onError: (error) => {
      throw error;
    },
  });

  t.after(stop);
  await waitFor(() => resolvePoll !== undefined);

  stop();
  resolvePoll({ stale: true });
  await delay(5);

  assert.equal(signal.aborted, true);
  assert.equal(resultUpdates, 0);
});

test("polling does not reschedule after the session becomes ineligible", async () => {
  let eligible = true;
  let requests = 0;

  const stop = startSequentialPolling({
    intervalMs: 5,
    shouldContinue: () => eligible,
    poll: async () => {
      requests += 1;
      return {};
    },
    onResult: () => {
      eligible = false;
      return true;
    },
    onError: (error) => {
      throw error;
    },
  });

  await delay(20);
  stop();

  assert.equal(requests, 1);
});
