module.exports = async ({ executeCommand, containerId }) => {
  const git = async (command) =>
    executeCommand(containerId, `cd /workspace && ${command}`);

  const progress = {
    findForgottenFile: false,
    stageFile: false,
    createCommit: false,
    cleanWorkingTree: false,
  };

  // 1. A Git repository must exist.
  const repository = await executeCommand(
    containerId,
    "test -d /workspace/.git && echo yes || echo no"
  );

  if (repository.trim() !== "yes") {
    return {
      success: false,
      progress,
      message: "The Git repository has not been initialized.",
    };
  }

  // 2. The forgotten file must exist and match the supplied project notes.
  const fileExists = await git(
    "test -f project-notes.txt && echo yes || echo no"
  );

  if (fileExists.trim() !== "yes") {
    return {
      success: false,
      progress,
      message: "project-notes.txt is missing from the working directory.",
    };
  }

  const fileContent = await git("cat project-notes.txt");
  const expectedContent = [
    "Project notes",
    "- Review the onboarding flow.",
    "- Document the local development steps.",
    "- Confirm the release checklist with the team.",
  ];
  const contentIsIntact = expectedContent.every((line) =>
    fileContent.includes(line)
  );

  if (!contentIsIntact) {
    return {
      success: false,
      progress,
      message: "The project notes file exists, but its supplied contents have changed.",
    };
  }

  progress.findForgottenFile = true;

  // 3. The file must be in Git's index (staged or already committed).
  const trackedOutput = await git(
    "git ls-files --error-unmatch project-notes.txt 2>/dev/null || true"
  );
  const isTracked = trackedOutput.trim() === "project-notes.txt";

  if (!isTracked) {
    return {
      success: false,
      progress,
      message: "The file exists, but Git is not tracking it yet. Stage project-notes.txt.",
    };
  }

  progress.stageFile = true;

  // 4. The file must exist in committed HEAD, not only in the index.
  const committedOutput = await git(
    "git ls-tree -r --name-only HEAD -- project-notes.txt 2>/dev/null || true"
  );
  const fileIsCommitted = committedOutput
    .split(/\r?\n/)
    .map((line) => line.trim())
    .includes("project-notes.txt");

  if (!fileIsCommitted) {
    return {
      success: false,
      progress,
      message: "The file is staged, but it has not been committed yet.",
    };
  }

  // 5. Require a learner-created commit after the initial setup commit.
  const commitCountOutput = await git("git rev-list --count HEAD");
  const hasLearnerCommit = Number(commitCountOutput.trim()) >= 2;

  if (!hasLearnerCommit) {
    return {
      success: false,
      progress,
      message: "Create a new commit containing project-notes.txt.",
    };
  }

  // 6. Ensure the latest commit is the commit that adds this file.
  const latestCommitFiles = await git(
    "git diff-tree --no-commit-id --name-only -r HEAD"
  );
  const fileIsInLatestCommit = latestCommitFiles
    .split(/\r?\n/)
    .map((line) => line.trim())
    .includes("project-notes.txt");

  if (!fileIsInLatestCommit) {
    return {
      success: false,
      progress,
      message: "The latest commit does not add project-notes.txt. Commit the staged file.",
    };
  }

  progress.createCommit = true;

  // 7. No staged, modified, or untracked changes may remain.
  const status = await git("git status --porcelain --untracked-files=all");
  progress.cleanWorkingTree = status.trim() === "";

  if (!progress.cleanWorkingTree) {
    return {
      success: false,
      progress,
      message: "The file is committed, but the working tree is not clean yet.",
    };
  }

  return {
    success: true,
    progress: {
      findForgottenFile: true,
      stageFile: true,
      createCommit: true,
      cleanWorkingTree: true,
    },
    message: "Great job! You found the forgotten file, staged it, committed it, and left a clean working tree.",
  };
};
