/**
 * M51v / FR78: worked examples for the two fresh-context check reviews. Each is a known-good check marked as a pass,
 * written from the good fixtures (server/scripts/fixtures/m51s/good) that the coder model wrongly failed in M51u.
 * They show the reviewer what a pass looks like; they do not change the fail grounds.
 * M63zzb / FR148: the step-definition examples now include one bad step definition marked as a fail (example 3).
 */

export const SCENARIO_REVIEW_EXAMPLES =
  "Worked examples. Each is a good proposal; the expected verdict is pass. The steps are marked (new) because they are not in the step library yet, and that is fine.\n" +
  "Example 1 (expected verdict: pass). Request: add a farewell. Scenario \"Saying goodbye to Ken\" (new): " +
  "Given a person called \"Ken\" (new); When I say farewell to them (new); Then the farewell is \"Goodbye, Ken!\" (new). " +
  "Why it passes: it matches the request, the When gives the Then what it needs, and a step that does not exist yet is expected.\n" +
  "Example 2 (expected verdict: pass). Request: make the greeting say Hi. Scenario \"Greeting the world says Hi\" (new): " +
  "Given a visitor called \"World\" (new); When I greet the visitor (new); Then the new greeting is \"Hi, World!\" (new). " +
  "Why it passes: the new steps are plain sentences in Given, When, Then order, and the new behaviour is labelled new.\n" +
  "Example 3 (expected verdict: pass). Request: greet \"Hello, friend!\" when no name is given. Scenario \"Greeting with no name\" (new): " +
  "Given no name has been given (new); When I greet without a name (new); Then the greeting is \"Hello, friend!\" (library step). " +
  "Scenario \"Greeting Ken still works\" (keeps working): Given the name \"Ken\"; When I greet them; Then the greeting is \"Hello, Ken!\" (library steps). " +
  "Why it passes: new steps beside library steps are fine, and the labels are right.";

// M63zzb / FR148: example 3 is a bad step definition marked as a fail, for reason (5).
export const STEP_DEFINITION_REVIEW_EXAMPLES =
  "Worked examples. Examples 1 and 2 are good step definitions and pass; example 3 is a bad one and fails.\n" +
  "Example 1 (expected verdict: pass). Step: When I greet the guest with the title {string}. Code: try { const mod = await import(\"../../src/greet.ts\"); result = mod.greet(guest, title); } catch (error) { result = error; }. " +
  "Why it passes: greet(guest, title) calls a second argument the approved change will add, so it is not there yet; that is expected, and the error is kept for the Then step.\n" +
  "Example 2 (expected verdict: pass). Step: Then the new greeting is {string}. Code: assert.equal(result, expected). " +
  "Why it passes: it asserts exactly the result its words state. It fails until greet is changed, which is expected: the red gate needs that failure.\n" +
  "Example 3 (expected verdict: fail). Step: Then the text contains a <label> element associated with a <input> of type text. " +
  "Code: assert.match(html, /<label[^>]*for=\"([^\"]+)\"[^>]*>[\\s\\S]*<input[^>]*id=\"\\1\"[^>]*type=\"text\"/). " +
  "Why it fails: it accepts only id before type and only a label linked by for/id; <input type=\"text\" id=\"name\"> and a label wrapping the input are both correct and both rejected (reason 5).";
