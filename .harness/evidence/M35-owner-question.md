# M35 owner question (FR62 (a)-(c) and the job-component placement)

Prepared 2026-10-08 by the M35 orchestrator. To be put to the owner verbatim; the owner's answer is to be recorded verbatim below it and in Decisions of `.harness/requirements.md` (M35-AC4).

---

The speed tests are finished. All seven models ran on your Mac without problems. Full write-up: `reports/Ken Code timing study.md`.

**The short version.** A typical small job (plan it, four small tasks, one redone, checks after each) takes about **13 to 14 minutes** on the fast models. On the three 27B models it takes **37 to 43 minutes**, and they also choked on the longest test prompt, so I'd rule them out. Every model gave a properly formatted answer 100 times out of 100. On the small-edit test, the fast models got 11 to 14 of 20 edits exactly right; the rest went in but weren't quite what was asked, which is what the tests and your sign-off are there to catch.

I need four answers from you.

**1. When you approve a job, when should it start?**

While a job is running, your chats wait until it's finished (you agreed that earlier). So this is really about when you're happy for chat to be busy.

- **Start straight away (my pick).** The job starts within seconds of you approving it. A typical one is done in about 15 minutes. A bad one is stopped after an hour at most. If you send a chat message during that time, it waits.
- **Wait until I say go.** Approved jobs line up and nothing happens until you tap "Run queue", say before bed. Chat is never held up by surprise. But nothing gets done until you remember to tap, and three jobs could keep the Mac busy for about 45 minutes once you do.

**2. Which model should do the jobs?**

- **qwen3.5 35B (my pick).** The fastest: about 13 minutes per job. It's the model chat already uses, so it's already installed and set up. Got 13 of 20 edits right. Uses about 23 GB of your 64 GB. One small catch: chat runs it with a bigger memory setting than jobs will, so swapping between a chat and a job reloads it, which takes about 7 seconds.
- **qwen3.6 35B (the new one we downloaded).** Practically the same: about 13.5 minutes, 13 of 20 edits right, about the same memory. Pick this if you'd rather jobs used the newer model.
- **qwen3-coder 30B (the coding specialist).** About 14 minutes, the smallest (about 21 GB), but the worst at the edits (11 of 20). If its short-term memory trick fails it slows to about 37 minutes, where the 35B models only slow to about 21.

I'd leave out Qwen3-Coder-Next: it was a bit better at edits (14 of 20) but takes 52 GB of your 64 GB, leaving very little room for anything else. The 27B models are too slow.

Each job also needs a fixed limit on how much text the model can hold at once. I suggest the planned size (about 25,000 words' worth). Typical job prompts are a third of that or less, and a bigger limit costs more memory for no gain.

**3. How much rope should a job get?**

My suggestions, with what they mean:

- **Up to 12 steps per task.** A task normally needs about 8 (read, edit, check, fix, finish). More than 12 means it's going round in circles.
- **Up to 8 minutes per task.** A normal task takes under 2 minutes on the recommended model.
- **Up to 5 tries per task** (the default already in the plan). After that the job stops and asks you.
- **Up to 1 hour per job.** A typical job is about 15 minutes, so this leaves plenty of room for retries. After an hour it stops and tells you why.

Tighter limits stop a stuck job sooner but give up on more jobs that would have got there. Looser limits mean a stuck job can tie up the Mac (and your chat) for longer. Just say "yes to all" if these are fine.

**4. Where should the job code live inside the server?**

The original plan for how the app is built was drawn up before jobs were added. Nothing in that plan covers projects, starter kits, or running a job's steps. A job isn't a chat reply, so it doesn't really fit inside the chat part.

- **Give jobs their own separate part of the server (my pick).** It looks after the project list, the starter kits, each job's separate copy of the code, running the approved commands, and a job's progress from start to sign-off. It borrows the existing model connection to talk to the model. Cleaner to build and test; chat code isn't touched.
- **Fold it into the chat part.** Less new structure, but chat code and job code get tangled, which makes later changes riskier.

Either way it's written down in the plan, and nothing about how the app looks or behaves changes.

---

Asked 2026-10-08 by the implement session (claude-opus-5-5) as four multiple-choice questions, condensed from the text above. Exact text put to the owner, with options:

1. "The speed tests on all seven models are finished. When you approve a job, when should it start? While a job runs, your chat messages wait until it's done."
   - "Start straight away (Recommended)": "Starts within seconds of approving. A typical job takes about 15 minutes, and a bad one is stopped after an hour at most. Chat waits during that time."
   - "Wait until I say go": "Approved jobs line up until you tap 'Run queue', for example before bed. Chat is never held up by surprise, but nothing happens until you tap. Three jobs would keep the Mac busy for about 45 minutes."
2. "Which model should do the jobs? Each one would also get a fixed memory limit of about 25,000 words, which is about three times what a typical job needs."
   - "qwen3.5 35B (Recommended)": "Fastest, at about 13 minutes per job. Chat already uses it, so it's installed. Got 13 of 20 edits right and uses 23 of your 64 GB. Switching between a chat and a job reloads it, which takes about 7 seconds."
   - "qwen3.6 35B (newer)": "Nearly the same: about 13.5 minutes per job, 13 of 20 edits right and about the same memory. Pick this if you'd rather jobs used the newer model."
   - "qwen3-coder 30B": "About 14 minutes per job and the smallest, at 21 GB. It was the worst at edits, with 11 of 20 right. If its speed shortcut fails, a job takes about 37 minutes."
3. "How much room should a job get? Suggested limits: up to 12 steps per task (a task normally needs about 8), 8 minutes per task (a normal one takes under 2), 5 tries per task before it stops and asks you, and 1 hour per job (a typical one takes about 15 minutes). Tighter limits give up sooner. Looser ones let a stuck job tie up the Mac and your chat for longer."
   - "Yes to all (Recommended)": "12 steps and 8 minutes per task, 5 tries per task, and 1 hour per job."
   - "Tighter": "A stuck job is stopped sooner, but more jobs that would have finished get given up on. Give your numbers in Other."
   - "Looser": "Fewer jobs get given up on, but a stuck job can hold the Mac and your chat for longer. Give your numbers in Other."
4. "Where should the job code live inside the server? The original plan was written before jobs existed, and a job isn't a chat reply. Your app looks and works the same either way."
   - "Its own separate part (Recommended)": "Jobs get their own section and reuse the existing connection to the model. It's cleaner to build and test, and the chat code isn't changed."
   - "Fold it into chat": "Less new structure, but the chat code and job code get tangled together, which makes later changes riskier."

Owner's answer (verbatim, 2026-10-08):

1. "Start straight away (Recommended)"
2. "qwen3.6 35B (newer)"
3. "Yes to all (Recommended)"
4. "Its own separate part (Recommended)"

Recorded meaning: (a) queue mode = start at once; (b) job model = `qwen3.6:35b-a3b` (the tag pulled in M35, digest 8a43277aac50) at fixed `num_ctx` 32768 (the "about 25,000 words" limit put to the owner); (c) 12 turns per task, 8 min wall clock per task, attempt cap 5 per task, 60 min per job; job/project work placed in its own new server component (Material architecture deviation, owner-agreed; to be written under Deviations in `.harness/architecture.md` by M36).
