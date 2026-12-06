# End-to-end run: e2e-list-screen

- Feature: e2e-list-screen (feature 45b04efe-7bb2-4ea5-8ec2-9f676d027d5e)
- Code commit: 9ebfff2a20c58425fb7ff4136f2715205d310455
- Result: FAIL
- Where it stopped: while the jobs were running, at job 7409ab87-1022-4224-924d-ef171acc591b, with the feature in state "paused"
- The server's reason: job 7409ab87-1022-4224-924d-ef171acc591b became stuck: The final_unit check failed (bun test, exit 1).
bun test v1.4.0 (1381054db)
src/ListItem.test.tsx:
54 |       const elementStrings = els.map(element => getElementError(null, element).message).join('\n\n');
55 |       throw getMultipleElementsFoundError(`${getMultipleError(container, ...args)}
56 | 
57 | Here are the matching elements:
58 | 
59 | ${elementStrings}`, container);
                                  ^
TestingLibraryElementError: Found multiple elements with the role "button"
Here are the matching elements:
Ignored nodes: comments, script, style
[36m<button[39m
  [33mtype[39m=[32m"button"[39m
[36m>[39m
  [0m×[0m
[36m</button>[39m
Ignored nodes: comments, script, style
[36m<button[39m
  [33mtype[39m=[32m"button"[39m
[36m>[39m
  [0m×[0m
[36m</button>[39m
(If this is intentional, then use the `*AllBy*` variant of the query (like `queryAllByText`, `getAllByText`, or `findAllByText`)).
Ignored nodes: comments, script, style
[36m<body>[39m
  [36m<div>[39m
    [36m<div>[39m
      [36m<span>[39m
        [0mTest Item[0m
      [36m</span>[39m
      [36m<button[39m
        [33mtype[39m=[32m"button"[39m
      [36m>[39m
        [0m×[0m
      [36m</button>[39m
    [36m</div>[39m
  [36m</div>[39m
  [36m<div>[39m
    [36m<div>[39m
      [36m<span>[39m
        [0mTest Item[0m
      [36m</span>[39m
      [36m<button[39m
        [33mtype[39m=[32m"button"[39m
      [36m>[39m
        [0m×[0m
      [36m</button>[39m
    [36m</div>[39m
  [36m</div>[39m
[36m</body>[39m
(fail) ListItem > renders a remove button with × symbol [4.96ms]
54 |       const elementStrings = els.map(element => getElementError(null, element).message).join('\n\n');
55 |       throw getMultipleElementsFoundError(`${getMultipleError(container, ...args)}
56 | 
57 | Here are the matching elements:
58 | 
59 | ${elementStrings}`, container);
                                  ^
TestingLibraryElementError: Found multiple elements with the role "button"
Here are the matching elements:
Ignored nodes: comments, script, style
[36m<button[39m
  [33mtype[39m=[32m"button"[39m
[36m>[39m
  [0m×[0m
[36m</button>[39m
Ignored nodes: comments, script, style
[36m<button[39m
  [33mtype[39m=[32m"button"[39m
[36m>[39m
  [0m×[0m
[36m</button>[39m
Ignored nodes: comments, script, style
[36m<button[39m
  [33mtype[39m=[32m"button"[39m
[36m>[39m
  [0m×[0m
[36m</button>[39m
(If this is intentional, then use the `*AllBy*` variant of the query (like `queryAllByText`, `getAllByText`, or `findAllByText`)).
Ignored nodes: comments, script, style
[36m<body>[39m
  [36m<div>[39m
    [36m<div>[39m
      [36m<span>[39m
        [0mTest Item[0m
      [36m</span>[39m
      [36m<button[39m
        [33mtype[39m=[32m"button"[39m
      [36m>[39m
        [0m×[0m
      [36m</button>[39m
    [36m</div>[39m
  [36m</div>[39m
  [36m<div>[39m
    [36m<div>[39m
      [36m<span>[39m
        [0mTest Item[0m
      [36m</span>[39m
      [36m<button[39m
        [33mtype[39m=[32m"button"[39m
      [36m>[39m
        [0m×[0m
      [36m</button>[39m
    [36m</div>[39m
  [36m</div>[39m
  [36m<div>[39m
    [36m<div>[39m
      [36m<span>[39m
        [0mTest Item[0m
      [36m</span>[39m
      [36m<button[39m
        [33mtype[39m=[32m"button"[39m
      [36m>[39m
        [0m×[0m
      [36m</button>[39m
    [36m</div>[39m
  [36m</div>[39m
[36m</body>[39m
(fail) ListItem > calls onRemove when the remove button is clicked [5.26ms]
 2 pass
 2 fail
 2 expect() calls
Ran 4 tests across 3 files. [143.00ms]; the feature became paused: Job 1 (ListItem row component) is stuck: The final_unit check failed (bun test, exit 1).
bun test v1.4.0 (1381054db)
src/ListItem.test.tsx:
54 |       const elementStrings = els.map(element => getElementError(null, element).message).join('\n\n');
55 |       throw getMultipleElementsFoundError(`${getMultipleError(container, ...args)}
56 | 
57 | Here are the matching elements:
58 | 
59 | ${elementStrings}`, container);
                                  ^
TestingLibraryElementError: Found multiple elements with the role "button"
Here are the matching elements:
Ignored nodes: comments, script, style
[36m<button[39m
  [33mtype[39m=[32m"button"[39m
[36m>[39m
  [0m×[0m
[36m</button>[39m
Ignored nodes: comments, script, style
[36m<button[39m
  [33mtype[39m=[32m"button"[39m
[36m>[39m
  [0m×[0m
[36m</button>[39m
(If this is intentional, then use the `*AllBy*` variant of the query (like `queryAllByText`, `getAllByText`, or `findAllByText`)).
Ignored nodes: comments, script, style
[36m<body>[39m
  [36m<div>[39m
    [36m<div>[39m
      [36m<span>[39m
        [0mTest Item[0m
      [36m</span>[39m
      [36m<button[39m
        [33mtype[39m=[32m"button"[39m
      [36m>[39m
        [0m×[0m
      [36m</button>[39m
    [36m</div>[39m
  [36m</div>[39m
  [36m<div>[39m
    [36m<div>[39m
      [36m<span>[39m
        [0mTest Item[0m
      [36m</span>[39m
      [36m<button[39m
        [33mtype[39m=[32m"button"[39m
      [36m>[39m
        [0m×[0m
      [36m</button>[39m
    [36m</div>[39m
  [36m</div>[39m
[36m</body>[39m
(fail) ListItem > renders a remove button with × symbol [4.96ms]
54 |       const elementStrings = els.map(element => getElementError(null, element).message).join('\n\n');
55 |       throw getMultipleElementsFoundError(`${getMultipleError(container, ...args)}
56 | 
57 | Here are the matching elements:
58 | 
59 | ${elementStrings}`, container);
                                  ^
TestingLibraryElementError: Found multiple elements with the role "button"
Here are the matching elements:
Ignored nodes: comments, script, style
[36m<button[39m
  [33mtype[39m=[32m"button"[39m
[36m>[39m
  [0m×[0m
[36m</button>[39m
Ignored nodes: comments, script, style
[36m<button[39m
  [33mtype[39m=[32m"button"[39m
[36m>[39m
  [0m×[0m
[36m</button>[39m
Ignored nodes: comments, script, style
[36m<button[39m
  [33mtype[39m=[32m"button"[39m
[36m>[39m
  [0m×[0m
[36m</button>[39m
(If this is intentional, then use the `*AllBy*` variant of the query (like `queryAllByText`, `getAllByText`, or `findAllByText`)).
Ignored nodes: comments, script, style
[36m<body>[39m
  [36m<div>[39m
    [36m<div>[39m
      [36m<span>[39m
        [0mTest Item[0m
      [36m</span>[39m
      [36m<button[39m
        [33mtype[39m=[32m"button"[39m
      [36m>[39m
        [0m×[0m
      [36m</button>[39m
    [36m</div>[39m
  [36m</div>[39m
  [36m<div>[39m
    [36m<div>[39m
      [36m<span>[39m
        [0mTest Item[0m
      [36m</span>[39m
      [36m<button[39m
        [33mtype[39m=[32m"button"[39m
      [36m>[39m
        [0m×[0m
      [36m</button>[39m
    [36m</div>[39m
  [36m</div>[39m
  [36m<div>[39m
    [36m<div>[39m
      [36m<span>[39m
        [0mTest Item[0m
      [36m</span>[39m
      [36m<button[39m
        [33mtype[39m=[32m"button"[39m
      [36m>[39m
        [0m×[0m
      [36m</button>[39m
    [36m</div>[39m
  [36m</div>[39m
[36m</body>[39m
(fail) ListItem > calls onRemove when the remove button is clicked [5.26ms]
 2 pass
 2 fail
 2 expect() calls
Ran 4 tests across 3 files. [143.00ms]
- The owner's real server: stayed idle during the run
- Summary: job 7409ab87-1022-4224-924d-ef171acc591b became stuck: The final_unit check failed (bun test, exit 1).
bun test v1.4.0 (1381054db)
src/ListItem.test.tsx:
54 |       const elementStrings = els.map(element => getElementError(null, element).message).join('\n\n');
55 |       throw getMultipleElementsFoundError(`${getMultipleError(container, ...args)}
56 | 
57 | Here are the matching elements:
58 | 
59 | ${elementStrings}`, container);
                                  ^
TestingLibraryElementError: Found multiple elements with the role "button"
Here are the matching elements:
Ignored nodes: comments, script, style
[36m<button[39m
  [33mtype[39m=[32m"button"[39m
[36m>[39m
  [0m×[0m
[36m</button>[39m
Ignored nodes: comments, script, style
[36m<button[39m
  [33mtype[39m=[32m"button"[39m
[36m>[39m
  [0m×[0m
[36m</button>[39m
(If this is intentional, then use the `*AllBy*` variant of the query (like `queryAllByText`, `getAllByText`, or `findAllByText`)).
Ignored nodes: comments, script, style
[36m<body>[39m
  [36m<div>[39m
    [36m<div>[39m
      [36m<span>[39m
        [0mTest Item[0m
      [36m</span>[39m
      [36m<button[39m
        [33mtype[39m=[32m"button"[39m
      [36m>[39m
        [0m×[0m
      [36m</button>[39m
    [36m</div>[39m
  [36m</div>[39m
  [36m<div>[39m
    [36m<div>[39m
      [36m<span>[39m
        [0mTest Item[0m
      [36m</span>[39m
      [36m<button[39m
        [33mtype[39m=[32m"button"[39m
      [36m>[39m
        [0m×[0m
      [36m</button>[39m
    [36m</div>[39m
  [36m</div>[39m
[36m</body>[39m
(fail) ListItem > renders a remove button with × symbol [4.96ms]
54 |       const elementStrings = els.map(element => getElementError(null, element).message).join('\n\n');
55 |       throw getMultipleElementsFoundError(`${getMultipleError(container, ...args)}
56 | 
57 | Here are the matching elements:
58 | 
59 | ${elementStrings}`, container);
                                  ^
TestingLibraryElementError: Found multiple elements with the role "button"
Here are the matching elements:
Ignored nodes: comments, script, style
[36m<button[39m
  [33mtype[39m=[32m"button"[39m
[36m>[39m
  [0m×[0m
[36m</button>[39m
Ignored nodes: comments, script, style
[36m<button[39m
  [33mtype[39m=[32m"button"[39m
[36m>[39m
  [0m×[0m
[36m</button>[39m
Ignored nodes: comments, script, style
[36m<button[39m
  [33mtype[39m=[32m"button"[39m
[36m>[39m
  [0m×[0m
[36m</button>[39m
(If this is intentional, then use the `*AllBy*` variant of the query (like `queryAllByText`, `getAllByText`, or `findAllByText`)).
Ignored nodes: comments, script, style
[36m<body>[39m
  [36m<div>[39m
    [36m<div>[39m
      [36m<span>[39m
        [0mTest Item[0m
      [36m</span>[39m
      [36m<button[39m
        [33mtype[39m=[32m"button"[39m
      [36m>[39m
        [0m×[0m
      [36m</button>[39m
    [36m</div>[39m
  [36m</div>[39m
  [36m<div>[39m
    [36m<div>[39m
      [36m<span>[39m
        [0mTest Item[0m
      [36m</span>[39m
      [36m<button[39m
        [33mtype[39m=[32m"button"[39m
      [36m>[39m
        [0m×[0m
      [36m</button>[39m
    [36m</div>[39m
  [36m</div>[39m
  [36m<div>[39m
    [36m<div>[39m
      [36m<span>[39m
        [0mTest Item[0m
      [36m</span>[39m
      [36m<button[39m
        [33mtype[39m=[32m"button"[39m
      [36m>[39m
        [0m×[0m
      [36m</button>[39m
    [36m</div>[39m
  [36m</div>[39m
[36m</body>[39m
(fail) ListItem > calls onRemove when the remove button is clicked [5.26ms]
 2 pass
 2 fail
 2 expect() calls
Ran 4 tests across 3 files. [143.00ms]; the feature became paused: Job 1 (ListItem row component) is stuck: The final_unit check failed (bun test, exit 1).
bun test v1.4.0 (1381054db)
src/ListItem.test.tsx:
54 |       const elementStrings = els.map(element => getElementError(null, element).message).join('\n\n');
55 |       throw getMultipleElementsFoundError(`${getMultipleError(container, ...args)}
56 | 
57 | Here are the matching elements:
58 | 
59 | ${elementStrings}`, container);
                                  ^
TestingLibraryElementError: Found multiple elements with the role "button"
Here are the matching elements:
Ignored nodes: comments, script, style
[36m<button[39m
  [33mtype[39m=[32m"button"[39m
[36m>[39m
  [0m×[0m
[36m</button>[39m
Ignored nodes: comments, script, style
[36m<button[39m
  [33mtype[39m=[32m"button"[39m
[36m>[39m
  [0m×[0m
[36m</button>[39m
(If this is intentional, then use the `*AllBy*` variant of the query (like `queryAllByText`, `getAllByText`, or `findAllByText`)).
Ignored nodes: comments, script, style
[36m<body>[39m
  [36m<div>[39m
    [36m<div>[39m
      [36m<span>[39m
        [0mTest Item[0m
      [36m</span>[39m
      [36m<button[39m
        [33mtype[39m=[32m"button"[39m
      [36m>[39m
        [0m×[0m
      [36m</button>[39m
    [36m</div>[39m
  [36m</div>[39m
  [36m<div>[39m
    [36m<div>[39m
      [36m<span>[39m
        [0mTest Item[0m
      [36m</span>[39m
      [36m<button[39m
        [33mtype[39m=[32m"button"[39m
      [36m>[39m
        [0m×[0m
      [36m</button>[39m
    [36m</div>[39m
  [36m</div>[39m
[36m</body>[39m
(fail) ListItem > renders a remove button with × symbol [4.96ms]
54 |       const elementStrings = els.map(element => getElementError(null, element).message).join('\n\n');
55 |       throw getMultipleElementsFoundError(`${getMultipleError(container, ...args)}
56 | 
57 | Here are the matching elements:
58 | 
59 | ${elementStrings}`, container);
                                  ^
TestingLibraryElementError: Found multiple elements with the role "button"
Here are the matching elements:
Ignored nodes: comments, script, style
[36m<button[39m
  [33mtype[39m=[32m"button"[39m
[36m>[39m
  [0m×[0m
[36m</button>[39m
Ignored nodes: comments, script, style
[36m<button[39m
  [33mtype[39m=[32m"button"[39m
[36m>[39m
  [0m×[0m
[36m</button>[39m
Ignored nodes: comments, script, style
[36m<button[39m
  [33mtype[39m=[32m"button"[39m
[36m>[39m
  [0m×[0m
[36m</button>[39m
(If this is intentional, then use the `*AllBy*` variant of the query (like `queryAllByText`, `getAllByText`, or `findAllByText`)).
Ignored nodes: comments, script, style
[36m<body>[39m
  [36m<div>[39m
    [36m<div>[39m
      [36m<span>[39m
        [0mTest Item[0m
      [36m</span>[39m
      [36m<button[39m
        [33mtype[39m=[32m"button"[39m
      [36m>[39m
        [0m×[0m
      [36m</button>[39m
    [36m</div>[39m
  [36m</div>[39m
  [36m<div>[39m
    [36m<div>[39m
      [36m<span>[39m
        [0mTest Item[0m
      [36m</span>[39m
      [36m<button[39m
        [33mtype[39m=[32m"button"[39m
      [36m>[39m
        [0m×[0m
      [36m</button>[39m
    [36m</div>[39m
  [36m</div>[39m
  [36m<div>[39m
    [36m<div>[39m
      [36m<span>[39m
        [0mTest Item[0m
      [36m</span>[39m
      [36m<button[39m
        [33mtype[39m=[32m"button"[39m
      [36m>[39m
        [0m×[0m
      [36m</button>[39m
    [36m</div>[39m
  [36m</div>[39m
[36m</body>[39m
(fail) ListItem > calls onRemove when the remove button is clicked [5.26ms]
 2 pass
 2 fail
 2 expect() calls
Ran 4 tests across 3 files. [143.00ms]

## How long each stage took

- project: 0.5 s
- questions: 2378.6 s
- plan: 3.0 s
- total: 2590.1 s

## Package requests

- none

## Job questions

- none

## Helped answers

- none

## Jobs

- 7409ab87-1022-4224-924d-ef171acc591b
