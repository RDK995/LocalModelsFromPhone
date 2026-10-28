/**
 * M63b (FR109, FR110): the Jobs screen's tab rules; pure logic, no react-native.
 */

import { describe, it, expect } from "bun:test";
import type { JobState, JobView, Project } from "@shared/api";
import { readyProjectChoices } from "./jobsScreen";
import { ALL_PROJECTS, type ProjectFilter } from "./jobsProjectFilter";
import { confirmDeleteDead, withoutJobs, type Ask } from "./jobDelete";
import {
  INITIAL_JOBS_TAB,
  JOBS_TABS,
  NEW_FEATURE_PICK_PROJECT_MESSAGE,
  newFeatureFormTarget,
  noFeaturesMessage,
  noSingleJobsMessage,
  singleJobsOnly,
} from "./jobsTabs";

const ready = (name: string): Project => ({ name, folder: `/work/${name}`, language: "typescript", state: "ready" });
const refused = (name: string): Project => ({
  name,
  folder: `/work/${name}`,
  language: "cobol",
  state: "refused",
  reason: "unsupported_language",
  message: "not supported",
});
const projects = [ready("a"), ready("b"), refused("old")];

const job = (over: Partial<JobView> = {}): JobView => ({
  id: "j1",
  project: "a",
  request: "add a footer",
  state: "stopped",
  waiting_for: null,
  created_at: "2026-10-27T10:00:00Z",
  updated_at: "2026-10-27T10:00:00Z",
  questions: [],
  answers: [],
  proposals: [],
  plan: null,
  queued_at: null,
  stage: null,
  current_task: null,
  checks: [],
  ...over,
});

const featureOf = { id: "f1", index: 1, total: 2, branch: "feature/f1" };

/** A fake client that behaves like the M63a server: dead single jobs of the filter's project only. */
const DEAD_STATES: JobState[] = ["stuck", "stopped", "thrown_away", "not_agreed"];
function fakeClient(all: JobView[]) {
  return {
    deleteDeadJobs: async (project: string | null, _confirmReply?: boolean) => {
      const hit = all.filter(
        (j) =>
          DEAD_STATES.includes(j.state) &&
          j.feature === undefined &&
          (project === null || j.project === project),
      );
      return { deleted: hit.length, ids: hit.map((j) => j.id) };
    },
  };
}

describe("M63b-AC1: Features is the first (left) tab and the screen opens on it", () => {
  it("lists Features first, then Jobs, with their labels and test ids", () => {
    expect(JOBS_TABS.map((t) => t.tab)).toEqual(["features", "jobs"]);
    expect(JOBS_TABS.map((t) => t.label)).toEqual(["Features", "Jobs"]);
    expect(JOBS_TABS.map((t) => t.testID)).toEqual(["jobs-tab-features", "jobs-tab-jobs"]);
  });

  it("the initial tab is features", () => {
    expect(INITIAL_JOBS_TAB).toBe("features");
  });
});

