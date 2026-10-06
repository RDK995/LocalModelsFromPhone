# As Built — M5a

Baseline: 296b9e5b87b04a92fcac5ad92df442366f636454
Change source: git diff 296b9e5..9150b5d (M5a commits 6322847, 3fe0ae2, 9150b5d)

## Diagram

```mermaid
flowchart TD
  C9["C9 — Mac ops tooling"]
  C4["C4 — Server HTTP layer (context)"]
  C8["C8 — App bundle host (context)"]
  
  C9 -->|"health checks: GET /v1/models, /v1/state"| C4
  C9 -->|"health checks: GET /status, manifest, bundle fetch"| C8
```

## Components Observed

| Id | Name | Files | Claimed? |
| --- | --- | --- | --- |
| C9 | Mac ops tooling | ops/scripts/restart-proof.sh, ops/scripts/boot-readiness-check.sh, ops/scripts/verify-ops-install.sh | Yes |
| C4 | Server HTTP layer (context) | — | No |
| C8 | App bundle host (context) | — | No |

## Edges Observed

| From | To | What crosses | Evidence |
| --- | --- | --- | --- |
| C9 | C4 | HTTP GET /v1/models (health check, expects 401 unauthenticated) | ops/scripts/restart-proof.sh:71-74, boot-readiness-check.sh:140-141 |
| C9 | C4 | HTTP GET /v1/state with Bearer token (health check, expects 200) | ops/scripts/restart-proof.sh:69-74, boot-readiness-check.sh:143-144 |
| C9 | C8 | HTTP GET /status (health check, expects "packager-status:running") | ops/scripts/restart-proof.sh:79, boot-readiness-check.sh:150-151 |
| C9 | C8 | iOS manifest fetch and launchAsset URL validation | ops/scripts/restart-proof.sh:81-86, boot-readiness-check.sh:154-160 |
| C9 | C8 | Bundle URL fetch (health check, expects 200 with >10KB body) | ops/scripts/restart-proof.sh:164, boot-readiness-check.sh:164-168 |

## Unmapped Files

None.

## Claim vs Observation

**Claimed:** C8, C9

**Observed:** C9 files changed; C4 and C8 are interacted with but not modified.

**Mismatch:** C8 is claimed but the diff contains no C8 files (location `mobile/` per architecture). All changed files belong to C9. The milestone proves C8 runs as always-on under a LaunchAgent installed by C9, but makes no changes to C8's own codebase. C4 is interacted with (health checking) but not claimed; this is expected as C4's LaunchAgent setup was a prior milestone's responsibility and M5a only verifies it remains functional.

The claim lists "C8, C9" but the architecture document clarifies that M5a's concern is "always-on LaunchAgents for server and bundle host"; the LaunchAgent plists (`ops/scripts/com.harness.server.plist`, `ops/scripts/com.harness.bundle-host.plist`) pre-existed this milestone (not modified in the diff). M5a's contribution is three verification scripts (C9's responsibility) that prove the LaunchAgents work. No C8 source code changes were required or made; C8 is "run via C9's LaunchAgent" unchanged.
