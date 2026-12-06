import { describe, expect, test } from "bun:test";
import { isFrameworkQuestion } from "./screenKit";

/** FR242 (3): the fixed word rule that marks a framework or library question. */
const opts = (...labels: string[]) => labels.map((label) => ({ label }));

describe("isFrameworkQuestion (FR242 (3))", () => {
	test("true when the question text names a framework word", () => {
		expect(isFrameworkQuestion({ question: "Which framework should the screen use?", options: opts("A", "B") })).toBe(true);
		expect(isFrameworkQuestion({ question: "Which Library do you want?", options: opts("A", "B") })).toBe(true);
		expect(isFrameworkQuestion({ question: "Build it with React?", options: opts("Yes", "No") })).toBe(true);
		expect(isFrameworkQuestion({ question: "Touch the DOM directly?", options: opts("Yes", "No") })).toBe(true);
	});

	test("true when an option label names a framework word", () => {
		expect(isFrameworkQuestion({ question: "How should it be built?", options: opts("Vue", "Other") })).toBe(true);
		expect(isFrameworkQuestion({ question: "How should it be built?", options: opts("plain TypeScript", "Other") })).toBe(true);
		expect(isFrameworkQuestion({ question: "How should it be built?", options: opts("Plain  typescript", "Other") })).toBe(true);
	});

	test("false for ordinary questions and for words that only contain a listed word", () => {
		expect(isFrameworkQuestion({ question: "Should items be sorted?", options: opts("Yes", "No") })).toBe(false);
		expect(isFrameworkQuestion({ question: "What should the button say?", options: opts("Submit", "Send") })).toBe(false);
		expect(isFrameworkQuestion({ question: "Should the page be reactive and domain-aware?", options: opts("Yes", "No") })).toBe(false);
	});
});
