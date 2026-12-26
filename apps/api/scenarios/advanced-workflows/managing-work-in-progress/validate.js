module.exports = async ({
  executeCommand,
  containerId,
}) => {
  const git = async (command) =>
    executeCommand(containerId, `cd /workspace && ${command}`);

  const branchName = (await git("git branch --show-current")).trim();

  const mainBaseline = (
    await git("git rev-parse scenario-checkout-main-baseline")
  ).trim();

  const featureBaseline = (
    await git("git rev-parse scenario-checkout-feature-baseline")
  ).trim();

  const currentMain = (await git("git rev-parse main")).trim();
  const currentFeature = (await git("git rev-parse feature/checkout")).trim();

  const mainUnchanged = currentMain === mainBaseline;
  const featureUnchanged = currentFeature === featureBaseline;

  const status = (
    await git("git status --porcelain --untracked-files=all")
  ).trim();

  const workingTreeClean = status === "";

  const stashList = await git("git stash list --format=%gd%x09%gs");
  const stashEntries = stashList
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const stashCount = stashEntries.length;
  const hasOlderStash = stashEntries.some((entry) =>
    entry.includes("older work: payment integration notes")
  );

  const topStash = stashEntries[0] || "";
  const topStashRef = topStash.split("\t")[0] || "";

  const stashSnapshot = topStashRef
    ? await git(`git stash show --include-untracked -p '${topStashRef}'`)
    : "";

  const stashContainsCheckoutWork =
    stashSnapshot.includes("tax_rate = 0.08") &&
    stashSnapshot.includes("DEFAULT_TAX_RATE = 0.08") &&
    stashSnapshot.includes("tax calculation in progress") &&
    stashSnapshot.includes("checkout-test-cases.txt") &&
    stashSnapshot.includes("Applies the configured tax rate");

  const saveWork =
    workingTreeClean &&
    branchName === "feature/checkout" &&
    stashCount >= 2 &&
    hasOlderStash &&
    stashContainsCheckoutWork;

  // The branch-switch milestone is based on HEAD's reflog, not command history.
  const headReflog = await git("git reflog --format=%gs HEAD");
  const visitedMain = headReflog.includes("checkout: moving from feature/checkout to main");

  const returnedToFeature =
    visitedMain &&
    branchName === "feature/checkout" &&
    headReflog.includes("checkout: moving from main to feature/checkout");

  const mainBranchValid = currentMain === mainBaseline;

  const stagedFiles = (
    await git("git diff --cached --name-only")
  ).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);

  const unstagedFiles = (
    await git("git diff --name-only")
  ).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);

  const restoredCheckout = await git("cat src/checkout.py 2>/dev/null || true");
  const restoredTax = await git("cat src/tax.py 2>/dev/null || true");
  const restoredReadme = await git("cat README.md 2>/dev/null || true");
  const restoredDraft = await git("cat drafts/checkout-test-cases.txt 2>/dev/null || true");

  const stagedStateRestored = stagedFiles.includes("src/tax.py");
  const unstagedStateRestored =
    unstagedFiles.includes("src/checkout.py") &&
    unstagedFiles.includes("README.md");

  const untrackedStateRestored =
    (await git("git ls-files --others --exclude-standard"))
      .split(/\r?\n/)
      .map((line) => line.trim())
      .includes("drafts/checkout-test-cases.txt");

  const contentRestored =
    restoredCheckout.includes("tax_rate = 0.08") &&
    restoredTax.includes("DEFAULT_TAX_RATE = 0.08") &&
    restoredReadme.includes("tax calculation in progress") &&
    restoredDraft.includes("Applies the configured tax rate");

  const originalStashStillExists =
    stashCount >= 2 &&
    hasOlderStash &&
    stashEntries.some((entry) => entry.startsWith(topStashRef));

  const workRestored =
    branchName === "feature/checkout" &&
    returnedToFeature &&
    mainBranchValid &&
    stagedStateRestored &&
    unstagedStateRestored &&
    untrackedStateRestored &&
    contentRestored &&
    originalStashStillExists;

  const progress = {
    saveWork,
    returnedToFeature,
    workRestored,
  };

  if (workRestored) {
    return {
      success: true,
      progress,
      message:
        "Thanks, that's all I needed to check. Go ahead and pick your work back up.",
    };
  }

  if (saveWork) {
    return {
      success: false,
      progress,
      message:
        "Your work is safely stashed and the working directory is clean. Switch to main, then return to feature/checkout.",
    };
  }

  if (returnedToFeature && !workingTreeClean && !contentRestored) {
    return {
      success: false,
      progress,
      message:
        "You're back on the feature branch. Inspect the stash list and restore the checkout changes, including the untracked test cases.",
    };
  }

  if (branchName !== "feature/checkout") {
    return {
      success: false,
      progress,
      message:
        "Finish on feature/checkout after checking main.",
    };
  }

  if (!workingTreeClean && !contentRestored) {
    return {
      success: false,
      progress,
      message:
        "The unfinished work must first be safely stashed so the working directory becomes clean.",
    };
  }

  if (!mainUnchanged || !featureUnchanged) {
    return {
      success: false,
      progress,
      message:
        "The scenario branches should remain unchanged. Preserve the unfinished work without committing it.",
    };
  }

  if (!contentRestored) {
    return {
      success: false,
      progress,
      message:
        "The original checkout changes are not fully restored. Check staged, unstaged, and untracked files.",
    };
  }

  if (!originalStashStillExists) {
    return {
      success: false,
      progress,
      message:
        "The restored stash entry should remain in the stash list. Apply it rather than popping it.",
    };
  }

  return {
    success: false,
    progress,
    message:
      "The repository is not yet in the required final state. Restore the correct stash and verify all original changes.",
  };
};
