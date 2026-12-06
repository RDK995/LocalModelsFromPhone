# M63zi live isolation check

Result: PASS

The test server (own port, token and folders) was started, used and restarted. The owner's real server was only read with GET requests.

- PASS: test server starts empty (no jobs, features or projects) ({"jobs":[],"features":[],"projects":[]})
- PASS: real token is refused by the test server (status 401)
- PASS: test token differs from real token (compared)
- PASS: new TypeScript project created and ready on the test server (create status 201, ready true)
- PASS: feature asked for on the test project (status 201, id 740a3785-06a1-47d4-bb3f-3a164b876848)
- PASS: feature stopped on the test server (final state stopped)
- PASS: test server serves again after restart and still lists the feature (status 200, listed true)
- PASS: test feature id is not on the real server (id 740a3785-06a1-47d4-bb3f-3a164b876848)
- PASS: real data fingerprints byte-identical before and after (jobs, features, projects.json, projects root listing, worktrees listing)
- PASS: real server pid and start time unchanged (before {"pid":54255,"startedAt":"Thu  5 Nov 22:13:12 2026"} after {"pid":54255,"startedAt":"Thu  5 Nov 22:13:12 2026"})
- PASS: every request to port 7789 was a GET (3 requests)
