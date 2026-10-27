import { expect, it } from "vitest";
import { boardCapabilities } from "./board-capabilities.js";

const state = {
  stage: "DONE" as const,
  statusId: "done",
  branchedTaskId: null,
  pendingAttemptId: null,
  acceptedAttemptId: "accepted",
};

it("only the owning reviewer can reopen while either executor or reviewer may place completed cards", () => {
  const executor = boardCapabilities(state, {
    activeMember: true,
    isAssignee: true,
    isReportee: false,
  });
  expect(executor.find((entry) => entry.action === "PLACE")?.allowed).toBe(
    true,
  );
  expect(executor.find((entry) => entry.action === "REOPEN")).toMatchObject({
    allowed: false,
    reason: "CURRENT_REPORTEE_REQUIRED",
  });
  expect(
    boardCapabilities(state, {
      activeMember: true,
      isAssignee: false,
      isReportee: true,
    }).find((entry) => entry.action === "REOPEN")?.allowed,
  ).toBe(true);
});

it("read-only actors have no executable or placement capability", () => {
  expect(
    boardCapabilities(state, {
      activeMember: true,
      isAssignee: false,
      isReportee: false,
    }).every((entry) => !entry.allowed),
  ).toBe(true);
});
