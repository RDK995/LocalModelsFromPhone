import { describe, it, expect } from "bun:test";
import { stoppedWords } from "./featureJobs";
import type { Job } from "./jobStore";

/**
 * M63zh / FR133: the plain words saved on a feature job entry when the job ends stuck, not agreed or thrown away.
 */
describe("the words saved for why a feature job stopped (M63zh, FR133)", () => {
  it("M63zh-AC2: a stuck job with a reason gets 'Stuck: <reason>.'", () => {
    const job = { stuck: { reason: "the build failed" } } as unknown as Job;
    expect(stoppedWords(job, "stuck")).toBe("Stuck: the build failed.");
  });

  it("M63zh-AC2: a stuck job whose reason already ends in a full stop gets no double full stop", () => {
    const job = { stuck: { reason: "the build failed." } } as unknown as Job;
    expect(stoppedWords(job, "stuck")).toBe("Stuck: the build failed.");
  });

  it("M63zh-AC2: a stuck job with no stuck record gets 'Stuck: it could not finish.'", () => {
    expect(stoppedWords({} as unknown as Job, "stuck")).toBe("Stuck: it could not finish.");
    const nulled = { stuck: null } as unknown as Job;
    expect(stoppedWords(nulled, "stuck")).toBe("Stuck: it could not finish.");
  });

  it("M63zh-AC2: a job not agreed gets 'Not agreed: 3 proposals were rejected.'", () => {
    expect(stoppedWords({} as unknown as Job, "not_agreed")).toBe("Not agreed: 3 proposals were rejected.");
  });

  it("M63zh-AC2: a job thrown away gets 'Thrown away.'", () => {
    expect(stoppedWords({} as unknown as Job, "thrown_away")).toBe("Thrown away.");
  });
});
