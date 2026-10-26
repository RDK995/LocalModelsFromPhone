# M52 final phone run 2026-10-26 (owner screenshots, copied from session uploads)

Copied verbatim by the implement session; filenames keep upload ids. Observations below are from looking at the screenshots only, unverified against the server.

- 01-08 (18:02-18:04): menu (FR85); Projects list; Jobs from project tap m52-ts preselected, small delete-all link (FR89/FR98); throwaway README job deleted while Clarifying (FR96 confirm + 'This job was deleted.'); delete-all with m52-ts -> 'There are no dead jobs to delete.'; New job without project row (FR99); formatDate request typed.
- 09-10: Question 1 of 3 (FR92); Check your answers page.
- 11 (18:05): progress pop-up (FR93) - sentences shown; lower half (live AI words area, FR94) BLANK, no 'isn't writing' note.
- 12-15 (18:07-18:08): Check these scenarios with 'What should change?' above Approve/Reject (FR95); owner typed feedback and Rejected; pop-up records the rejection.
- 16 (18:11): revised scenarios (2 scenarios, ISO timestamps).
- 17 (18:11): 'A coding job is running - wait for it or stop it' on the Models screen when loading a model.
- 18 (18:19): Package request date-fns 2.30.0 (npm) with Allow/Refuse (owner allowed: package.json + bun.lock appear in files).
- 19-20 (18:30): Files changed list (6 files) and src/formatDate.ts whole file, all lines green (FR97).
- 21 (18:30): job d87a1ed7-19ae-4312-9dcd-dac33f1c4e37 Approved, final_scenarios passed, 25m 57s, Branch: ken-code/d87a1ed7-19ae-4312-9dcd-dac33f1c4e37 (M52-AC4 branch check owed).
- 22 (18:30): Jobs m52-ts shows formatDate + slugify, both Approved.
- 23 (21:24): Projects create form with keyboard open, form + Create visible, no name warning (FR86/FR91).
- 24 (21:24): Jobs with 'All' picked: New job hidden, 'Pick a project to start a job' (FR99). NOTE: job list EMPTY under 'All' although m52-ts has at least 2 approved jobs - possible bug (or load race; cf. M51zzzd).
- 25 (21:25): throwaway capitalize job pop-up: 'The AI had no questions for you. The job was created.'; lower half BLANK again (second occurrence).
- 26 (21:26): Ken-GPT chat: 'A coding job is running - wait for it or stop it' reply; later 'Hello' with 'No model loaded' banner.
- NOT covered: close/reopen pair while a job runs; pop-up with live AI words while Running.
