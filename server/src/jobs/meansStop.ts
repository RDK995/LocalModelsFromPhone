/**
 * FR245 (2): true when a task-question option means "stop the job": a stop verb, then only an optional
 * "the"/"this" with job/task/it/work/attempt (or just "it"), an optional closing phrase and optional final punctuation.
 */
const MEANS_STOP = /^(?:stop|cancel|abort|quit|halt|abandon|give up|end)(?:\s+(?:(?:the|this)\s+(?:job|task|it|work|attempt)|it))?(?:\s+(?:for now|here|now|entirely))?\s*[.!]?$/i;

export function meansStop(option: string): boolean {
  return MEANS_STOP.test(option.trim());
}
