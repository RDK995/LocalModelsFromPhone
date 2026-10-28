import { expect, test } from "bun:test";
import { greet } from "./greet.ts";

test("greet says hello to the name", () => {
  expect(greet("World")).toBe("Hello, World!");
});
