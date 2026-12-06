/** M51zzzc (FR91): the naming message waits until it is earned. */

import { describe, it, expect } from "bun:test";
import { ServerError } from "@/api/client";
import {
  PROJECT_INVALID_NAME_MESSAGE,
  PROJECT_NAME_TAKEN_MESSAGE,
  UNREACHABLE_MESSAGE,
} from "@/api/errorMessages";
import { projectFormMessage, submitNewProject } from "./projectsScreen";

describe("projectFormMessage (FR91)", () => {
  it("M51zzzc-AC1: absent for an empty untouched box and for valid names", () => {
    expect(projectFormMessage({ name: "", createTappedEmpty: false, serverError: null })).toBeNull();
    for (const name of ["m52-ts", "A", "a".repeat(64)]) {
      expect(projectFormMessage({ name, createTappedEmpty: false, serverError: null })).toBeNull();
    }
  });

  it("M51zzzc-AC2: present for a rule-breaking name and after Create on an empty box", () => {
    for (const name of ["my app", "my_app", "app!", "a".repeat(65), " ab"]) {
      expect(projectFormMessage({ name, createTappedEmpty: false, serverError: null })).toBe(
        PROJECT_INVALID_NAME_MESSAGE
      );
    }
    expect(projectFormMessage({ name: "", createTappedEmpty: true, serverError: null })).toBe(
      PROJECT_INVALID_NAME_MESSAGE
    );
    expect(
      projectFormMessage({ name: "bad name", createTappedEmpty: false, serverError: PROJECT_NAME_TAKEN_MESSAGE })
    ).toBe(PROJECT_INVALID_NAME_MESSAGE);
  });

  it("M51zzzc-AC3: a server refusal with a valid name is still shown", () => {
    for (const msg of [PROJECT_NAME_TAKEN_MESSAGE, UNREACHABLE_MESSAGE]) {
      expect(projectFormMessage({ name: "ok-name", createTappedEmpty: false, serverError: msg })).toBe(msg);
    }
  });

  it("M51zzzc-AC3: submitNewProject still maps a server refusal to its message", async () => {
    const client = {
      createProject: async () => {
        throw new ServerError("name_taken");
      },
    };
    expect(await submitNewProject(client, "taken", "typescript")).toEqual({
      ok: false,
      message: PROJECT_NAME_TAKEN_MESSAGE,
    });
  });
});
