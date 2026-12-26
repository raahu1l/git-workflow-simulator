const createSubmittedLineTracker = (onSubmittedLine) => {
  let lineBuffer = "";
  let cursorPosition = 0;
  let previousWasCarriageReturn = false;
  let historyCount = 0;
  let historyPosition = 0;
  let preHistoryWasNonempty = false;
  let historySelected = false;

  const submitLine = () => {
    const submittedLine = lineBuffer.trim();
    lineBuffer = "";
    cursorPosition = 0;

    if (submittedLine || historySelected) {
      onSubmittedLine(submittedLine || "history");
      historyCount += 1;
    }

    historyPosition = historyCount;
    preHistoryWasNonempty = false;
    historySelected = false;
  };

  return (input) => {
    const tokens = input.match(
      /\x1b\[[0-9;?]*[ -/]*[@-~]|[\s\S]/g
    ) || [];

    for (const character of tokens) {
      if (character.startsWith("\u001b[")) {
        if (character.endsWith("D")) {
          cursorPosition = Math.max(0, cursorPosition - 1);
        } else if (character.endsWith("C")) {
          cursorPosition = Math.min(
            lineBuffer.length,
            cursorPosition + 1
          );
        } else if (
          character.endsWith("H") ||
          character.endsWith("1~")
        ) {
          cursorPosition = 0;
        } else if (
          character.endsWith("F") ||
          character.endsWith("4~")
        ) {
          cursorPosition = lineBuffer.length;
        } else if (character.endsWith("3~")) {
          lineBuffer =
            lineBuffer.slice(0, cursorPosition) +
            lineBuffer.slice(cursorPosition + 1);
        } else if (character.endsWith("A")) {
          if (historyPosition === historyCount) {
            preHistoryWasNonempty =
              Boolean(lineBuffer.trim()) || historySelected;
          }
          if (historyPosition > 0) {
            historyPosition -= 1;
            historySelected = true;
            lineBuffer = "";
            cursorPosition = 0;
          }
        } else if (character.endsWith("B")) {
          if (historyPosition < historyCount) {
            historyPosition += 1;
            if (historyPosition === historyCount) {
              historySelected = preHistoryWasNonempty;
            } else {
              historySelected = true;
            }
            lineBuffer = "";
            cursorPosition = 0;
          }
        }
        continue;
      }

      if (character === "\u0003") {
        lineBuffer = "";
        cursorPosition = 0;
        historySelected = false;
        previousWasCarriageReturn = false;
        continue;
      }

      if (character === "\u0001") {
        historySelected = false;
        cursorPosition = 0;
        previousWasCarriageReturn = false;
        continue;
      }

      if (character === "\u0005") {
        historySelected = false;
        cursorPosition = lineBuffer.length;
        previousWasCarriageReturn = false;
        continue;
      }

      if (character === "\u0015") {
        historySelected = false;
        lineBuffer = lineBuffer.slice(cursorPosition);
        cursorPosition = 0;
        previousWasCarriageReturn = false;
        continue;
      }

      if (character === "\u000b") {
        historySelected = false;
        lineBuffer = lineBuffer.slice(0, cursorPosition);
        previousWasCarriageReturn = false;
        continue;
      }

      if (character === "\u0017") {
        historySelected = false;
        let start = cursorPosition;
        while (start > 0 && /\s/.test(lineBuffer[start - 1])) {
          start -= 1;
        }
        while (start > 0 && !/\s/.test(lineBuffer[start - 1])) {
          start -= 1;
        }
        lineBuffer =
          lineBuffer.slice(0, start) +
          lineBuffer.slice(cursorPosition);
        cursorPosition = start;
        previousWasCarriageReturn = false;
        continue;
      }

      if (character === "\r") {
        submitLine();
        previousWasCarriageReturn = true;
        continue;
      }

      if (character === "\n") {
        if (!previousWasCarriageReturn) {
          submitLine();
        }
        previousWasCarriageReturn = false;
        continue;
      }

      previousWasCarriageReturn = false;

      if (character === "\u007f" || character === "\b") {
        if (cursorPosition > 0) {
          lineBuffer =
            lineBuffer.slice(0, cursorPosition - 1) +
            lineBuffer.slice(cursorPosition);
          cursorPosition -= 1;
        }
        continue;
      }

      if (character >= " ") {
        lineBuffer =
          lineBuffer.slice(0, cursorPosition) +
          character +
          lineBuffer.slice(cursorPosition);
        cursorPosition += character.length;
      }
    }
  };
};

module.exports = {
  createSubmittedLineTracker,
};
