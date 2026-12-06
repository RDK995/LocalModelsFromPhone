import assert from "node:assert/strict";
import { Given, Then, When } from "@cucumber/cucumber";
import { greet } from "../../src/greet.ts";

let name = "";
let greeting = "";

Given("the name {string}", (value: string) => {
  name = value;
});

When("I greet them", () => {
  greeting = greet(name);
});

Then("the greeting is {string}", (expected: string) => {
  assert.equal(greeting, expected);
});
