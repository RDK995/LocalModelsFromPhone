/**
 * FR221 (M63zzzzy): the red-stage locking decision. Since M63zzzzzb it is part of the red-stage rules table (row red-held to
 * lock; the go-back rows to unlock) in redRules.ts; this module re-exports it so existing callers keep their import.
 */

export { lockRedTest, unlockRedTest, type ProtectedTest } from "./redRules";
