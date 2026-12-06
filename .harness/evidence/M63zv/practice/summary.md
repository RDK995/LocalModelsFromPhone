# Driver practice run (M63zs-T5)

Run at 2026-11-07T13:27:42.363Z. Fake steps only (fake claude, runner and test-server control); alerts went to each scenario's alerts.txt, nothing was sent to a phone; the real server and the test server were not contacted.
Evidence for M63zs-AC1 (background start, shell gone), AC2 (stop and the ordered steps), AC3 (keep-awake), AC5 (a fresh process per judgement step).

Overall: PASS, all five scenarios matched

## full: PASS

pass, fail, diagnose, plan the fix, build (REVIEW), review (DONE), restart with move-aside, then three passes in a row

- Starting shell pid 36867: exited at once, driver pid 36870 still alive at that moment (kill -0): yes (shell alive after exit: false, driver alive: true).
- Keep-awake process seen in ps while the driver ran: yes, `36872 caffeinate -i -s -w 36870`.
- Order of steps (round log): run:pass > run:fail > diagnose > plan-fix > build > review > restart > run:pass > run:pass > run:pass > end.
- Judgement steps: 4; distinct judgement-step pids in commands.log: 4 (equal, one fresh process each).
- Alert lines (1):
  - 2026-11-07T13:27:31.862Z	Good news: all three tests passed in a row, one after another. The loop is done. Can I have your OK to restart the real server so you can do the final run on your phone?
- Problem/fix update lines, not stop alerts (2):
  - 2026-11-07T13:27:28.194Z	Practice: the test stopped at a step that did not finish. The likely cause is a planted practice failure.
  - 2026-11-07T13:27:28.767Z	Practice: a small change will be made so that step finishes. It should make the test pass when it runs again.
- Round-log phone update notes on the failed run (2):
  - - Phone update (problem): sent: Practice: the test stopped at a step that did not finish. The likely cause is a planted practice failure.
  - - Phone update (fix): sent: Practice: a small change will be made so that step finishes. It should make the test pass when it runs again.
- Order of lines in alerts.txt: problem > fix > alert.
- outcome.json kind: end-condition (expected end-condition).
- A command line in commands.log or driver.log contains 7789: no.

## update-not-sent: PASS

same as full, but the problem and fix updates fail to send (practice-only driver option); the loop carries on and ends the same way

- Starting shell pid 36916: exited at once, driver pid 36919 still alive at that moment (kill -0): yes (shell alive after exit: false, driver alive: true).
- Keep-awake process seen in ps while the driver ran: yes, `36921 caffeinate -i -s -w 36919`.
- Order of steps (round log): run:pass > run:fail > diagnose > plan-fix > build > review > restart > run:pass > run:pass > run:pass > end.
- Judgement steps: 4; distinct judgement-step pids in commands.log: 4 (equal, one fresh process each).
- Alert lines (1):
  - 2026-11-07T13:27:37.592Z	Good news: all three tests passed in a row, one after another. The loop is done. Can I have your OK to restart the real server so you can do the final run on your phone?
- Problem/fix update lines, not stop alerts (0):
- Round-log phone update notes on the failed run (2):
  - - Phone update (problem): not sent: the practice sender was told to fail
  - - Phone update (fix): not sent: the practice sender was told to fail
- Order of lines in alerts.txt: alert.
- outcome.json kind: end-condition (expected end-condition).
- A command line in commands.log or driver.log contains 7789: no.

## no-fix: PASS

first run fails; the diagnosis proposes no fix, so the driver stops

- Starting shell pid 36967: exited at once, driver pid 36970 still alive at that moment (kill -0): yes (shell alive after exit: false, driver alive: true).
- Keep-awake process seen in ps while the driver ran: yes, `36972 caffeinate -i -s -w 36970`.
- Order of steps (round log): run:fail > diagnose > end.
- Judgement steps: 1; distinct judgement-step pids in commands.log: 1 (equal, one fresh process each).
- Alert lines (1):
  - 2026-11-07T13:27:39.023Z	A test failed on the "practice-a" test, but I could not find a fix that I can safely make myself. I stopped. Can you tell me how you want to handle it?
- Problem/fix update lines, not stop alerts (1):
  - 2026-11-07T13:27:39.022Z	Practice: the test stopped at a step that did not finish. The likely cause is a planted practice failure.
- Round-log phone update notes on the failed run (1):
  - - Phone update (problem): sent: Practice: the test stopped at a step that did not finish. The likely cause is a planted practice failure.
- Order of lines in alerts.txt: problem > alert.
- outcome.json kind: no-fix (expected no-fix).
- A command line in commands.log or driver.log contains 7789: no.

## failed-twice: PASS

first run fails; the diagnose session crashes twice, so the driver stops

- Starting shell pid 36985: exited at once, driver pid 36988 still alive at that moment (kill -0): yes (shell alive after exit: false, driver alive: true).
- Keep-awake process seen in ps while the driver ran: yes, `36990 caffeinate -i -s -w 36988`.
- Order of steps (round log): run:fail > diagnose > diagnose > end.
- Judgement steps: 2; distinct judgement-step pids in commands.log: 2 (equal, one fresh process each).
- Alert lines (1):
  - 2026-11-07T13:27:41.088Z	One step failed to finish twice in a row (working out what went wrong). I stopped rather than try a third time. Last note: diagnose session exited with status 1. Do you want me to try again?
- Problem/fix update lines, not stop alerts (0):
- Round-log phone update notes on the failed run (0):
- Order of lines in alerts.txt: alert.
- outcome.json kind: failed-twice (expected failed-twice).
- A command line in commands.log or driver.log contains 7789: no.

## stop-command: PASS

first run fails; while the diagnose session runs long, the driver's stop command is called

- Starting shell pid 37005: exited at once, driver pid 37008 still alive at that moment (kill -0): yes (shell alive after exit: false, driver alive: true).
- Keep-awake process seen in ps while the driver ran: yes, `37010 caffeinate -i -s -w 37008`.
- Order of steps (round log): run:fail > diagnose > end.
- Judgement steps: 1; distinct judgement-step pids in commands.log: 1 (equal, one fresh process each).
- Alert lines (1):
  - 2026-11-07T13:27:42.137Z	I stopped the loop as you asked. All the work so far is kept. Tell me when you want it to carry on.
- Problem/fix update lines, not stop alerts (0):
- Round-log phone update notes on the failed run (0):
- Order of lines in alerts.txt: alert.
- outcome.json kind: stop-requested (expected stop-requested).
- A command line in commands.log or driver.log contains 7789: no.
- The driver's stop command printed: driver stopped
