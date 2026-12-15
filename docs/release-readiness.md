# Release Readiness

This runbook turns the architecture gates into release evidence for the
Pulse Fit web shell, FastAPI API, worker, and member mobile package.

## Command Matrix

Run commands from the listed application root.

| Area | Root | Setup | Build or start | Lint | Unit test |
|---|---|---|---|---|---|
| Frontend preview shell | `frontend` | `npm install` | `npm run build`; `npm run preview -- --port 4173` | `npx eslint . -f json -o eslint-report.json` | `npx jest --coverage --coverageReporters=json-summary --json --outputFile=jest.json` |
| Member mobile app | `frontend/member-mobile` | `npm install` | `npm run start` for Expo preview after device matrix approval | Project TypeScript or Expo check command once selected | Mobile unit command after test runner approval |
| Backend API | `backend` | `pip install -r requirements.txt` | `uvicorn api.main:app --host 0.0.0.0 --port 8000`; verify `GET /api/health` returns only `{"status":"ok"}` | `ruff check . --output-format=json --output-file=ruff-report.json` | `pytest --json-report --json-report-file=pytest.json --cov=. --cov-report=json:pytest-coverage.json` |
| Worker | `backend` | `pip install -r requirements.txt` | `python -m worker.main` with staging database and broker settings | Covered by backend Ruff command | Covered by backend Pytest command |

Do not promote a release unless every command is run in the approved
environment with immutable logs linked from the release ticket.

## Required Evidence

- Backend line coverage is at least 80 percent in `pytest-coverage.json`.
- Frontend, backend, worker, and mobile build or start evidence is attached.
- Lint and unit-test outputs are attached for each runnable app.
- The release includes an SBOM for every deployable artifact.
- Dependency, container, IaC, and artifact scanning has no unresolved High or
  Critical findings. Approved exceptions require owner, expiry, affected
  artifact, compensating control, and ticket link.
- `/api/health` evidence shows minimal status only, with no secrets,
  dependency names, job state, payments, member records, or operational data.
- Auth evidence shows staff tokens require MFA, member tokens require member
  binding, client-selected scopes are rejected, and branch or role access is
  resolved server-side.
- Shell evidence shows `/portal`, `/desk`, and `/member` entry points open only
  the authenticated role workspace and expose no role selector.
- Worker evidence shows jobs use stable provider idempotency keys, outbox relay
  uses stable event IDs, duplicate delivery records one effect, stale deliveries
  cannot regress projections, and broker outage does not block due jobs.

## Release Gates

1. Confirm tool, cloud, and region approvals are recorded for the target
   environment before provisioning or promotion.
2. Confirm dev, test, staging, and production identities and data are separate.
3. Confirm encrypted transport, storage, and backups, with cloud-managed keys
   and managed secret storage for provider credentials.
4. Confirm backup residency and placement match the approved production region
   and availability-zone plan.
5. Confirm schema changes are backward compatible with the previous mobile
   client release. Additive changes are preferred; destructive changes require a
   completed mobile retirement plan.
6. Confirm migrations are reversible or have an approved forward-only recovery
   plan with validation queries.
7. Confirm observability owners are assigned for API, worker job backlog,
   outbox backlog, broker health, payment reconciliation, and restore alerts.
8. Block release if any gate lacks evidence, if backend coverage is below
   80 percent, if SBOMs are missing, or if unresolved High/Critical findings
   remain.

## Smoke Verification

After deployment to staging and before production promotion:

1. Start the API and verify `GET /api/health`.
2. Start the frontend preview and load `/portal`, `/desk`, and `/member`.
3. Sign in with one staff and one member token issued by the staging identity
   provider. Verify route scope and sign-out cleanup.
4. Start the worker with relay enabled, enqueue one staging-safe job, and
   publish one staging-safe outbox event. Verify the job completes and the
   event is acknowledged exactly once by the test subscriber.
5. Record command output, timestamps in UTC, artifact versions, database
   migration version, broker topic or queue, and the approving owner.