describe("M63b-AC2: the Jobs tab holds single jobs only; delete-all-dead leaves feature jobs", () => {
  it("singleJobsOnly drops every job with a feature and keeps the rest in order", () => {
    const jobs = [
      job({ id: "s1" }),
      job({ id: "f1job", feature: featureOf }),
      job({ id: "s2", state: "running" }),
      job({ id: "f2job", feature: { ...featureOf, index: 2 }, state: "stopped" }),
    ];
    expect(singleJobsOnly(jobs).map((j) => j.id)).toEqual(["s1", "s2"]);
  });

  it("delete-all-dead asks once, counts single jobs only, and leaves the other single jobs", async () => {
    const jobs = [
      job({ id: "dead-single", state: "stopped" }),
      job({ id: "dead-feature-1", state: "stopped", feature: featureOf }),
      job({ id: "dead-feature-2", state: "thrown_away", feature: { ...featureOf, index: 2 } }),
      job({ id: "live-single", state: "running" }),
    ];
    const prompts: string[] = [];
    const ask: Ask = async (prompt) => {
      prompts.push(prompt);
      return true;
    };

    const outcome = await confirmDeleteDead(ask, fakeClient(jobs), ALL_PROJECTS);

    expect(prompts.length).toBe(1);
    expect(outcome.kind).toBe("done");
    if (outcome.kind !== "done") throw new Error("done expected");
    expect(outcome.count).toBe(1);
    expect(outcome.message).toBe("Deleted 1 dead job.");
    expect(outcome.ids).toEqual(["dead-single"]);
    expect(outcome.ids.includes("dead-feature-1")).toBe(false);
    expect(outcome.ids.includes("dead-feature-2")).toBe(false);
    expect(singleJobsOnly(withoutJobs(jobs, outcome.ids)).map((j) => j.id)).toEqual(["live-single"]);
  });

  it("delete-all-dead under a project only touches that project's single dead jobs", async () => {
    const jobs = [
      job({ id: "a-dead", project: "a", state: "stuck" }),
      job({ id: "b-dead", project: "b", state: "stuck" }),
      job({ id: "a-dead-feature", project: "a", state: "stuck", feature: featureOf }),
    ];
    const ask: Ask = async () => true;

    const outcome = await confirmDeleteDead(ask, fakeClient(jobs), "a");

    expect(outcome.kind).toBe("done");
    if (outcome.kind !== "done") throw new Error("done expected");
    expect(outcome.ids).toEqual(["a-dead"]);
    expect(outcome.message).toBe("Deleted 1 dead job.");
    expect(singleJobsOnly(withoutJobs(jobs, outcome.ids)).map((j) => j.id)).toEqual(["b-dead"]);
  });
});

describe("M63b-AC3: the New feature form follows the New job rules", () => {
  const target = (filter: ProjectFilter) => newFeatureFormTarget(filter, projects, readyProjectChoices(projects));

  it("a ready filter project gives the form for that project", () => {
    expect(target("a")).toEqual({ kind: "form", project: "a" });
  });

  it("All says to pick a project to start a feature", () => {
    expect(NEW_FEATURE_PICK_PROJECT_MESSAGE).toBe("Pick a project to start a feature");
    expect(target(null)).toEqual({ kind: "none", message: "Pick a project to start a feature" });
  });

  it("a listed not-ready project says so in words", () => {
    expect(target("old")).toEqual({ kind: "none", message: "old is not ready for features yet." });
  });

  it("a project not (yet) in the list gives no words", () => {
    expect(newFeatureFormTarget("a", [], [])).toEqual({ kind: "none", message: null });
  });
});

describe("M63b-AC4: empty-tab words", () => {
  it("noFeaturesMessage is null when there are features", () => {
    expect(noFeaturesMessage(null, 1)).toBeNull();
    expect(noFeaturesMessage("a", 3)).toBeNull();
  });

  it("noFeaturesMessage gives the words under All and under a project", () => {
    expect(noFeaturesMessage(null, 0)).toBe("No features yet.");
    expect(noFeaturesMessage("a", 0)).toBe("No features for a yet.");
  });

  it("noSingleJobsMessage is null when there are single jobs", () => {
    expect(noSingleJobsMessage(null, 2)).toBeNull();
    expect(noSingleJobsMessage("b", 1)).toBeNull();
  });

  it("noSingleJobsMessage gives the words under All and under a project", () => {
    expect(noSingleJobsMessage(null, 0)).toBe("No single jobs yet.");
    expect(noSingleJobsMessage("b", 0)).toBe("No single jobs for b yet.");
  });
});

// M63d (FR109 Look, tab bar): the style helpers for the Features | Jobs tab bar.
import {
  TAB_MIN_HEIGHT,
  TAB_UNDERLINE_HEIGHT,
  tabBarStyle,
  tabItemStyle,
  tabLabelStyle,
} from "./jobsTabs";
import { chatLook, codingLook, type Look } from "./look";

