import { describe, it, expect } from "bun:test";
import { widenContainerText } from "./redRules";

// FR249 (1), AC248: the container-text widen also covers a short chain (children[n], firstElementChild, ...) and a role / test-id lookup.
const body = (lines: string): string => `import { expect, test } from "bun:test";\n\ntest("t", () => {\n${lines}\n});\n`;

describe("widenContainerText through a role or test-id lookup (FR249 (1))", () => {
  it("(a) job 2's block: the list child text check is widened, the toHaveLength line is unchanged", () => {
    const source = body(
      '  const list = getByRole("list");\n  expect(list.children).toHaveLength(1);\n  expect(list.children[0].textContent).toBe("New item");',
    );
    const r = widenContainerText(source);
    expect(r.source).toContain('expect(list.children[0].textContent).toContain("New item")');
    expect(r.source).toContain("expect(list.children).toHaveLength(1);");
    expect(r.changes.length).toBe(1);
    expect(r.changes[0].before).toBe('expect(list.children[0].textContent).toBe("New item")');
    expect(r.changes[0].after).toBe('expect(list.children[0].textContent).toContain("New item")');
  });

  const widened: [string, string, string][] = [
    ["children.item(n)", 'const list = getByRole("list");', 'expect(list.children.item(0).textContent).toBe("A");'],
    ["firstElementChild!", 'const list = getByRole("list");', 'expect(list.firstElementChild!.textContent).toBe("A");'],
    ["lastElementChild?.", 'const list = getByRole("list");', 'expect(list.lastElementChild?.textContent).toBe("A");'],
    ["children?.[0]?.", 'const list = getByRole("list");', 'expect(list.children?.[0]?.textContent).toBe("A");'],
    ["children[0]!", 'const list = getByRole("list");', 'expect(list.children[0]!.textContent).toBe("A");'],
    ["render-result getByRole listitem", 'const { getByRole } = render(<App />);\n  const item = getByRole("listitem");', 'expect(item.textContent).toBe("A");'],
    ["await findByRole row", 'const row = await findByRole("row");', 'expect(row.textContent).toBe("A");'],
    ["screen.getAllByRole table", 'const t = screen.getAllByRole("table")[0];', 'expect(t.textContent).toBe("A");'],
    ["view.getByRole form", 'const f = view.getByRole("form");', 'expect(f.textContent).toBe("A");'],
    ["getByTestId children[0]", 'const box = getByTestId("todo-list");', 'expect(box.children[0].textContent).toBe("A");'],
    ["querySelector ul children[0]", 'const box = container.querySelector("ul");', 'expect(box.children[0].textContent).toBe("A");'],
  ];
  for (const [name, bind, check] of widened) {
    it(`(b) ${name} is widened`, () => {
      const source = body(`  ${bind}\n  ${check}`);
      const r = widenContainerText(source);
      expect(r.source).toBe(source.replace(".toBe(", ".toContain("));
      expect(r.changes.length).toBe(1);
    });
  }

  const left: [string, string][] = [
    ["a button inline", 'expect(getByRole("button").textContent).toBe("Delete");'],
    ["a name bound to a button", 'const b = getByRole("button");\n  expect(b.textContent).toBe("Delete");'],
    ["a heading role", 'const h = getByRole("heading");\n  expect(h.textContent).toBe("Todos");'],
    ["an h1 query", 'const h = container.querySelector("h1");\n  expect(h.textContent).toBe("Todos");'],
    ["an empty text on a list child", 'const list = getByRole("list");\n  expect(list.children[0].textContent).toBe("");'],
    ["a whitespace text on a list child", 'const list = getByRole("list");\n  expect(list.children[0].textContent).toBe("  ");'],
  ];
  for (const [name, lines] of left) {
    it(`(c) ${name} is left alone`, () => {
      const source = body(`  ${lines}`);
      const r = widenContainerText(source);
      expect(r.source).toBe(source);
      expect(r.changes.length).toBe(0);
    });
  }
});
