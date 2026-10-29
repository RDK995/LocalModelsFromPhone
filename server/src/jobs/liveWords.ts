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

/** What `JobService.featureLiveWords` returns: a feature-model call's thinking and answer words. */
export interface FeatureLiveWordsView {
  in_flight: boolean;
  step: string | null;
  thinking: string;
  words: string;
}

interface FeatureEntry {
  inFlight: boolean;
  step: string;
  thinking: string;
  words: string;
}

/**
 * FR117: the thinking and answer words of a feature's model call as they arrive. Memory only (never on the feature record, the job
 * record, logs or disk); after a call ends its words stay until the next call for the same feature starts.
 */
export class FeatureLiveWords {
  private readonly entries = new Map<string, FeatureEntry>();

  /** A call for the feature begins: the words restart empty. */
  start(featureId: string, step: string): void {
    this.entries.set(featureId, { inFlight: true, step, thinking: "", words: "" });
  }

  /** The whole thinking and answer text that has arrived so far. */
  update(featureId: string, thinking: string, words: string): void {
    const entry = this.entries.get(featureId);
    if (entry) {
      entry.thinking = thinking;
      entry.words = words;
    }
  }

  /** The call ended (however it ended); its step and words are kept. */
  finish(featureId: string): void {
    const entry = this.entries.get(featureId);
    if (entry) entry.inFlight = false;
  }

  get(featureId: string): FeatureLiveWordsView {
    const entry = this.entries.get(featureId);
    return entry
      ? { in_flight: entry.inFlight, step: entry.step, thinking: entry.thinking, words: entry.words }
      : { in_flight: false, step: null, thinking: "", words: "" };
  }
}
