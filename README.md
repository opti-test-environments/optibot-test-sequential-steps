# optibot-test-sequential-steps

OptiBot test repository — Node.js project with sequential steps in a single job.

## Workflow

Workflow (`ci.yml`) with one job:
- **ci**: checkout, setup-node, npm ci, lint, typecheck, test, build (all sequential steps)

## Intentional Inefficiencies

| # | Inefficiency | Details |
|---|-------------|---------|
| 1 | No dependency cache | `npm ci` runs without cache |
| 2 | No concurrency cancellation | Overlapping runs waste resources |
| 3 | Broad triggers | push/PR to main, no path filters |

Note: lint, typecheck, test, build are sequential steps within ONE job.
The parallelize_ci strategy detects `needs:` chains between JOBS, not steps within a job.
So parallelize_ci will NOT be detected here.

## Expected OptiBot Behavior

| Strategy | Detection | Static Analysis | Experiment | Expected Result |
|----------|-----------|----------------|------------|----------------|
| Add dependency cache | Detected | Needs experiment | 3 CI runs | Pass if >=10% improvement |
| Concurrency cancellation | Detected | Sufficient (skip) | Skipped | Auto-pass |
| Trigger narrowing | Detected | Needs experiment | 1 CI run | Pass if CI succeeds |
| Parallelize CI | NOT detected | — | — | Steps in one job, not separate jobs |

## Expected Final State

- 3 discoveries
- 1 optimization PR (cache or concurrency)

