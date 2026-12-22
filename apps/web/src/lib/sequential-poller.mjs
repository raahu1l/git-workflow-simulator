export function startSequentialPolling({
  intervalMs,
  poll,
  onResult,
  onError,
  shouldContinue = () => true,
}) {
  let stopped = false;
  let timer = null;
  let activeController = null;

  const stop = () => {
    if (stopped) {
      return;
    }

    stopped = true;

    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }

    activeController?.abort();
  };

  const scheduleNext = () => {
    if (
      stopped ||
      !shouldContinue()
    ) {
      return;
    }

    timer = setTimeout(() => {
      timer = null;
      void run();
    }, intervalMs);
  };

  const run = async () => {
    if (
      stopped ||
      !shouldContinue()
    ) {
      return;
    }

    const controller = new AbortController();
    activeController = controller;

    try {
      const result = await poll(
        controller.signal
      );

      if (
        stopped ||
        controller.signal.aborted
      ) {
        return;
      }

      if (onResult(result) === false) {
        stop();
      }
    } catch (error) {
      if (
        !stopped &&
        !controller.signal.aborted
      ) {
        onError(error);
      }
    } finally {
      if (activeController === controller) {
        activeController = null;
      }

      scheduleNext();
    }
  };

  void run();

  return stop;
}
