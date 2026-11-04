/**
 * FR130: the rule every model call that writes checks is given (a job's scenario proposal, the feature checks call, its fix-up and a
 * re-plan's checks call). The scenario review (FR78 (A)) checks scenarios against the same rule.
 */
export const PROVABLE_CHECK_RULE =
  "Each scenario must be provable by a test run on its own inside the project: by reading the project's files, by running the project's own commands (for example its build or typecheck script) or by calling its code. " +
  "Never write a scenario that needs a server started and left running, a browser opened or driven, the network, or a person looking at something.";
