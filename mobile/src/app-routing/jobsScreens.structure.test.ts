/**
 * M49-T3: structure of the Ken Code job screens and the files that wire them in
 * (screens are .tsx, not bun-importable).
 */

import { describe, it, expect } from "bun:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { headerMenuItems } from "../ui/headerMenu";

const srcRoot = join(import.meta.dir, "..");
const src = (f: string) => readFileSync(join(srcRoot, f), "utf8");

function allFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? allFiles(p) : [p];
  });
}

describe("jobs.tsx", () => {
  const s = src("app/jobs.tsx");
  it("polls the list, shows rows, gates Run queue, creates jobs and opens a job", () => {
    expect(s.includes("createJobPoller")).toBe(true);
    expect(s.includes("listJobs")).toBe(true);
    expect(s.includes("toJobRows")).toBe(true);
    expect(s.includes("showRunQueue(")).toBe(true);
    expect(s.includes('testID="run-queue"')).toBe(true);
    expect(s.includes("readyProjectChoices")).toBe(true);
    expect(s.includes("submitNewJob")).toBe(true);
    expect(s.includes("/job/")).toBe(true);
    expect(s.includes("job-row-")).toBe(true);
    expect(s.includes("useLook()")).toBe(true);
    expect(s.includes("useFocusEffect")).toBe(true);
  });
});

describe("job/[id].tsx", () => {
  const s = src("app/job/[id].tsx");
  it("polls the job inside a focus effect and stops on cleanup", () => {
    expect(s.includes("useFocusEffect")).toBe(true);
    expect(s.includes("createJobPoller")).toBe(true);
    expect(s.includes("getJob")).toBe(true);
    expect(s).toMatch(/poller\.stop\(\)/);
    expect(s).toMatch(/return \(\) =>/);
  });
  it("uses every job action", () => {
    for (const name of [
      "toJobView",
      "pendingQuestions",
      "answerFromTap",
      "answerFromText",
      "submitAnswers",
      "pendingProposal",
      "approve",
      "reject",
      "canDelete",
      "confirmDeleteJob",
      "cancel",
    ]) {
      expect(s.includes(name)).toBe(true);
    }
    expect(s.includes("useLook()")).toBe(true);
  });
});

