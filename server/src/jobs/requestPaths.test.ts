import { describe, it, expect } from "bun:test";
import { requestFilePaths } from "./requestPaths";

/** M63zzzzn-AC3: FR210 (2), (5)(d). */

describe("requestFilePaths", () => {
  it("finds the four paths in a parenthesised, comma-separated list", () => {
    expect(requestFilePaths("Initialize (svelte.config.js, vite.config.ts, src/app.html, src/routes/+layout.svelte), then go.")).toEqual([
      "svelte.config.js",
      "vite.config.ts",
      "src/app.html",
      "src/routes/+layout.svelte",
    ]);
  });

  it("does not take folders, dotfiles without an ending, package names or at-rules", () => {
    expect(requestFilePaths("The src/ folder (just a .gitkeep) with @scope/name and @tailwind base")).toEqual([]);
  });

  it("does not take URLs", () => {
    expect(requestFilePaths("See https://example.com/docs/a.html and http://x.dev/b.ts for more")).toEqual([]);
  });

  it("finds a path ending a sentence and dedupes in request order", () => {
    expect(requestFilePaths("Edit src/a.ts and ./src/b.css. Then src/a.ts again; and README.md.")).toEqual(["src/a.ts", "src/b.css", "README.md"]);
  });

  it("drops a path projectPath refuses", () => {
    expect(requestFilePaths("Edit ../outside.ts and ok.ts")).toEqual(["ok.ts"]);
  });

  it("finds the run's request paths and nothing else", () => {
    const request =
      "The src/ folder is still empty (just a .gitkeep), so I need a minimal SvelteKit bootstrap in place before Tailwind can be wired up. Initialize the basic SvelteKit structure (svelte.config.js, vite.config.ts, src/app.html, src/routes/+layout.svelte), then install tailwindcss, postcss, and autoprefixer as dev dependencies with bun, create tailwind.config.js and postcss.config.js at the project root, and add the @tailwind base/components/utilities directives to a new src/app.css that gets imported in the layout so it loads on every page.";
    expect(requestFilePaths(request)).toEqual([
      "svelte.config.js",
      "vite.config.ts",
      "src/app.html",
      "src/routes/+layout.svelte",
      "tailwind.config.js",
      "postcss.config.js",
      "src/app.css",
    ]);
  });
});
