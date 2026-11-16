/**
 * FR242 (2): the fixed rule that decides whether a feature gets the React screen kit.
 * Pure and deterministic: no model call, no I/O.
 *
 * TRUE when the feature request or any job's title/request/description names a UI word
 * (whole words, case-insensitive) that is not negated ("no screen", "without a UI"),
 * or a job lists a .tsx/.html file, or any of those texts mentions a .tsx/.html file name.
 *
 * Word list: screen, page, form, button, ui, gui, user interface, front end / front-end /
 * frontend, web page / webpage / website, browser, click, checkbox, dropdown, textbox,
 * text box, text field, text input, and "input" only as a UI phrase
 * (input field / box / element / control, <input>). A bare "input" is NOT a UI word:
 * the saved word-count job lists use it as "input text" and "whitespace-only input".
 */

export type ScreenRuleJob = { title?: string; request?: string; description?: string; files?: string[] };

const UI_WORDS = [
	"screens?",
	"pages?",
	"forms?",
	"buttons?",
	"ui",
	"gui",
	"user interfaces?",
	"front[ -]?ends?",
	"web ?pages?",
	"websites?",
	"browsers?",
	"clicks?",
	"clicking",
	"checkbox(?:es)?",
	"dropdowns?",
	"drop-downs?",
	"text ?box(?:es)?",
	"text fields?",
	"text inputs?",
	"input (?:fields?|box(?:es)?|elements?|controls?)",
];

const UI_WORD = new RegExp(`\\b(?:${UI_WORDS.join("|")})\\b`, "gi");
const UI_FILE = /[\w./\\-]*\.(?:tsx|html)\b/i;
const INPUT_TAG = /<input\b/i;
const NEGATORS = new Set(["no", "not", "without", "never", "non", "nor"]);
// How many words before a UI word may carry the negator ("without any UI", "not a page").
const NEGATION_WINDOW = 3;

function mentionsUiWord(text: string): boolean {
	for (const match of text.matchAll(UI_WORD)) {
		const before = text.slice(0, match.index).toLowerCase().match(/[a-z']+/g) ?? [];
		const near = before.slice(-NEGATION_WINDOW);
		if (!near.some((w) => NEGATORS.has(w))) return true;
	}
	return false;
}

function textIsUi(text: string | undefined): boolean {
	if (!text) return false;
	return mentionsUiWord(text) || INPUT_TAG.test(text) || UI_FILE.test(text);
}

export function needsScreen(request: string, jobs: ScreenRuleJob[] = []): boolean {
	if (textIsUi(request)) return true;
	for (const job of jobs) {
		if (textIsUi(job.title) || textIsUi(job.request) || textIsUi(job.description)) return true;
		if ((job.files ?? []).some((f) => /\.(?:tsx|html)$/i.test(f))) return true;
	}
	return false;
}

/**
 * FR242 (3): the fixed word list that marks a question as "which framework or library to build the screen with".
 * Matched as whole words, case-insensitive, in the question text or any option label. Words only, no model call.
 */
export const FRAMEWORK_QUESTION_WORDS = [
	"framework",
	"library",
	"libraries",
	"React",
	"Vue",
	"Angular",
	"Svelte",
	"plain TypeScript",
	"plain HTML",
	"plain JavaScript",
	"vanilla",
	"DOM",
] as const;

const FRAMEWORK_WORD = new RegExp(`\\b(?:${FRAMEWORK_QUESTION_WORDS.map((w) => w.replace(/ /g, "\\s+")).join("|")})\\b`, "i");

/** FR242 (3): true when the question (text or any option label) asks about the framework or library; pure and deterministic. */
export function isFrameworkQuestion(q: { question: string; options: { label: string }[] }): boolean {
	return FRAMEWORK_WORD.test(q.question) || q.options.some((o) => FRAMEWORK_WORD.test(o.label));
}

/** FR242 (3): the answer recorded for a screen feature in place of the dropped framework question. */
export const SCREEN_KIT_FRAMEWORK_ANSWER = "React (screen kit)";

/** FR242 (3): the question text of the recorded, already-answered entry. */
export const SCREEN_KIT_FRAMEWORK_QUESTION = "Which framework or library should the screen be built with?";