describe("job/[id].tsx M50 actions", () => {
  const s = src("app/job/[id].tsx");
  it("uses the package, stop, resume, send back, throw away and sign-off logic", () => {
    for (const name of [
      "pendingPackage",
      "allowPackage",
      "refusePackage",
      "jobActions",
      "stuckView",
      "stop",
      "resume",
      "sendBack",
      "confirmThrowAway",
      "loadSignOff",
      "toSignOffView",
      "approveSignOff",
    ]) {
      expect(s).toMatch(new RegExp(`\\b${name}\\(`));
    }
  });
  it("reaches confirmThrowAway only behind a confirmation showing throwAwayPrompt", () => {
    expect(s.match(/confirmThrowAway\(/g)?.length).toBe(1);
    expect(s.includes("throwAwayJob")).toBe(false);
    const call = s.indexOf("confirmThrowAway(");
    const alertAt = s.lastIndexOf("Alert.alert(", call);
    expect(alertAt).toBeGreaterThan(-1);
    expect(s.slice(alertAt, call).includes("throwAwayPrompt(")).toBe(true);
  });
  it("M51n-AC3: renders each scenario's label text on the approval and sign-off sections", () => {
    const approval = s.slice(s.indexOf("Check these scenarios"), s.indexOf("testID=\"job-approve\""));
    expect(approval.includes("proposal.lines.map")).toBe(true);
    expect(approval.includes("{line.text}")).toBe(true);
    const signOff = s.slice(s.indexOf("Ready for sign-off"), s.indexOf("signOffModel.checks"));
    expect(signOff.includes("{s.line}")).toBe(true);
  });
  it("M51p-AC2: renders the reviewer's objection above the approve control", () => {
    const approval = s.slice(s.indexOf("Check these scenarios"), s.indexOf("testID=\"job-approve\""));
    expect(s.includes("reviewObjection(job)")).toBe(true);
    expect(approval.includes("objection.heading")).toBe(true);
    expect(approval.includes("objection.lines.map")).toBe(true);
  });
  it("M51zzb-AC2: renders the sent-back note with the proposal above the approve control", () => {
    const approval = s.slice(s.indexOf("Check these scenarios"), s.indexOf("testID=\"job-approve\""));
    expect(s.includes("sentBackNote(job)")).toBe(true);
    expect(approval.includes("testID=\"job-sent-back-note\"")).toBe(true);
    expect(approval.includes("sentBack.heading")).toBe(true);
    expect(approval.includes("sentBack.lines.map")).toBe(true);
  });
  it("M51zzq-AC3: renders the locked-check send-back note on the job screen", () => {
    expect(s.includes("lockedCheckSentBackNote(job)")).toBe(true);
    expect(s.includes("testID=\"job-locked-check-note\"")).toBe(true);
  });
  it("asks again with confirm when the server says a reply is being written", () => {
    expect(s.includes("needsConfirm")).toBe(true);
  });
  it("renders the diff read-only: no TextInput inside the diff rendering", () => {
    const start = s.indexOf("diffLines");
    expect(start).toBeGreaterThan(-1);
    const block = s.slice(s.indexOf('testID="signoff-files"'), s.indexOf('testID="signoff-approve"'));
    expect(block.includes("diffLines")).toBe(true);
    expect(block.includes("<TextInput")).toBe(false);
    expect(block.includes("editable")).toBe(false);
  });
  it("shows the branch name after approve", () => {
    expect(s).toMatch(/Branch: \$\{/);
    expect(s.includes('testID="job-branch"')).toBe(true);
  });
});

describe("job/[id].tsx library step (FR84)", () => {
  const s = src("app/job/[id].tsx");
  it("M51zo-AC1: shows the sentence and reason, with the code folded behind a toggle", () => {
    expect(s).toMatch(/\bpendingLibraryStep\(/);
    expect(s).toMatch(/useState\(false\)/);
    expect(s).toMatch(/libCode = libStep !== null \? libraryStepCode\(libStep, libCodeOpen\) : null/);
    for (const id of [
      "job-library-step",
      "job-library-step-sentence",
      "job-library-step-reason",
      "job-library-step-code-toggle",
      "job-library-step-old-code",
      "job-library-step-new-code",
    ]) {
      expect(s.includes(`testID="${id}"`)).toBe(true);
    }
    const guardAt = s.indexOf("libCode !== null &&");
    const toggleAt = s.indexOf('testID="job-library-step-code-toggle"');
    const oldAt = s.indexOf('testID="job-library-step-old-code"');
    const newAt = s.indexOf('testID="job-library-step-new-code"');
    expect(guardAt).toBeGreaterThan(toggleAt);
    expect(oldAt).toBeGreaterThan(guardAt);
    expect(newAt).toBeGreaterThan(guardAt);
    expect(s.slice(0, guardAt).includes("job-library-step-old-code")).toBe(false);
    expect(s.slice(0, guardAt).includes("job-library-step-new-code")).toBe(false);
  });
  it("M51zo-AC2: Allow and Refuse call the library step routes for the job; the package section is still there", () => {
    const allow = s.slice(s.indexOf("runConfirmable((c) => allowLibraryStep("), s.indexOf('testID="job-library-step-allow"'));
    expect(allow.includes("allowLibraryStep(clientRef.current, job.id, c)")).toBe(true);
    const refuse = s.slice(s.indexOf("runConfirmable((c) => refuseLibraryStep("), s.indexOf('testID="job-library-step-refuse"'));
    expect(refuse.includes("refuseLibraryStep(clientRef.current, job.id, c)")).toBe(true);
    for (const id of ["job-package", "job-package-allow", "job-package-refuse"]) {
      expect(s.includes(`testID="${id}"`)).toBe(true);
    }
    expect(s.indexOf('testID="job-library-step"')).toBeGreaterThan(s.indexOf('testID="job-package-refuse"'));
  });
});

describe("nothing stored, no push", () => {
  it("neither screen imports from the store", () => {
    for (const f of ["app/jobs.tsx", "app/job/[id].tsx"]) {
      expect(src(f)).not.toMatch(/from\s+["'][^"']*store/);
    }
  });
  it("nothing mentions push notification registration", () => {
    const a = "expo-" + "notifications";
    const b = "getExpoPush" + "TokenAsync";
    const files = [...allFiles(srcRoot), join(srcRoot, "..", "package.json")];
    for (const f of files) {
      if (f === import.meta.path) continue;
      const text = readFileSync(f, "utf8");
      expect(text.includes(a)).toBe(false);
      expect(text.includes(b)).toBe(false);
    }
  });
});

describe("wiring", () => {
  it("conversations.tsx offers /jobs through the ☰ menu behind showProjectsEntry(mode)", () => {
    expect(src("app/conversations.tsx").includes('<HeaderMenu screen="conversations" mode={mode}')).toBe(true);
    expect(src("ui/headerMenu.ts").includes("showProjectsEntry(mode)")).toBe(true);
    expect(headerMenuItems("conversations", "coding").some((i) => i.route === "/jobs")).toBe(false);
    expect(headerMenuItems("conversations", "chat").some((i) => i.route === "/jobs")).toBe(false);
    expect(src("ui/HeaderMenuView.tsx").includes("router.push")).toBe(true);
  });
  it("_layout.tsx registers both routes", () => {
    const s = src("app/_layout.tsx");
    expect(s.includes('name="jobs"')).toBe(true);
    expect(s.includes('name="job/[id]"')).toBe(true);
  });
});

describe("job/[id].tsx automatically added packages (FR255)", () => {
  const s = src("app/job/[id].tsx");
  it("renders the autoAddedPackages line as a text line, not behind pendingPackage", () => {
    expect(s).toMatch(/const autoAdded = autoAddedPackages\(job\);/);
    const at = s.indexOf("{autoAdded !== null && (");
    expect(at).toBeGreaterThan(-1);
    const block = s.slice(at, s.indexOf("testID=\"job-package\"") > at ? s.indexOf("testID=\"job-package\"") : at + 400);
    expect(block.includes("{autoAdded}")).toBe(true);
    expect(block.includes("styles.line")).toBe(true);
    expect(block.includes("look.textSecondary")).toBe(true);
    expect(s.slice(at - 200, at).includes("pkg !== null")).toBe(false);
  });
});

describe("job/[id].tsx task question card (FR256)", () => {
  const s = src("app/job/[id].tsx");
  it("renders every card testID, guarded by the pendingTaskQuestion result", () => {
    expect(s).toMatch(/const taskQ = pendingTaskQuestion\(job\);/);
    expect(s.includes("{taskQ !== null && (")).toBe(true);
    for (const id of ["job-task-question", "job-task-question-heading", "job-task-question-text", "job-task-question-asked", "job-task-question-send"]) {
      expect(s.includes(`testID="${id}"`)).toBe(true);
    }
    expect(s.includes("testID={`job-task-question-option-${i}`}")).toBe(true);
    expect(s.includes("accessibilityState={{ selected")).toBe(true);
  });
  it("disables Send until an option is picked and sends the picked index through sendTaskAnswer", () => {
    const at = s.indexOf('testID="job-task-question-send"');
    const block = s.slice(at - 500, at);
    expect(block).toMatch(/disabled=\{pickedOption === null\}/);
    expect(s).toMatch(/sendTaskAnswer\(clientRef\.current, job\.id, pickedOption, c\)/);
    expect(s).toMatch(/const \[pickedOption, setPickedOption\] = useState<number \| null>\(null\);/);
  });
  it("keeps the package card", () => {
    for (const id of ["job-package", "job-package-allow", "job-package-refuse"]) expect(s.includes(`testID="${id}"`)).toBe(true);
  });
  it("AC2: the Send onPress goes through runConfirmable and sendTaskAnswer with the picked option", () => {
    const start = s.indexOf("job-task-question-option-");
    const end = s.indexOf('testID="job-task-question-send"');
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const block = s.slice(start, end);
    expect(block.includes("runConfirmable(async (c) =>")).toBe(true);
    expect(block.includes("sendTaskAnswer(clientRef.current, job.id, pickedOption, c)")).toBe(true);
  });
  it("AC2: runConfirmable confirm path matches the package card's and the package Allow still uses it", () => {
    expect(s.includes('Alert.alert("Are you sure?", result.message')).toBe(true);
    expect(s.match(/void call\(true\)\.then\(/g)?.length).toBe(1);
    const start = s.indexOf("const runConfirmable");
    const end = s.indexOf("const handleThrowAway");
    expect(start).toBeGreaterThan(-1);
    expect(s.slice(start, end).includes('Alert.alert("Are you sure?", result.message')).toBe(true);
    expect(s.slice(start, end).includes("void call(true).then(")).toBe(true);
    expect(s.includes("runConfirmable((c) => allowPackage(clientRef.current, job.id, c))")).toBe(true);
  });
  it("AC4: showFailure shows the message and the reloaded job, and runConfirmable uses it for the first and confirmed failure", () => {
    const start = s.indexOf("const showFailure");
    expect(start).toBeGreaterThan(-1);
    const body = s.slice(start, s.indexOf("};", start));
    expect(body.includes("setActionError(r.message)")).toBe(true);
    expect(body.includes("setJob(r.job)")).toBe(true);
    const runStart = s.indexOf("const runConfirmable");
    const runEnd = s.indexOf("const handleThrowAway");
    expect(runStart).toBeGreaterThan(-1);
    const run = s.slice(runStart, runEnd);
    expect((run.match(/showFailure\(/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });
  it("AC1: the picked option resets when a new question arrives, and the hooks come before the first early return", () => {
    expect(s.includes("const questionAskedAt = job?.task_question?.at;")).toBe(true);
    expect(s).toMatch(/useEffect\(\(\) => \{\s*setPickedOption\(null\);\s*\}, \[questionAskedAt\]\);/);
    expect(s.indexOf("const [pickedOption, setPickedOption]")).toBeLessThan(s.indexOf("if (deletedMessage !== null) {"));
  });
});

describe("job/[id].tsx can't-show card (FR257)", () => {
  const s = src("app/job/[id].tsx");
  it("renders every card testID, guarded by the cantShowWait result", () => {
    expect(s).toMatch(/const cantShow = cantShowWait\(job\);/);
    expect(s.includes("{cantShow !== null && (")).toBe(true);
    for (const id of ["job-cant-show", "job-cant-show-text", "job-cant-show-since", "job-cant-show-waiting-for", "job-cant-show-carry-on", "job-cant-show-stop"]) {
      expect(s.includes(`testID="${id}"`)).toBe(true);
    }
    expect(s.includes("{cantShow.text}")).toBe(true);
    expect(s.includes("formatUpdatedAt(cantShow.waitingSince)")).toBe(true);
    expect(s.includes("{cantShow.waitingFor}")).toBe(true);
  });
  it("guards Carry on by canCarryOn and sends it through runConfirmable and carryOn", () => {
    const at = s.indexOf('testID="job-cant-show-carry-on"');
    const block = s.slice(at - 500, at);
    expect(block.includes("{cantShow.canCarryOn && (")).toBe(true);
    expect(block.includes("runConfirmable((c) => carryOn(clientRef.current, job.id, c))")).toBe(true);
  });
  it("guards Stop by canStop and calls stop", () => {
    const at = s.indexOf('testID="job-cant-show-stop"');
    const block = s.slice(at - 500, at);
    expect(block.includes("{cantShow.canStop && (")).toBe(true);
    expect(block.includes("apply(await stop(clientRef.current, job.id))")).toBe(true);
  });
  it("keeps the task question, library step and stop testIDs", () => {
    for (const id of ["job-task-question", "job-library-step", "job-stop"]) expect(s.includes(`testID="${id}"`)).toBe(true);
  });
});
