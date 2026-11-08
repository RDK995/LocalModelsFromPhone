import { describe, it, expect } from "bun:test";
import { givenWhenErrorOf, type GateFailure } from "./redGate";

const tsFailure = (step: string, message: string): GateFailure => ({
  kind: "given_when_error",
  scenario: "S",
  step,
  detail: `Step "${step}" failed before any Then step: ${message}`,
});
const pyFailure = (step: string, last: string): GateFailure => ({
  kind: "given_when_error",
  scenario: "S",
  step,
  detail: `Step "${step}" ended failed before any Then step could fail: ${last}`,
});

describe("M63zzi-AC1: a red-gate given_when_error that is not a code crash is recorded", () => {
  it("M63zzi-AC1 a missing file and an assertion failure are recorded with the step and the error's first line", () => {
    expect(givenWhenErrorOf(tsFailure("the file vite.config.ts exists", "vite.config.ts does not exist"))).toEqual({
      step: "the file vite.config.ts exists",
      error: "vite.config.ts does not exist",
    });
    expect(givenWhenErrorOf(tsFailure("x is set", "AssertionError: expected 1 to be 2\nsecond line"))).toEqual({
      step: "x is set",
      error: "AssertionError: expected 1 to be 2",
    });
    expect(givenWhenErrorOf(pyFailure("a file exists", "AssertionError: no such file"))).toEqual({ step: "a file exists", error: "AssertionError: no such file" });
  });

  it("M63zzi-AC1 a TypeError, ReferenceError, SyntaxError or Node argument-type error is not recorded", () => {
    expect(givenWhenErrorOf(tsFailure("s", 'The "path" argument must be of type string. Received undefined'))).toBeNull();
    expect(givenWhenErrorOf(tsFailure("s", "ERR_INVALID_ARG_TYPE: bad"))).toBeNull();
    expect(givenWhenErrorOf(tsFailure("s", "TypeError: x is not a function"))).toBeNull();
    expect(givenWhenErrorOf(tsFailure("s", "x is not a function"))).toBeNull();
    expect(givenWhenErrorOf(tsFailure("s", "Cannot read properties of undefined (reading 'a')"))).toBeNull();
    expect(givenWhenErrorOf(tsFailure("s", "foo is not defined"))).toBeNull();
    expect(givenWhenErrorOf(pyFailure("s", "ReferenceError: foo"))).toBeNull();
    expect(givenWhenErrorOf(pyFailure("s", "SyntaxError: invalid syntax"))).toBeNull();
  });

  it("M63zzi-AC1 other failure kinds and failures without an error text are not recorded", () => {
    expect(givenWhenErrorOf({ kind: "undefined", step: "s", detail: "Step is undefined." })).toBeNull();
    expect(givenWhenErrorOf({ kind: "given_when_error", step: "s", detail: 'Step "s" ended skipped.' })).toBeNull();
  });
});
