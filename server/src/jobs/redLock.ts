/**
 * FR221 (M63zzzzy): the red-stage locking decision, pulled out of workTask with no behaviour change so the gate
 * corpus can replay it. Pure: no I/O, no worktree, no job mutation; the caller assigns the result to job.protected_tests.
 */

export interface ProtectedTest {
  path: string;
  sha256: string;
}

/** Red held: the test file is protected from now on, replacing any earlier lock of the same path. */
export function lockRedTest(protectedTests: readonly ProtectedTest[] | undefined, path: string, sha256: string): ProtectedTest[] {
  return [...(protectedTests ?? []).filter((t) => t.path !== path), { path, sha256 }];
}

/** The test goes back to red: its lock is dropped, every other lock is kept. */
export function unlockRedTest(protectedTests: readonly ProtectedTest[] | undefined, path: string): ProtectedTest[] {
  return (protectedTests ?? []).filter((t) => t.path !== path);
}
