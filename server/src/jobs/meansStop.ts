/**
 * FR245 (2): true when a task-question option means "stop the job": a stop verb, then only an optional
 * "the"/"this" with job/task/it/work/attempt (or just "it"), an optional closing phrase and optional final punctuation.
 * FR262 (3): also "abandon" / "give up" then "and report (it) as failed", and "report" / "mark" then "as failed".
 */
const MEANS_STOP = /^(?:stop|cancel|abort|quit|halt|abandon|give up|end)(?:\s+(?:(?:the|this)\s+(?:job|task|it|work|attempt)|it))?(?:\s+(?:for now|here|now|entirely))?\s*[.!]?$/i;
const OBJECT = "(?:\\s+(?:(?:the|this)\\s+(?:job|task|it|work|attempt)|it))?";
const MEANS_REPORT_FAILED = new RegExp(
  `^(?:(?:abandon|give up)${OBJECT}\\s+and\\s+report(?:\\s+it)?|(?:report|mark)${OBJECT})\\s+as\\s+failed\\s*[.!]?$`,
  "i",
);

export function meansStop(option: string): boolean {
  const text = option.trim();
  return MEANS_STOP.test(text) || MEANS_REPORT_FAILED.test(text);
}