/** Widen a style object so the tests can assert that a property is absent. */
const asRecord = (style: object): Record<string, unknown> => style as Record<string, unknown>;

const looks: Array<[string, Look]> = [
  ["coding look", codingLook("ios")],
  ["chat look", chatLook],
];

describe("M63d-AC1: the tab bar is a full-width row with a divider; both halves fill it", () => {
  for (const [name, look] of looks) {
    it(`${name}: the bar is a row, stretches full width, and has a 1-point bottom divider in look.divider`, () => {
      const style = asRecord(tabBarStyle(look));
      expect(style.flexDirection).toBe("row");
      expect(style.alignSelf).toBe("stretch");
      expect(style.borderBottomWidth).toBe(1);
      expect(style.borderBottomColor).toBe(look.divider);
    });

    it(`${name}: the bar has no radius and no side borders`, () => {
      const style = asRecord(tabBarStyle(look));
      expect(style.borderRadius).toBeUndefined();
      expect(style.borderWidth).toBeUndefined();
      expect(style.borderLeftWidth).toBeUndefined();
      expect(style.borderRightWidth).toBeUndefined();
      expect(style.borderTopWidth).toBeUndefined();
    });

    it(`${name}: both halves are flex 1 and at least 44 points tall`, () => {
      for (const selected of [true, false]) {
        const style = asRecord(tabItemStyle(look, selected));
        expect(style.flex).toBe(1);
        expect(style.minHeight).toBeGreaterThanOrEqual(44);
        expect(style.minHeight).toBe(TAB_MIN_HEIGHT);
      }
    });

    it(`${name}: the half centres its label`, () => {
      const style = asRecord(tabItemStyle(look, true));
      expect(style.alignItems).toBe("center");
      expect(style.justifyContent).toBe("center");
    });
  }

  it("the tab constants are 44 points and a 2-point underline", () => {
    expect(TAB_MIN_HEIGHT).toBe(44);
    expect(TAB_UNDERLINE_HEIGHT).toBe(2);
  });
});

describe("M63d-AC2: the selected tab is teal and bold with a 2-point line; the other is plain grey", () => {
  for (const [name, look] of looks) {
    it(`${name}: selected label is bold (700) in look.accent`, () => {
      const style = tabLabelStyle(look, true);
      expect(style.fontWeight).toBe("700");
      expect(style.color).toBe(look.accent);
    });

    it(`${name}: unselected label is regular (400) in look.textSecondary`, () => {
      const style = tabLabelStyle(look, false);
      expect(style.fontWeight).toBe("400");
      expect(style.color).toBe(look.textSecondary);
    });

    it(`${name}: selected half has a 2-point underline in look.accent`, () => {
      const style = asRecord(tabItemStyle(look, true));
      expect(style.borderBottomWidth).toBe(2);
      expect(style.borderBottomWidth).toBe(TAB_UNDERLINE_HEIGHT);
      expect(style.borderBottomColor).toBe(look.accent);
    });

    it(`${name}: unselected half has a transparent underline`, () => {
      const style = asRecord(tabItemStyle(look, false));
      expect(style.borderBottomWidth).toBe(TAB_UNDERLINE_HEIGHT);
      expect(style.borderBottomColor).toBe("transparent");
    });

    it(`${name}: neither selected nor unselected half is a pill (no border, radius or fill)`, () => {
      for (const selected of [true, false]) {
        const style = asRecord(tabItemStyle(look, selected));
        expect(style.borderWidth).toBeUndefined();
        expect(style.borderRadius).toBeUndefined();
        expect(style.marginRight).toBeUndefined();
        expect(style.paddingHorizontal).toBeUndefined();
        if (style.backgroundColor !== undefined) {
          expect(style.backgroundColor).toBe("transparent");
        }
      }
    });
  }
});
