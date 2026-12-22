const createSingleFlight = () => {
  const inFlight = new Map();

  return (key, operation) => {
    const existing = inFlight.get(key);

    if (existing) {
      return existing;
    }

    const promise = Promise.resolve()
      .then(operation)
      .finally(() => {
        if (inFlight.get(key) === promise) {
          inFlight.delete(key);
        }
      });

    inFlight.set(key, promise);

    return promise;
  };
};

module.exports = createSingleFlight;
