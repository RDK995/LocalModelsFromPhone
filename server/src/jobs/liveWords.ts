/**
 * FR94: the words of a job's model call as they arrive. Held in memory only (never on the job record, never on disk); after a call ends
 * its words stay until the next call for the same job starts.
 */

/** What `JobService.liveWords` returns for a known job. */
export interface LiveWordsView {
  in_flight: boolean;
  step: string | null;
  words: string;
}

interface Entry {
  inFlight: boolean;
  step: string | null;
  words: string;
}

export class LiveWords {
  private readonly entries = new Map<string, Entry>();

  /** A call for the job begins: the words restart empty. */
  start(jobId: string, step: string): void {
    this.entries.set(jobId, { inFlight: true, step, words: "" });
  }

  /** The whole text that has arrived so far. */
  update(jobId: string, words: string): void {
    const entry = this.entries.get(jobId);
    if (entry) entry.words = words;
  }

  /** The call ended (however it ended); its step and words are kept. */
  finish(jobId: string): void {
    const entry = this.entries.get(jobId);
    if (entry) entry.inFlight = false;
  }

  get(jobId: string): LiveWordsView {
    const entry = this.entries.get(jobId);
    return entry ? { in_flight: entry.inFlight, step: entry.step, words: entry.words } : { in_flight: false, step: null, words: "" };
  }
}
