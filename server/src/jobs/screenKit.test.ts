import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { needsScreen, type ScreenRuleJob } from "./screenKit";

// FR242 (2), AC241: the fixed rule that decides whether a feature gets the screen kit.

const repoRoot = resolve(import.meta.dir, "../../..");

function testFeatureRequest(name: string): string {
	const file = join(repoRoot, ".harness/e2e/test-features.json");
	const all = JSON.parse(readFileSync(file, "utf8")) as { features: { name: string; request: string }[] };
	const found = all.features.find((f) => f.name === name);
	if (!found) throw new Error(`test feature ${name} missing from ${file}`);
	return found.request;
}

function findFeatureFiles(dir: string, out: string[] = []): string[] {
	for (const entry of readdirSync(dir)) {
		const full = join(dir, entry);
		if (statSync(full).isDirectory()) findFeatureFiles(full, out);
		else if (entry === "feature.json") out.push(full);
	}
	return out;
}

const NON_UI = "A CLI that sums numbers";

describe("needsScreen: feature request", () => {
	test("front end screen request is true", () => {
		expect(needsScreen(testFeatureRequest("e2e-front-end-screen"))).toBe(true);
	});
	test("list screen request is true", () => {
		expect(needsScreen(testFeatureRequest("e2e-list-screen"))).toBe(true);
	});
	test("word-count request (no screen) is false", () => {
		expect(needsScreen(testFeatureRequest("e2e-word-count"))).toBe(false);
	});
	test("plain non-UI request is false", () => {
		expect(needsScreen(NON_UI)).toBe(false);
	});
	test("negated mentions are false", () => {
		expect(needsScreen("A tool without a screen")).toBe(false);
		expect(needsScreen("No UI, just a library")).toBe(false);
		expect(needsScreen("Works without any UI")).toBe(false);
		expect(needsScreen("There is no user interface")).toBe(false);
		expect(needsScreen("This is not a page")).toBe(false);
	});
	test("each FR word triggers in a UI phrasing", () => {
		expect(needsScreen("A settings screen")).toBe(true);
		expect(needsScreen("A landing page")).toBe(true);
		expect(needsScreen("A sign-up form")).toBe(true);
		expect(needsScreen("A big red button")).toBe(true);
		expect(needsScreen("An input field for names")).toBe(true);
		expect(needsScreen("A text input")).toBe(true);
		expect(needsScreen("A text field")).toBe(true);
		expect(needsScreen("The ui for it")).toBe(true);
		expect(needsScreen("A frontend")).toBe(true);
		expect(needsScreen("A front-end")).toBe(true);
	});
	test("a bare non-UI 'input' does not trigger", () => {
		expect(needsScreen("Sums the numbers given as input")).toBe(false);
	});
	test("whole words only", () => {
		expect(needsScreen("Reformat the formatted platform output, uniform and informed")).toBe(false);
	});
	test("returns a boolean synchronously", () => {
		const r = needsScreen(NON_UI, []);
		expect(typeof r).toBe("boolean");
	});
});

describe("needsScreen: job lists", () => {
	test("a job title naming a button is true", () => {
		expect(needsScreen(NON_UI, [{ title: "Add the submit button", request: "Wire it up" }])).toBe(true);
	});
	test("a job request naming a button is true", () => {
		expect(needsScreen(NON_UI, [{ title: "Wire up", request: "Add a button that resets" }])).toBe(true);
	});
	test("a job description naming a form is true", () => {
		expect(needsScreen(NON_UI, [{ description: "Build the form for sign-up" }])).toBe(true);
	});
	test("a job naming a form is true", () => {
		expect(needsScreen(NON_UI, [{ title: "Build the form", request: "Collect a name" }])).toBe(true);
	});
	test("files ending .tsx or .html are true", () => {
		expect(needsScreen(NON_UI, [{ title: "Add it", files: ["src/App.tsx"] }])).toBe(true);
		expect(needsScreen(NON_UI, [{ title: "Add it", files: ["public/index.html"] }])).toBe(true);
	});
	test("a job request mentioning a .html or .tsx file is true", () => {
		expect(needsScreen(NON_UI, [{ request: "Edit `src/index.html` to add a title" }])).toBe(true);
		expect(needsScreen(NON_UI, [{ request: "Create src/App.tsx" }])).toBe(true);
	});
	test("non-UI job list is false", () => {
		expect(needsScreen(NON_UI, [{ title: "Add sum", request: "Create src/sum.ts", files: ["src/sum.ts"] }])).toBe(false);
	});
	test("negated job mention is false", () => {
		expect(needsScreen(NON_UI, [{ request: "Do it without a screen" }])).toBe(false);
	});
});

describe("needsScreen: saved e2e-word-count feature plans", () => {
	test("every saved word-count feature stays false", () => {
		const dir = join(repoRoot, ".harness/evidence/e2e");
		if (!existsSync(dir)) throw new Error(`saved evidence directory missing: ${dir}`);
		const wordCountRequest = testFeatureRequest("e2e-word-count");
		let checked = 0;
		for (const file of findFeatureFiles(dir)) {
			const f = JSON.parse(readFileSync(file, "utf8")) as {
				project?: string;
				request?: string;
				description?: string;
				job_list?: { jobs?: ScreenRuleJob[] };
				plan?: { jobs?: ScreenRuleJob[] };
			};
			const text = f.request ?? f.description ?? "";
			const isWordCount = f.project === "e2e-word-count" || text === wordCountRequest;
			const lists = [f.plan?.jobs, f.job_list?.jobs].filter((l): l is ScreenRuleJob[] => Array.isArray(l));
			if (!isWordCount || lists.length === 0) continue;
			checked++;
			for (const jobs of lists) expect(needsScreen(text, jobs)).toBe(false);
		}
		console.log(`saved e2e-word-count feature plans checked: ${checked}`);
		expect(checked).toBeGreaterThanOrEqual(15);
	});
});
