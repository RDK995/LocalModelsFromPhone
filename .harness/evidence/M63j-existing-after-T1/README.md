Existing feature tests run after M63j T1 (commit 0cce8597), by the navigator, foreground groups of <=4 files.
Group 1 (featureJobs, featureJobsApprove, featureJobsFullRun, featureChecksRun): 6 pass / 7 fail (output not saved; failures: featureJobsFullRun M57-AC3; featureJobsApprove M57-AC2, M57-AC4, M57-AC5 first half; featureChecksRun M59-AC1, M59-AC2, 'with featureChecks off an approval records no check runs').
g2: featureRetrySkip, featureRestart, featureRewrite, featureJobHandoffPrompts - 8/9 fail.
g3: featureStop, featurePause, featureReplan, featureReplanChecks - 5/19 fail.
g4: jobs/featureHandoff, jobs/featureRetry, jobs/featureChecks, http/featureJobCheckSteps - 15/1 (M59-AC3).
g5: featureHold, featureJobOwnChecks, featurePlan, featurePlanApproval - 23/0.
g6: featurePlanChecks, featureQuestions, featureRecord, features - 24/1 (featureRecord M59-AC4).
g7: featureSlot, featureSlotAnswers, featuresWiring - 13/0.
Root cause in every first failure of a file: the test's scripted scenario proposal omits or alters the job's own feature check, now refused by FR113 ("leaves out"/"changes the feature check ..."); later 201/409 failures in the same file cascade from the project still being held by the stuck feature.
