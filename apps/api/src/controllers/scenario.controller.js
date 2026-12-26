const {
  getAllScenarios,
  getScenarioById,
} = require("../services/scenario.service");

const {
  startScenarioRunner,
} = require("../services/scenario-runner.service");

const {
  captureEvent,
} = require("../services/analytics.service");

const listScenarios = (req, res) => {
  const scenarios = getAllScenarios();

  res.json(scenarios);
};

const getScenario = (req, res) => {
  const { id } = req.params;

  const scenario = getScenarioById(id);

  if (!scenario) {
    return res.status(404).json({
      message: "Scenario not found",
    });
  }

  res.json(scenario);
};

const startScenarioById = async (req, res) => {
  try {
    const suppliedDistinctId =
      req.get("x-posthog-distinct-id") || "";
    const analyticsDistinctId =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        suppliedDistinctId
      )
        ? suppliedDistinctId
        : "";
    const sandbox = await startScenarioRunner(
      req.params.id,
      analyticsDistinctId
    );

    if (!sandbox) {
      return res.status(404).json({
        message: "Scenario not found",
      });
    }

    const publicSandbox = { ...sandbox };
    delete publicSandbox.analyticsDistinctId;
    delete publicSandbox.analyticsRunId;
    delete publicSandbox.runNumber;
    delete publicSandbox.runStartedAt;
    delete publicSandbox.runStartEventEmitted;
    delete publicSandbox.attemptCount;
    delete publicSandbox.completedAt;
    delete publicSandbox.reportedErrorCategories;

    res.status(201).json(publicSandbox);
  } catch (error) {
    console.error(error);

    const distinctId = req.get("x-posthog-distinct-id") || "";
    const scenarioId = req.params.id;

    void captureEvent("simulator_error", distinctId, {
      scenario_id: scenarioId,
      error_category: "other",
    });

    res.status(500).json({
      message: "Failed to start scenario",
    });
  }
};

module.exports = {
  listScenarios,
  getScenario,
  startScenarioById,
};
