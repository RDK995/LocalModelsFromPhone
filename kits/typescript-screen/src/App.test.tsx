import { expect, test } from "bun:test";
import { render } from "@testing-library/react";
import { App } from "./App";

test("App shows its heading", () => {
  const { getByText } = render(<App />);
  expect(getByText("Hello from the screen kit")).toBeTruthy();
});
