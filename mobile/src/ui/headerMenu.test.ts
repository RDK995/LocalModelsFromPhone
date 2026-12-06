import { describe, it, expect, mock } from "bun:test";
import { headerMenuItems, closedMenu, toggleMenu, selectMenuItem, dismissMenu } from "./headerMenu";
import type { HeaderMenuItem } from "./headerMenu";

const labels = (items: HeaderMenuItem[]) => items.map((i) => i.label);
const routes = (items: HeaderMenuItem[]) => items.map((i) => i.route);

describe("headerMenuItems", () => {
  it("M63f-AC1: conversations + coding lists exactly Projects, Models, Settings in order, with no Jobs entry", () => {
    const items = headerMenuItems("conversations", "coding");
    expect(labels(items)).toEqual(["Projects", "Models", "Settings"]);
    expect(routes(items)).toEqual(["/projects", "/models", "/settings"]);
    expect(items.some((i) => i.label === "Jobs")).toBe(false);
    expect(items.some((i) => i.route === "/jobs")).toBe(false);
  });

  it("M51zu-AC1 (FR111: Jobs entry removed): conversations + coding lists Projects, Models, Settings in order", () => {
    const items = headerMenuItems("conversations", "coding");
    expect(labels(items)).toEqual(["Projects", "Models", "Settings"]);
    expect(routes(items)).toEqual(["/projects", "/models", "/settings"]);
    expect(items.map((i) => i.testID)).toEqual([
      "projects-entry",
      "models-entry",
      "settings-entry",
    ]);
  });

  it("M51zu-AC1: conversations + chat lists only Models and Settings", () => {
    const items = headerMenuItems("conversations", "chat");
    expect(labels(items)).toEqual(["Models", "Settings"]);
    expect(routes(items)).toEqual(["/models", "/settings"]);
    expect(items.map((i) => i.testID)).toEqual(["models-entry", "settings-entry"]);
  });

  it("M51zu-AC1: chat + coding lists Chats, Models, Settings in order", () => {
    const items = headerMenuItems("chat", "coding");
    expect(labels(items)).toEqual(["Chats", "Models", "Settings"]);
    expect(routes(items)).toEqual(["/conversations", "/models", "/settings"]);
    expect(items.map((i) => i.testID)).toEqual(["chats-entry", "models-entry", "settings-entry"]);
  });

  it("M51zu-AC1: chat + chat lists Chats, Models, Settings in order", () => {
    const items = headerMenuItems("chat", "chat");
    expect(labels(items)).toEqual(["Chats", "Models", "Settings"]);
    expect(routes(items)).toEqual(["/conversations", "/models", "/settings"]);
    expect(items.map((i) => i.testID)).toEqual(["chats-entry", "models-entry", "settings-entry"]);
  });
});

describe("menu state", () => {
  const allLists = [
    headerMenuItems("conversations", "coding"),
    headerMenuItems("conversations", "chat"),
    headerMenuItems("chat", "coding"),
    headerMenuItems("chat", "chat"),
  ];

  it("M51zu-AC2: selectMenuItem navigates once to each item's route and closes, for every item", () => {
    for (const list of allLists) {
      for (const item of list) {
        const navigate = mock((_route: string) => {});
        const next = selectMenuItem({ open: true }, item, navigate);
        expect(navigate).toHaveBeenCalledTimes(1);
        expect(navigate).toHaveBeenCalledWith(item.route);
        expect(next).toEqual({ open: false });
      }
    }
  });

  it("M51zu-AC2: dismissMenu on an open menu closes it and never navigates", () => {
    const navigate = mock((_route: string) => {});
    const next = dismissMenu({ open: true });
    expect(next).toEqual({ open: false });
    expect(navigate).not.toHaveBeenCalled();
    for (const list of allLists) {
      for (const item of list) {
        expect(navigate).not.toHaveBeenCalledWith(item.route);
      }
    }
  });

  it("M51zu-AC2: closedMenu is closed, toggleMenu opens it and toggling again closes it", () => {
    expect(closedMenu).toEqual({ open: false });
    const opened = toggleMenu(closedMenu);
    expect(opened).toEqual({ open: true });
    expect(toggleMenu(opened)).toEqual({ open: false });
  });
});
