# Architecture Requirements Document (ARD)

## Document Metadata

- **Product/Application:** Gym Management Platform
- **Document ID:** ARD-GYM
- **Version:** 1.1
- **Status:** Draft
- **Architecture Owner:** TBD (ARC-OQ-001)
- **Contributors:** TBD (ARC-OQ-001)
- **Last Updated:** TBD (ARC-OQ-001)
- **Reference PRD:** `PRD.md`

---

## 1. Architecture Summary

Deliver a React Native Member Mobile App, a React web Front-Desk/Trainer App, and a React web Management Portal. All three use a modular FastAPI backend and shared PostgreSQL transactional data, so booking and check-in enforce the same eligibility rules and branch reports use the same records as operational workflows. Launch reporting includes booked-class attendance, and the Management Portal exposes a separate read-only diagnostics surface for authorized Developers. A separately deployed worker processes durable PostgreSQL jobs for provider reconciliation, notifications, expiry reminders, and reporting projections. Committed domain events are recorded in a transactional outbox and published to a message broker by a separate relay loop in that worker. The broker does not replace the PostgreSQL job queue.

The first rollout runs on managed services across availability zones in one approved public-cloud region. Managed identity, provider-hosted payments, and managed messaging sit outside the platform trust boundary. Legacy history moves into separate encrypted, read-only object storage; the live platform does not depend on the replaced tools. Trainer commissions, lead management, broader business automation, personal training attendance for feedback eligibility, and private member feedback remain later-phase work and do not block the first rollout.

## 2. Architecture Drivers

- PRD-FR-001, PRD-FR-004, PRD-FR-005, PRD-FR-006 — Share branch eligibility rules, protect capacity under concurrent booking, scope trainer rosters, and distinguish live QR verification from manual outage records.
- PRD-FR-002, PRD-FR-003, PRD-NFR-003 — Require fresh recurring authorization, change paid terms only on confirmed renewal, and reconcile provider-confirmed payments and refunds without duplicate entry.
- PRD-FR-007, PRD-FR-016 — Deliver failed-renewal guidance and consent-aware expiry reminders. Head office owns one reminder schedule; future reminder times reflect schedule and membership changes.
- PRD-FR-008, PRD-NFR-001 — Enforce role, branch, and record scope on the server for all protected data.
- PRD-FR-009, PRD-FR-017, PRD-NFR-002, KPI-001 — Provide timely, scoped dashboards, including class attendance metrics and corrections; preserve the evidence Operations needs to measure weekly reconciliation effort per branch.
- PRD-FR-010 — Migrate active records and preserve historical records separately without carrying forward recurring authorizations.
- PRD-FR-011, PRD-FR-012, PRD-FR-013, PRD-FR-014, PRD-FR-015, PRD-FR-018 — Keep later-phase features extensible without assuming commission rules, remaining lead transitions, automation actions, or personal training attendance and feedback policies. Reuse launch class attendance for later class feedback.
- CON-001 through CON-004 — Support one launch country and currency, retire legacy dependencies, require fresh auto-renewal authorization, and gate expansion on readiness and pilot evidence rather than an assumed date or budget.
- Transactional outbox change request — Publish committed domain events reliably without coupling database commits or internal job execution to broker availability. Broker-specific controls are architecture safeguards under this change request, not separate PRD acceptance gates.
- PRD-FR-017 — Record explicit attendance against the exact non-cancelled booking and enforce roster scope and post-completion correction permissions.
- PRD-FR-019 — Expose sanitized live diagnostics through a read-only interface with grants and revocations controlled outside the Management Portal.

## 3. Architecture Principles

1. Keep operational writes authoritative in their owning domain. Treat dashboard projections as rebuildable views, not sources for access or payment decisions.
2. Commit required follow-up work with the originating business change where applicable. Make consumers safe to retry and use stable identifiers across external side effects.
3. Reuse established repository and platform patterns where appropriate.
4. Keep presentation, orchestration, domain, integration, and persistence concerns separated.

## 4. System Context

### 4.1 Actors

- **Member** — Uses the mobile app for membership, manual or authorized automatic renewal, class booking, and QR presentation; submits and views their own private feedback in the later phase.
- **Front-desk staff** — Scan QR codes on approved devices, assist members within assigned branches, reconcile manual entries recorded under outage policy, and mark booked-class attendance within assigned branches. Later, manage leads and follow-ups within assigned branches.
- **Trainer** — Views their own schedule and assigned class rosters and marks booked-class attendance for assigned classes; the trainer role does not grant feedback access.
- **Branch manager** — Manages allowed records and reviews reports, including class attendance, in assigned branches. Marks attendance and corrects existing marks after class completion in those branches. Later, reviews private feedback, manages leads and follow-ups, and reviews lead conversion in those branches.
- **Head office** — Manages all branches, configures the shared expiry-reminder schedule, and reviews consolidated reports, including class attendance. Marks attendance and corrects existing marks after class completion across branches. Later, reviews private feedback, manages leads and follow-ups, and reviews lead conversion across branches.
- **Finance and migration reviewers** — Use the provider dashboard for authorized refunds, validate reconciliation and cutover evidence, or access archived records when specifically approved.
- **Developer** — Uses the Management Portal for read-only live service health, aggregate error rates, job and event backlog counts, and sanitized error lookup by correlation ID. The role grants no member or payment record access or corrective actions.
- **Designated identity administrators** — Grant or revoke live Developer access through a restricted identity administration path outside the Management Portal.

### 4.2 External Systems

| ID | System | Purpose | Interface | Owner |
|---|---|---|---|---|
| EXT-001 | Managed identity and staff identity provider | Staff SSO and MFA; separate member sign-in flow; live Developer entitlement administration outside the portal | Federated sign-in, verifiable identity assertions, and restricted administration and authoritative verification of live Developer grants; provider and protocol profile TBD (ARC-OQ-003) | Operator IAM and selected identity provider |
| EXT-002 | Payment provider | Hosted checkout and recurring authorization, payment confirmation, and staff-initiated refunds | Hosted flows, signed webhooks, reconciliation API, provider dashboard | Finance owns provider relationship and operator access; provider operates service |
| EXT-003 | Managed messaging providers | Delivery on each approved channel | Provider APIs through channel adapters; outcome callbacks or status queries where supported | Operations owns channel policy; providers operate delivery |
| EXT-004 | Legacy gym tools | Supply approved cutover exports and history | File-based handoff only; no live integration | Operator migration team and legacy system owners |

## 5. Technology Stack

| Layer | Technology | Version/Constraint | Rationale |
|---|---|---|---|
| Frontend | React web; React Native for member mobile | Use repository-supported React stack; exact versions and approved device/browser matrix TBD (ARC-OQ-002, ARC-OQ-007) | Standard React web stack for both staff surfaces; native member app delivery |
| Backend | FastAPI | Use repository-supported FastAPI stack; runtime versions TBD (ARC-OQ-002) | Standard API stack; modular application with a separately runnable worker |
| Data | Managed PostgreSQL; managed object storage for separate archive | PostgreSQL major version and storage configuration TBD (ARC-OQ-002, ARC-OQ-004) | Transactions for operational consistency and durable jobs; separate historical access |
| Hosting | Operator-approved managed public cloud | One approved production region across availability zones; provider and region TBD (ARC-OQ-004) | Zone failover without a backup restore; regional recovery from backups |
| Event transport | Message broker | Product and configuration TBD (ARC-OQ-012); durable acceptance confirmation and at-least-once delivery required | Distribute committed domain events without putting broker calls on the operational write path |

## 6. Logical Architecture

### 6.1 Components

#### COMP-001 — Member Mobile App
- **Responsibility:** Member sign-in, membership and renewal self-service, booking, QR presentation, and later private feedback.
- **Inputs:** Member actions and API responses.
- **Outputs:** Authenticated requests, hosted-payment handoff, and member-facing results.
- **Dependencies:** COMP-004, EXT-001, EXT-002.
- **Repository Area:** TBD (ARC-OQ-002).

#### COMP-002 — Front-Desk/Trainer Web App
- **Responsibility:** Branch operations, live QR scanning, manual-entry reconciliation, trainer schedules, assigned rosters, and authorized booked-class attendance marking. Later, support front-desk lead and follow-up management within assigned branches.
- **Inputs:** Staff identity, branch context, scans, roster data, outage-log entries, attendance marks, and later scoped lead and follow-up inputs.
- **Outputs:** Scoped requests and distinct verified, denied, unavailable, or manually reconciled results; saved attendance outcomes and later scoped lead records.
- **Dependencies:** COMP-004, EXT-001, approved scanning devices.
- **Repository Area:** TBD (ARC-OQ-002).

#### COMP-003 — Management Portal
- **Responsibility:** Scoped branch administration, reconciliation views, reporting, schedule configuration, booked-class attendance marking and correction, and read-only Developer diagnostics. Later, support scoped lead and follow-up management and conversion reporting.
- **Inputs:** Staff identity, filters, authorized configuration changes, attendance marks and corrections, diagnostic correlation IDs, and later scoped lead and follow-up inputs.
- **Outputs:** Scoped commands, dashboards, freshness timestamps, reconciliation views, and sanitized diagnostic results; no refund initiation or live Developer grant or revocation operations.
- **Dependencies:** COMP-004, EXT-001.
- **Repository Area:** TBD (ARC-OQ-002).

#### COMP-004 — Modular FastAPI Application
- **Responsibility:** Own application authorization and domain workflows for memberships, payments, bookings, scheduling, booked-class attendance, check-ins, notifications, reporting reads, and administration. Expose separately authorized, read-only Developer diagnostics. Later, own lead and follow-up workflows and scoped conversion reporting.
- **Inputs:** Authenticated app requests, scheduler/worker domain calls, and verified provider events.
- **Outputs:** Validated responses, transactional updates, durable work records, and audit events. For changes that emit a domain event, write the outbox record in the same transaction as the domain update.
- **Dependencies:** COMP-006, EXT-001, EXT-002; shares domain code with COMP-005. No synchronous dependency on COMP-008 for operational writes. Diagnostics read only from COMP-009 and verify the live entitlement through EXT-001.
- **Repository Area:** TBD (ARC-OQ-002).

#### COMP-005 — Background Worker
- **Responsibility:** Claim and retry durable work, reconcile payment events, evaluate reminder schedules, deliver notifications, and update reporting projections. Run the outbox relay in a separate processing loop with bounded resource use so broker failures do not stall internal jobs. Worker-originated domain changes use the same transactional outbox rule as API-originated changes.
- **Inputs:** Job records, domain state, provider confirmations and delivery outcomes, committed outbox records, and broker events for subscribed consumers.
- **Outputs:** Idempotent transitions, provider requests, updated projections, delivery state, and operational telemetry. Publish domain events and mark outbox records published only after durable broker confirmation.
- **Dependencies:** COMP-006, shared domain code from COMP-004, EXT-002, EXT-003; COMP-008 for event publishing and consumption only.
- **Repository Area:** TBD (ARC-OQ-002).

#### COMP-006 — Managed PostgreSQL
- **Responsibility:** Persist domain-owned operational records, durable jobs, ingestion identities, and reporting projections with logical separation. Persist the transactional outbox and consumer deduplication records separately from the internal job queue.
- **Inputs:** Transactions, migrations, and scoped queries.
- **Outputs:** Committed records, job and outbox claims, and projection query results.
- **Dependencies:** Approved managed cloud database and recovery controls.
- **Repository Area:** TBD for schema and infrastructure definitions (ARC-OQ-002).

#### COMP-007 — Cutover Import and Historical Archive
- **Responsibility:** Stage and validate active records for import; publish separate read-only historical records for approved reviewers.
- **Inputs:** Approved legacy exports, mapping rules, and access policies.
- **Outputs:** Import results, discrepancy evidence, archive manifests, and audited historical reads.
- **Dependencies:** EXT-004, COMP-006, approved managed object storage and operator reviewer authorization.
- **Repository Area:** TBD (ARC-OQ-002).

#### COMP-008 — Domain Event Message Broker
- **Responsibility:** Durably accept published domain events and deliver them to authorized subscribers with acknowledgement and redelivery support. Do not schedule or execute internal PostgreSQL jobs.
- **Inputs:** Versioned domain event envelopes from the COMP-005 relay.
- **Outputs:** Publisher confirmations and independently acknowledged deliveries to subscribers.
- **Dependencies:** Approved cloud, environment isolation, and workload access controls. Broker selection and topology: ARC-OQ-012.
- **Repository Area:** TBD for broker infrastructure and configuration (ARC-OQ-012).

#### COMP-009 — Sanitized Diagnostics Read Model
- **Responsibility:** Expose only health signals, aggregate error rates, job and event backlog counts, and allowlisted error summaries indexed by correlation ID. Isolate the query surface from raw telemetry, operational data, and operator controls.
- **Inputs:** Approved telemetry aggregates and error summaries constructed from allowlisted, sanitized fields before indexing.
- **Outputs:** Read-only aggregate results and sanitized correlation lookup results for COMP-004.
- **Dependencies:** Approved telemetry platform (ARC-OQ-011); summary fields and search retention TBD (ARC-OQ-015).
- **Repository Area:** TBD (ARC-OQ-002).

### 6.2 Data Flow

1. Apps sign users in with EXT-001 and send authenticated requests to COMP-004. The backend resolves app permissions from platform roles, branch assignments, and record relationships; it does not trust a client-supplied branch as proof of access.
2. Bookings and live QR check-ins share the membership eligibility domain. Booking checks eligibility and consumes capacity in one transactional operation; cancellation releases space. QR verification creates a verified visit only after live validation. An outage uses a branch-policy manual log, reconciled afterward as a separate entry type. Existing reservation treatment remains open (ARC-OQ-007).
3. The member authorizes payment or completes checkout at EXT-002. Returning to the app is not proof of payment. Verified provider evidence enters through a signed webhook or scheduled reconciliation, then is matched to the platform record. Confirmed renewal advances the paid term once. A failed automatic renewal leaves the paid term intact and triggers guidance; after expiry, new bookings and live check-ins are blocked until renewal succeeds. Refunds originate in the provider dashboard and sync against the original payment.
4. The worker claims committed jobs and updates branch-aware reporting projections. It advances the relevant freshness marker with successful projection work, not a page refresh. The portal obtains scoped reports through the API rather than querying PostgreSQL directly. Attendance projections classify each non-cancelled booking once as attended, no-show, or unmarked. Counts are available by class, branch, and consolidated scope. The rate uses attended non-cancelled bookings divided by all non-cancelled bookings for completed classes, including unmarked bookings. Consolidated rates use summed counts, not averaged percentages. A correction replaces the prior classification without increasing booked counts and is subject to the same freshness target as other launch metrics.
5. Head office changes one expiry-reminder schedule for all branches. The worker evaluates current expiry, schedule, automatic-renewal status, and channel consent before dispatch. Changes apply to future reminder times; removed, superseded, or already-past times are not sent retroactively. The worker records provider acceptance separately from delivery where outcome data exists.
6. The cutover process loads only approved active records into PostgreSQL and writes history to separate object storage. Later-phase feedback uses an attended booking for the exact class from the launch workflow, staff-recorded attendance for the exact personal training session, or an eligible recorded check-in for a facility visit. Duplicate submissions are prevented for the member and qualifying session or visit, and access is limited to the submitter, head office, and managers of the relevant branch.
7. When a domain mutation in COMP-004 or COMP-005 emits an event, it writes the event and any independently required internal job alongside the mutation in one PostgreSQL transaction. If the transaction rolls back, neither the change nor the outbox event becomes visible to the relay. The API can acknowledge a committed command without waiting for the broker. The relay claims committed outbox records, publishes them to COMP-008, and records publication only after durable confirmation. A subscriber commits its deduplication record and local effect, or a durable internal job when work must be deferred, before acknowledging delivery. Do not enqueue the same logical job both from the source transaction and from a broker subscription.
8. An authorized roster user submits an explicit attended or no-show mark. In the write transaction, COMP-004 verifies the exact class occurrence, the non-cancelled booking, the actor's scope, and whether the request is a first mark or a correction. Only an assigned branch manager or head office can correct an existing mark after class completion. Class completion and facility check-in do not create marks. The write records the change for audit and schedules the reporting update. Completion and first-mark rules are open (ARC-OQ-013).
9. In the later phase, authorized staff record leads, update status, log completed contact attempts, and maintain the current next follow-up due date separately from activity history. A manual conversion command validates the linked confirmed membership purchase before saving both status and link atomically; purchase confirmation alone does not convert a lead. Reopening a Lost lead updates the same lead to Contacted without changing its creation date or history. The portal reports each lead once by current status in its creation-date cohort, with the conversion rate calculated from summed converted and total lead counts in scope, not averaged branch rates.
10. COMP-003 requests live diagnostics from COMP-004. The backend verifies the current Developer grant on every request and reads only the approved aggregates or exact correlation-ID match from COMP-009. An unmatched ID returns no results; there is no fallback to raw telemetry or operational records. Grant and revocation happen outside the portal at EXT-001.

### 6.3 Transactional Outbox Sequence

```mermaid
sequenceDiagram
    participant App as Product app
    participant API as FastAPI domain module
    participant DB as PostgreSQL
    participant Relay as Worker outbox loop
    participant Broker as Domain event broker
    participant Consumer as Subscribed consumer
    participant Jobs as Worker internal job loop

    App->>API: Submit authorized command
    API->>DB: Begin transaction; write domain change and outbox event
    Note over API,DB: Include any independent internal job in the same transaction
    alt Transaction rolls back
        DB-->>API: No committed change, event, or job
        API-->>App: Command not committed
    else Transaction commits
        DB-->>API: Commit confirmed
        API-->>App: Command succeeded
        par Outbox publishing
            Relay->>DB: Claim committed event with an expiring lease
            Relay->>Broker: Publish using the stored event ID
            alt Durable publish confirmed
                Broker-->>Relay: Publish confirmation
                Relay->>DB: Mark published if claim is still current
            else Publish fails or confirmation is missing
                Relay->>DB: Leave unpublished and schedule retry or flag for review
                Note over Relay,DB: A crashed relay leaves an expired claim for recovery
            end
        and Internal jobs
            Jobs->>DB: Claim due internal jobs independently of broker
        end
        opt Broker durably accepted the event, even if confirmation was lost
            Broker->>Consumer: Deliver event (possibly more than once)
            Consumer->>DB: Atomically deduplicate and commit local effect or job
            alt Commit succeeded or event already applied
                DB-->>Consumer: Durable outcome
                Consumer->>Broker: Acknowledge delivery
            else Local transaction failed
                DB-->>Consumer: No committed effect or deduplication record
                Note over Consumer,Broker: Do not acknowledge; retry or retain for review
            end
        end
    end
```

## 7. Architecture Decisions

### ARD-DEC-001 — React Clients and Modular FastAPI Backend
- **Status:** Accepted
- **Related Requirements:** PRD-FR-001, PRD-FR-004, PRD-FR-005, PRD-FR-006, PRD-FR-008

**Decision:** Use React Native for members, React web for staff and management, and one modular FastAPI application with a separately runnable worker.

**Rationale:** Share authorization and eligibility without duplicating domain logic or requiring distributed transactions for core workflows.

**Consequences:** Validate browser camera support on approved front-desk devices; keep module boundaries explicit even though the backend deploys as one application.

**Alternatives Considered:** Native staff app adds another mobile distribution surface; independent domain services add cross-service coordination; in-process jobs couple job continuity to API processes.

### ARD-DEC-002 — PostgreSQL Transactional Store and Durable Jobs
- **Status:** Accepted
- **Related Requirements:** PRD-FR-002, PRD-FR-003, PRD-FR-004, PRD-FR-007, PRD-FR-016

**Decision:** Use shared PostgreSQL with logical domain boundaries. Record durable work in the originating transaction where applicable. Claim jobs atomically, recover abandoned claims, and use stable business keys to make retries safe. Keep scheduled reminders, reconciliation, and other internal jobs in PostgreSQL; use the separate outbox and broker path in ARD-DEC-010 for committed domain events.

**Rationale:** Preserve consistency between operational changes and internal follow-up work without making job execution depend on the broker.

**Consequences:** Worker activity shares database capacity with API traffic. External calls are not covered by the local transaction: use provider idempotency when available and resolve unknown outcomes before retrying side effects that could charge or notify twice.

**Alternatives Considered:** Moving internal jobs to the broker or a managed workflow service adds infrastructure and reconciliation boundaries; document persistence does not improve the core relational workflows.

### ARD-DEC-003 — Managed Identity, Platform Authorization
- **Status:** Accepted
- **Related Requirements:** PRD-FR-008, PRD-FR-015, PRD-FR-016, PRD-FR-019, PRD-NFR-001

**Decision:** Use managed identity, staff SSO and MFA, and a distinct member sign-in flow. Enforce platform permissions on the server. Source the live Developer entitlement from restricted identity administration outside the portal and verify its current state on each diagnostics request; an unexpired session is not proof that the grant still exists.

**Rationale:** Delegate authentication without delegating branch or record authorization to the identity provider or clients.

**Consequences:** Provisioning, role removal, and identity linking need explicit controls and tests (ARC-OQ-003). Diagnostics must fail closed when the current grant cannot be verified. No portal role or portal workload may administer live Developer grants.

**Alternatives Considered:** A common sign-in flow does not preserve the selected staff/member separation; application-owned credentials increase platform security responsibilities.

### ARD-DEC-004 — Hosted Payments and Provider Confirmation
- **Status:** Accepted
- **Related Requirements:** PRD-FR-002, PRD-FR-003, PRD-FR-010, PRD-NFR-003

**Decision:** Use provider-hosted checkout and fresh recurring authorization, signed webhooks backed by scheduled reconciliation, and provider-dashboard refunds.

**Rationale:** Keep raw card data outside the platform while obtaining evidence for membership and reconciliation updates.

**Consequences:** Payment state is asynchronous; duplicate, delayed, and out-of-order evidence must not double-count a transaction or regress a confirmed state. Finance must verify provider capabilities and controls before integration.

**Alternatives Considered:** Polling alone delays confirmation; embedded payment fields add client integration surface without being needed for launch.

### ARD-DEC-005 — Dedicated Reporting Projections
- **Status:** Accepted
- **Related Requirements:** PRD-FR-009, PRD-FR-017, PRD-NFR-002

**Decision:** Update dedicated PostgreSQL reporting tables through the worker and publish last successful update times. Maintain replayable class attendance counts keyed by class occurrence and branch, and derive rates from summed eligible booking counts for completed classes. Project saved corrections as replacements of prior state, not as additional bookings or marks.

**Rationale:** Keep dashboard queries off operational tables without adding a separate analytics platform.

**Consequences:** Reports are eventually consistent. Monitor lag and shared database contention, and make projections replayable without double-counting. Apply the reporting freshness target to attendance marks and corrections; the zero-denominator display is open (ARC-OQ-013).

**Alternatives Considered:** Direct operational views increase contention risk; a separate analytics store introduces an additional synchronization and operating burden.

### ARD-DEC-006 — Consent-Aware Channel Adapters and Expiry Scheduling
- **Status:** Accepted
- **Related Requirements:** PRD-FR-007, PRD-FR-016, PRD-NFR-003

**Decision:** Use provider-neutral adapters backed by managed providers for approved channels. Keep one head-office schedule for all branches. Re-evaluate eligibility and consent before dispatch; deduplicate each logical reminder for its membership term, due offset, and intended channel. Keep failed-renewal guidance separate.

**Rationale:** Preserve shared policy without tying business logic to provider-specific contracts or keeping stale per-member schedules authoritative.

**Consequences:** A schedule or term change invalidates obsolete pending work. Provider acceptance is not proof of delivery. Timing, approved channels, and recovery behavior await policy decisions (ARC-OQ-006).

**Alternatives Considered:** A single operator gateway or direct per-channel integrations would couple worker behavior to gateway availability or provider contracts.

### ARD-DEC-007 — Separate Historical Archive
- **Status:** Accepted
- **Related Requirements:** PRD-FR-010, PRD-NFR-003

**Decision:** Use encrypted managed object storage outside live PostgreSQL, with audited read-only access for approved reviewers and retention set after launch-market verification.

**Rationale:** Decouple historical retrieval from live gym operations and preserve legacy history without keeping legacy tools running.

**Consequences:** Cutover must verify that records are retrievable, unalterable by reviewers, and linked to approved archive manifests.

**Alternatives Considered:** Separate archive PostgreSQL adds database operations; no existing records repository was selected.

### ARD-DEC-008 — Single-Region Multi-Zone Deployment and Recovery
- **Status:** Accepted
- **Related Requirements:** PRD-FR-006, PRD-FR-009, PRD-NFR-002, PRD-NFR-003

**Decision:** Run API and worker capacity across zones with managed database failover in one approved region. Use backups for regional recovery. Provision separate environments through version-controlled infrastructure as code; centralize telemetry and rehearse application rollback and database recovery in staging.

**Rationale:** Tolerate a zone loss without restoring backups and limit operational and residency complexity at launch.

**Consequences:** A regional outage requires recovery rather than standby failover. Recovery objectives and permitted backup locations require approval (ARC-OQ-004).

**Alternatives Considered:** Single-zone deployment cannot meet the selected failure tolerance; a second active or standby region increases operations and residency considerations.

### ARD-DEC-009 — Access and Release Assurance
- **Status:** Accepted
- **Related Requirements:** PRD-NFR-001, PRD-NFR-003

**Decision:** Use cloud-managed secrets and keys, encrypt in transit and at rest, and store audit records where application roles cannot modify them. Require the release verification gates in Section 14.

**Rationale:** Protect payment and member data, preserve audit evidence, and make release acceptance testable.

**Consequences:** Production requires isolated secret access, restricted audit sinks, and retained verification evidence.

**Alternatives Considered:** No enterprise vault was mandated; audit records inside the operational database share its administrative boundary. A 90% coverage gate and a nonnumeric coverage policy were not selected.

### ARD-DEC-010 — Transactional Outbox for Domain Events
- **Status:** Accepted
- **Related Requirements:** Transactional outbox change request.

**Decision:** Write each event to the PostgreSQL outbox in the same transaction as its domain change. Run a separate polling and publishing loop in the existing worker. Claim batches atomically with expiring leases, release database locks before broker I/O, and mark publication only after durable broker confirmation and only if the claim is still current. Publish and replay with the original event ID. Keep the internal job loop and PostgreSQL job queue independent of broker availability.

**Rationale:** A database commit cannot silently omit its event because a second write to the broker failed. A rollback cannot publish an event for an uncommitted change. The relay can recover without adding a separate deployment.

**Consequences:** Delivery is at least once, not exactly once. If the broker accepts a publish but the relay loses the confirmation or crashes before recording it, the event can be republished. Consumers deduplicate per subscriber and event ID, commit local effects with the deduplication record, and acknowledge only after commit. Broker delivery order is not authoritative; consumers that depend on aggregate state use its version or re-read authoritative state rather than let a delayed event regress it. External effects still follow ARD-DEC-002. Broker backlog consumes storage and requires monitoring and recovery controls (ARC-OQ-012).

**Alternatives Considered:** Request-path dual writes leave a failure window between the database and broker; moving internal jobs to the broker introduces an unnecessary execution dependency; a separate relay workload adds deployment and operating overhead.

### ARD-DEC-011 — Authoritative Booked-Class Attendance
- **Status:** Accepted
- **Related Requirements:** PRD-FR-008, PRD-FR-009, PRD-FR-014, PRD-FR-015, PRD-FR-017

**Decision:** Store one current explicit attendance mark per booking in the scheduling and booking boundary, with no mark represented as unmarked. Validate booking state, roster scope, and correction permission in the same transaction as the mark. Use the same attended record for reporting and later class feedback eligibility.

**Rationale:** Preserve the distinction between booking, facility entry, confirmed attendance, and an explicit no-show without asking staff to record class attendance twice.

**Consequences:** A cancelled booking is excluded from attendance counts. Completion does not synthesize a mark. Reporting must handle corrections without duplicating booked counts; the treatment of existing feedback after an eligibility correction remains open (ARC-OQ-010).

**Alternatives Considered:** Inferring attendance from bookings, check-ins, or class completion loses the distinction between no-show and unmarked. A separate class feedback attendance record would duplicate the launch source of truth.

### ARD-DEC-012 — Branch-Scoped Lead Lifecycle and Conversion Reporting
- **Status:** Accepted
- **Related Requirements:** PRD-FR-012, PRD-FR-018, PRD-NFR-001

**Decision:** In the later phase, store branch-owned leads and separate completed contact activities in PostgreSQL. Keep the creation date stable across transitions and the next follow-up due date separate from activity history. Validate and persist manual conversion with a confirmed purchase reference in one transaction. Report current status over a creation-date cohort through scoped Management Portal reads.

**Rationale:** Preserve follow-up history on reopening and keep conversion classification independent of the time at which a purchase is confirmed.

**Consequences:** Reopening updates the same lead; an invalid conversion leaves status unchanged. Remaining transitions and purchase exception policies are open (ARC-OQ-010, ARC-OQ-014). No new launch interface is required.

**Alternatives Considered:** Purchase-driven automatic conversion contradicts the required manual decision; using conversion date as the cohort filter changes the report population.

### ARD-DEC-013 — Isolated Read-Only Developer Diagnostics
- **Status:** Accepted
- **Related Requirements:** PRD-FR-019, PRD-NFR-001

**Decision:** Expose a dedicated read-only diagnostics API backed by an allowlisted diagnostics read model. Use a read identity that cannot query raw telemetry or operational records or run retry, replay, or configuration operations. Check the live Developer entitlement independently of management permissions.

**Rationale:** Technical staff can investigate live errors without receiving broad operational or telemetry access.

**Consequences:** Sanitize before indexing and restrict the response to approved fields. Missing summaries have no raw-data fallback; summary fields and lookup retention require approval (ARC-OQ-015).

**Alternatives Considered:** Direct access to logs or operator tooling would expose data and capabilities beyond the Developer role.

## 8. API and Integration Architecture

Path groups and internal topic names below describe proposed contract boundaries (assumption); exact schemas and provider profiles are TBD (ARC-OQ-009).

### ARD-API-001 — Product Application API
- **Type:** REST
- **Operation/Topic:** `GET/POST/PATCH /v1/...` for domain resources and commands
- **Provider:** COMP-004
- **Consumers:** COMP-001, COMP-002, COMP-003
- **Authentication:** Validated managed-identity credentials plus server-side authorization per operation.
- **Versioning:** Versioned product API and OpenAPI contract.

**Request/Input Contract:** Explicit member, plan, branch, session, booking, or visit identifiers as applicable; QR payload for live verification; typed reminder schedule settings for authorized head office. Attendance commands identify the class occurrence and booking and specify attended or no-show. Scoped report filters select class and branch or consolidated context as authorized. Later-phase operations use separately scoped personal training attendance, feedback, lead, and follow-up resources; manual conversion requires a confirmed purchase reference and conversion reports take a lead creation-date range.

**Response/Output Contract:** Authorized domain records, checkout handoff, booking or check-in outcome, saved attendance mark on the exact booking, or scoped report rows with last successful update time. Attendance reports include booked, attended, no-show, and unmarked counts and attendance rate. Later lead reads distinguish completed activity history from the current follow-up due date; conversion reports return status counts and the count-weighted conversion rate. Errors expose no unauthorized records.

**Error Handling:** Stable validation and authorization errors; distinguish a full class, membership ineligibility, and unavailable live verification. Reject marks for cancelled or nonexistent bookings and deny out-of-scope marks or unauthorized corrections without changing saved state. Reject invalid lead transitions or conversion without a confirmed purchase without changing lead status. Retryable create commands use stable request or domain keys; booking capacity and feedback uniqueness are enforced in persistence, not the UI.

### ARD-API-002 — Payment Provider Integration
- **Type:** REST
- **Operation/Topic:** Provider-hosted checkout and mandate initiation; `POST /v1/integrations/payments/webhook`; provider reconciliation reads and authorized renewal requests as applicable
- **Provider:** COMP-004 for webhook; EXT-002 for provider operations
- **Consumers:** EXT-002, COMP-004, COMP-005; COMP-001 follows the hosted handoff.
- **Authentication:** Verify webhook signatures with provider-specific replay controls; use scoped service credentials for outbound calls.
- **Versioning:** Pin the approved provider API and event schema; verify compatibility with contract tests.

**Request/Input Contract:** Merchant and provider references, money and currency, consent or authorization reference, payment/refund event identity and status, and original-payment reference for refunds. No raw card details.

**Response/Output Contract:** Hosted-session reference, durable webhook acknowledgement, confirmed or exceptional financial state, and matched reconciliation records.

**Error Handling:** Acknowledge valid webhooks only after durable recording. Deduplicate events and financial effects separately; reconcile missed or ambiguous events before another charge attempt. Quarantine unmatched or inconsistent records for review; do not extend a term from pending or declined evidence.

### ARD-API-003 — Durable Work Interface
- **Type:** Queue
- **Operation/Topic:** `payment.reconcile`, `report.project`, `notification.deliver`, `membership.expiry.evaluate`
- **Provider:** COMP-004 and COMP-005 producers via COMP-006
- **Consumers:** COMP-005
- **Authentication:** Workload identity and least-privilege database roles.
- **Versioning:** Versioned internal job envelopes.

**Request/Input Contract:** Job type, logical deduplication key, target references, due time, schema version, and attempt state. Store references instead of unnecessary sensitive payloads. This interface remains PostgreSQL-backed; broker events use ARD-API-007.

**Response/Output Contract:** Claimed, completed, deferred, retried, or review-required state with sanitized outcome and correlation identifiers.

**Error Handling:** Reclaim abandoned work, bound retries by approved worker policy, and surface exhausted or ambiguous items for review. A reminder invalidated by current state is not dispatched.

### ARD-API-004 — Notification Delivery
- **Type:** REST
- **Operation/Topic:** Adapter send and status operations; provider callbacks where supported
- **Provider:** EXT-003 for sends and status; COMP-004 for inbound callbacks where used
- **Consumers:** COMP-005 and approved messaging providers
- **Authentication:** Scoped provider credentials; authenticate inbound outcome messages.
- **Versioning:** Stable internal adapter contract with pinned provider versions.

**Request/Input Contract:** Approved template, consent-eligible recipient and channel, safe template parameters, and stable message reference.

**Response/Output Contract:** Provider acceptance reference, delivery outcome when available, or a sanitized failure classification.

**Error Handling:** Distinguish temporary, permanent, and unknown outcomes. Use reference/status lookup or idempotency where supported; do not blindly repeat an ambiguous send. Eligibility, expiry, and approved recovery policy constrain retries.

### ARD-API-005 — Legacy Cutover and Archive Handoff
- **Type:** File
- **Operation/Topic:** `active-records` and `historical-archive` export manifests
- **Provider:** EXT-004 exports; COMP-007 publishes the governed archive.
- **Consumers:** COMP-007 and approved archive reviewers.
- **Authentication:** Authorized transfer identities; scoped, read-only reviewer access for historical reads.
- **Versioning:** Versioned manifest and export mappings; exact format TBD (ARC-OQ-008).

**Request/Input Contract:** Approved exports with stable legacy identifiers, relationship mappings, record counts, balance controls, and integrity evidence; exclude recurring authorization from live migration.

**Response/Output Contract:** Import and reject counts, reconciliation and discrepancy reports, archive manifest, and access-audit events.

**Error Handling:** Reject or isolate unmapped and inconsistent records with actionable reasons; reruns must not duplicate live records. Do not approve cutover with unresolved blocking discrepancies.

### ARD-API-006 — Managed Identity Federation
- **Type:** REST
- **Operation/Topic:** Managed staff federation, separate member sign-in, credential validation, and authoritative live Developer entitlement verification
- **Provider:** EXT-001
- **Consumers:** COMP-001, COMP-002, COMP-003, COMP-004
- **Authentication:** Staff SSO and MFA; separate managed member credentials; provider trust configuration verified by COMP-004. Only designated identity administrators can change live Developer grants, through EXT-001 outside the portal.
- **Versioning:** Managed federation profile and credential contract TBD (ARC-OQ-003).

**Request/Input Contract:** Registered app and audience, sign-in or session context, and issuer configuration; exact protocol fields depend on the provider. Entitlement verification binds the staff principal to the production Developer assignment.

**Response/Output Contract:** Verifiable account identity tied to a platform principal, not a grant of platform branch access. Diagnostics authorization requires current live Developer entitlement evidence, not a role supplied by the portal or an old session claim.

**Error Handling:** Fail closed on unverifiable or expired credentials or absent, revoked, or unverifiable live Developer grants. Do not treat successful authentication or a client-provided role as authorization.

### ARD-API-007 — Domain Event Publishing and Delivery
- **Type:** Asynchronous publish/subscribe
- **Operation/Topic:** Publish committed domain events and acknowledge subscriber deliveries; event catalog and routing TBD (ARC-OQ-012).
- **Provider:** COMP-004 and COMP-005 domain producers write to COMP-006; the COMP-005 relay publishes via COMP-008.
- **Consumers:** Authorized subscribers processed by COMP-005; subscriber bindings TBD (ARC-OQ-012).
- **Authentication:** Scoped workload identities; separate publish, subscribe, and operator replay privileges.
- **Versioning:** Versioned event envelope and event payload schema; retain compatibility with queued events during releases and replay.

**Request/Input Contract:** Stable event ID, type and schema version, occurrence time, aggregate reference, aggregate version when required for stale-event handling, correlation reference, and the minimum data needed by subscribers. Use scoped references rather than copying sensitive records.

**Response/Output Contract:** Durable publish confirmation is separate from subscriber acknowledgement. Commit subscriber effects and deduplication together before acknowledging. When a subscriber defers work, the durable job insert is the local effect; subsequent execution uses the internal job's own retry and idempotency rules.

**Error Handling:** Retry transient or ambiguous publish outcomes with backoff and the original event ID; recover expired claims. Keep permanently failing or exhausted unpublished records available for investigation and controlled replay. Redeliver unacknowledged consumer failures; retain poison deliveries for review or in a dead-letter destination after the configured retry policy. Do not silently discard an event or report publication success without durable acceptance. Replay preserves event identity and requires authorization; infrastructure and retention parameters are TBD (ARC-OQ-012).

### ARD-API-008 — Live Developer Diagnostics
- **Type:** REST
- **Operation/Topic:** `GET /v1/diagnostics/overview` and `GET /v1/diagnostics/errors/{correlation_id}`
- **Provider:** COMP-004 via COMP-009
- **Consumers:** COMP-003
- **Authentication:** Staff SSO and MFA with a current live Developer grant verified on every request.
- **Versioning:** Versioned product API and allowlisted response schema.

**Request/Input Contract:** Overview request or exact correlation ID. No arbitrary log query, record lookup, or mutation input.

**Response/Output Contract:** Service health, aggregate error rates, and job and event backlog counts; or a sanitized error summary for the exact correlation ID. No member or payment data, raw error details, or operational command handles.

**Error Handling:** Deny unauthorized requests without disclosing protected records or changing state. An unknown correlation ID returns a no-results outcome without raw-data fallback. An unverifiable entitlement fails closed.

## 9. Data Architecture

Classifications below are design assumptions pending operator classification and retention approval (ARC-OQ-004). Domain-specific retention, deletion, backup expiry, and legal holds are TBD; the read-only archive is not authorization for indefinite retention.

| ID | Entity | Purpose | System of Record | Classification | Retention | Key Relationships |
|---|---|---|---|---|---|---|
| DATA-001 | Principals, role assignments, and branches | Resolve identities and enforce scope | EXT-001 for authentication identity and live Developer grants; PostgreSQL for other role/branch grants | Confidential | TBD (ARC-OQ-004) | Principal to member or staff record; staff to assigned branches; live Developer grant to staff principal |
| DATA-002 | Membership plans, terms, and outstanding balances | Determine eligibility and preserve cutover obligations | PostgreSQL membership domain | Confidential | TBD (ARC-OQ-004) | Member to term; term to plan; plan to eligible branches |
| DATA-003 | Payments, refunds, and authorization references | Record provider-confirmed financial facts and reconcile them | EXT-002 for confirmation and mandates; PostgreSQL for application reconciliation and term effects | Restricted | TBD (ARC-OQ-004) | Payment to member and renewal term; refund to original payment |
| DATA-004 | Class sessions, schedules, and bookings | Manage assignments, capacity, and rosters | PostgreSQL scheduling and booking domains | Confidential | TBD (ARC-OQ-004) | Branch and trainer to session; member to booking; capacity and completion state to class occurrence |
| DATA-005 | Facility check-ins | Distinguish verified entry and reconciled outage entries | PostgreSQL check-in domain | Confidential | TBD (ARC-OQ-004) | Member and branch to visit; manual entries retain separate provenance |
| DATA-006 | Reminder schedule, notification work, and delivery state | Schedule and track approved member messages and support replay | PostgreSQL notification/job domains; provider for its delivery outcome | Confidential | TBD (ARC-OQ-004) | Global schedule to term and due offset; notification to recipient and channel |
| DATA-007 | Dashboard projections and freshness markers | Provide scoped reporting without operational joins on every request | PostgreSQL projections derived from source domain records | Confidential | TBD (ARC-OQ-004) | Source events to branch attributes, aggregate rows, and projection watermark; attendance counts to class occurrence, branch, and completion state |
| DATA-008 | Legacy history and manifests | Retrieve read-only historical records | Separate managed object storage after cutover | Restricted | TBD after legal review (ARC-OQ-004) | Archive objects to approved export batches and manifests |
| DATA-009 | Personal training attendance and feedback (later phase) | Establish personal training eligibility and preserve private submissions for classes, personal training, and facility visits | PostgreSQL for personal training attendance and feedback; personal training session source TBD (ARC-OQ-010) | Confidential | TBD (ARC-OQ-004, ARC-OQ-010) | Member and exact personal training session to attendance; submission to one member/session or one eligible visit and relevant branch; class eligibility references DATA-012 |
| DATA-010 | Access and change audit records | Preserve accountability and review evidence | Restricted cloud log store | Restricted | TBD (ARC-OQ-004) | Actor, action, scoped resource, outcome, and correlation reference |
| DATA-011 | Outbox events and subscriber deduplication records | Track committed events, publication attempts, and applied deliveries | PostgreSQL; broker holds delivery copies, not operational records | Inherits payload classification | TBD (ARC-OQ-004, ARC-OQ-012); align deduplication retention with supported redelivery and replay windows | Unique event ID to aggregate and version; subscriber and event ID to committed local effect; event to claim, retry, and publication state |
| DATA-012 | Booked-class attendance marks | Store the current explicit attended or no-show mark; no record means unmarked | PostgreSQL scheduling and booking domains | Confidential | TBD (ARC-OQ-004); account for later class feedback eligibility | One current mark per booking; booking to member and exact class occurrence; mark changes to actor and audit record |
| DATA-013 | Leads and completed contact activities (later phase) | Preserve lead creation date, current New, Contacted, Converted, or Lost status, next follow-up due date, and completed contact history | PostgreSQL lead domain | Confidential | TBD (ARC-OQ-004) | Lead to owning branch and linked confirmed purchase for conversion; activity to lead, type, date, staff actor, and outcome |
| DATA-014 | Diagnostic aggregates and sanitized error summaries | Provide bounded live troubleshooting without member or payment data | COMP-009, derived from approved telemetry | Confidential | TBD (ARC-OQ-015) | Sanitized summary to correlation ID; aggregate to service or backlog category |

### Data Migration

- **Required:** Yes.
- **Approach:** Stage approved exports; map identifiers and reference data; trial-import active profiles and terms, upcoming bookings and trainer schedules, and outstanding balances. Reconcile counts and balance totals and sample the member, trainer, and branch relationships. Verify archived history through a read-only reviewer identity and capture the evidence. Do not import legacy recurring authorizations. Establish the final write boundary and snapshot or final delta at cutover; prevent simultaneous legacy and new automatic charging. Approve or reject the cutover based on discrepancies, recovery readiness, and member communication (ARC-OQ-008).

## 10. Security Architecture

### ARD-SEC-001 — Identity and Data Scope
- **Related Requirements:** PRD-FR-008, PRD-FR-012, PRD-FR-014, PRD-FR-015, PRD-FR-016, PRD-FR-017, PRD-FR-018, PRD-NFR-001

The implementation must:
- Enforce staff SSO and MFA, use the separate member sign-in flow, and authorize reads and writes against role, branch, ownership, and trainer assignment as applicable.
- Restrict reminder schedule changes to head office and later feedback reads to the submitting member, head office, and managers assigned to the relevant branch. Attendance write access is a distinct permission and does not grant feedback access.
- Restrict booked-class attendance writes to assigned trainers, front-desk staff and managers of assigned branches, and head office across branches. After completion, restrict corrections of existing marks to managers of the class branch and head office.
- In the later phase, restrict lead and follow-up reads and writes to authorized front-desk staff and managers of assigned branches and head office across branches. Restrict conversion report reads to managers of assigned branches and head office across branches. Enforce scope on each direct resource and report request.

The implementation must not:
- Rely on hidden UI controls, client-supplied scopes, or access to an underlying roster or check-in as proof of permission to read feedback.

### ARD-SEC-002 — Payment, Privacy, and Consent
- **Related Requirements:** PRD-FR-002, PRD-FR-003, PRD-FR-007, PRD-FR-010, PRD-FR-016, PRD-NFR-003

The implementation must:
- Verify applicable launch-market payment, recurring authorization, privacy, consent, residency where applicable, and retention obligations before production launch. Record evidence for each applicable control, including archive handling.
- Verify provider evidence, preserve fresh authorization references for automatic renewal, check approved channel consent at reminder dispatch, and audit approved access to the archive.

The implementation must not:
- Import legacy recurring mandates, store raw card details, treat the checkout redirect as payment confirmation, provide a portal refund operation at launch, or send expiry reminders through unapproved or non-consented channels.

### ARD-SEC-003 — Secrets, Encryption, Audit, and Supply Chain
- **Related Requirements:** PRD-NFR-001, PRD-NFR-003

The implementation must:
- Use cloud-managed keys and secrets, least-privilege workload access, encrypted storage and backups, encrypted transport, and a restricted audit sink. Apply the release security gates in Section 14.

The implementation must not:
- Permit application roles to modify stored audit records or expose credentials, payment secrets, QR payloads, or member feedback content in routine telemetry.

### ARD-SEC-004 — Outbox and Broker Access
- **Related Requirements:** Transactional outbox change request; architecture safeguards for ARD-DEC-010.

The implementation must:
- Apply approved residency, encryption, retention, and least-privilege controls to outbox records, broker deliveries, and retained failures. Restrict publishers and subscribers to their approved routes and audit operator replay.
- Use event IDs and correlation references in telemetry, not full event payloads. Keep protected data out of event envelopes unless explicitly required and authorized for the subscribers.

The implementation must not:
- Expose event channels to product clients or give publication, subscription, or replay privileges to frontend identities. Do not include credentials, raw card data, payment mandates, QR payloads, or private feedback text in published events.

### ARD-SEC-005 — Developer Diagnostics Isolation
- **Related Requirements:** PRD-FR-019, PRD-NFR-001

The implementation must:
- Verify the live Developer grant on each diagnostics request and deny requests after revocation, even within an existing session. Permit grants and revocations only for designated identity administrators through the external identity administration path. Audit entitlement changes and diagnostic access without copying sensitive payloads.
- Restrict diagnostic queries to approved aggregates and sanitized summaries; build summaries from approved fields and exclude member and payment data before indexing and in the API response.

The implementation must not:
- Grant member or payment record access, settings changes, job retry, event replay, or other corrective actions through the Developer role. Do not expose raw logs, errors, payloads, or operational records via correlation lookup.
- Expose live Developer grant or revocation operations to any Management Portal role or permit non-designated identity administrators to perform them outside the portal.

### Security Controls

- **Authentication:** Managed staff SSO with MFA and separate member sign-in; validate issuer, audience, and credential lifetime according to the selected identity profile.
- **Authorization:** Deny by default; check branch and record scope on direct requests and all alternate access paths; restrict service and archive access independently.
- **Secrets Management:** Cloud-managed secret storage and scoped service identities; production credentials are separate from nonproduction.
- **Encryption:** Encrypt member, payment, archive, audit, and backup data at rest with managed keys; encrypt data in transit across clients, services, storage, and external integrations.
- **Audit Logging:** Record relevant access and changes, including role changes, reminder schedule updates, payment/reconciliation exceptions, archive reads, booked-class attendance marks and corrections, Developer grant changes and diagnostics access, and later feedback/personal training attendance actions, without copying protected payloads. Application roles cannot modify retained audit records.
- **Dependency/CVE Scanning:** Scan release dependencies and artifacts; block unresolved High and Critical findings.
- **SBOM:** Required for release artifacts.

## 11. Reliability, Performance, and Scalability

### ARD-OPS-001 — Reporting Freshness
- **Target:** In each launch reporting category, including class attendance marks and corrections, at least 95% of updates are visible on the dashboard within 60 seconds of source confirmation at representative peak branch activity.
- **Validation Method:** Replay a representative peak profile and measure confirmation-to-visibility per category, including class, branch, and consolidated views where applicable. Compare totals to known source activity; verify attendance corrections move counts between statuses without adding bookings. Stop projection processing to verify the timestamp does not falsely advance. Peak profile and branch attribution rules: ARC-OQ-005.

### ARD-OPS-002 — Availability-Zone Failure Tolerance
- **Target:** Loss of one availability zone does not require a backup restore for API, worker, or PostgreSQL recovery; core workflows resume and committed work remains recoverable without duplicate financial effects.
- **Validation Method:** Rehearse zone loss with active requests and in-flight jobs, then verify managed failover, remaining service capacity, committed records, and job recovery. Measure interruption and recovery; time objectives and regional recovery objectives are TBD (ARC-OQ-004). Validate regional backup restoration separately in staging.

### ARD-OPS-003 — Transactional and Retry Correctness
- **Target:** Concurrent requests do not exceed class capacity; replay does not create an additional term extension, refund posting, accepted feedback submission for the same eligibility, or logical reminder dispatch for the same occurrence.
- **Validation Method:** Contest the final class seat, replay provider events and jobs, and interrupt workers before and after external acceptance. Verify resulting domain and reconciliation records, including ambiguous provider outcomes. Exercise feedback uniqueness in the later phase.

### ARD-OPS-004 — Live Verification and Outage Behavior
- **Target:** No check-in is marked QR-verified without a successful live eligibility check. Reconciled outage entries retain manual provenance.
- **Validation Method:** Disconnect an approved front-desk device, attempt a scan, then restore service and reconcile a manual-log entry. Verify status and provenance in the application and reports.

### ARD-OPS-005 — Outbox Publication and Recovery
- **Basis:** Architecture verification for ARD-DEC-010; not a standalone PRD reliability acceptance gate.
- **Target:** A committed event remains recoverable until durably accepted by the broker; a rolled-back change emits no event. Transient broker outages do not block operational writes or due PostgreSQL jobs. Duplicates do not reapply committed subscriber effects.
- **Validation Method:** Force rollbacks, run competing relay instances, interrupt publishing before acceptance and after acceptance but before recording confirmation, and interrupt consumers after commit but before acknowledgement. Take the broker offline while running internal jobs, then restore it and verify backlog recovery with stable event IDs. Verify that expired claims recover, stale deliveries cannot regress state, and non-retryable failures remain visible and replayable. Publish lag and backlog thresholds: ARC-OQ-012.

## 12. Observability

- **Logging:** Centralize structured API, worker, provider integration, projection, and migration results with correlation identifiers and sanitized error details. Keep audit logs under separate restricted access. Publish a separate allowlisted summary for Developer lookup; never give the diagnostics reader access to source logs or traces.
- **Metrics:** Measure API latency and errors, job backlog and oldest due age, retries and exhausted jobs, provider mismatches, notification acceptance and delivery, projection lag by category, database saturation, and verified versus manual check-ins. Track outbox backlog, oldest unpublished event age, commit-to-confirmation lag, publish failures, and subscriber lag, redeliveries, and retained failures separately from internal job metrics. Expose only service health, aggregate error rates, and job and event backlog counts through the Developer overview.
- **Tracing:** Correlate client requests, domain transactions, durable jobs, provider interactions, and projection refreshes using internal or sanitized references. Link outbox writes, relay attempts, broker deliveries, and subscriber outcomes by stable event ID and correlation reference.
- **Alerting:** Route sustained lag, stuck work, unexplained payment mismatches, provider failures, database or zone failover, and backup failures to responsible operators. Include stalled publication, broker failures, growing outbox backlog, and retained consumer failures. Alert thresholds and escalation ownership are TBD (ARC-OQ-011, ARC-OQ-012).
- **Sensitive Data Restrictions:** Do not emit credentials, raw card data, payment mandates, QR payloads, contact details, or free-text feedback to routine logs or traces. Use correlation IDs and restrict telemetry access and retention (ARC-OQ-004). Developer summaries must not include member or payment data even when those data appear in source error details.

## 13. Deployment Architecture

- **Environments:** Separate development, test, staging, and production with isolated credentials and data. Use nonproduction provider credentials and use synthetic or approved sanitized data outside production. Keep the live Developer entitlement and diagnostics reader credentials production-scoped; nonproduction grants do not authorize live diagnostics.
- **Deployment Model:** Distribute the member app through approved mobile channels; host two React web apps; run FastAPI and worker as independently deployable workloads across zones with managed PostgreSQL failover in one approved region. Keep production delivery/hosting specifics TBD (ARC-OQ-002, ARC-OQ-004). Provision the broker as an environment-isolated dependency in the approved production region with durable acceptance through zone failure. The relay runs inside the existing worker deployment, with separate processing and bounded database and network use so broker retries cannot consume internal-job execution capacity.
- **Configuration Management:** Version environment configuration apart from secrets. Keep the head-office reminder schedule and notification eligibility policy under application controls, not deployment configuration.
- **Rollback:** Retain a known-good application release and rehearse rollback and database restoration in staging. Prefer backward-compatible schema changes so a code rollback does not imply loss of operational writes. Treat data restoration as a separate controlled recovery; verify payment and job state before resuming external side effects and account for deployed mobile versions. During restore, pause relay and subscriber processing, reconcile restored outbox and deduplication state with broker deliveries and recorded effects, and resume or replay using original event IDs. Do not assume a database restore also rolls back broker acknowledgements or external effects.
- **Infrastructure as Code:** Provision environments using version-controlled infrastructure as code. Tool selection and repository layout are TBD (ARC-OQ-002).

## 14. Testing Architecture

Required test levels:

- **Unit tests:** Eligibility, term transitions, reminder calculation and suppression, consent evaluation, authorization rules, and role/record policy. Cover outbox claim transitions, stable event identity, and subscriber deduplication and stale-event handling. Cover attendance classification, completion and correction authorization, completed-class denominator rules, and later lead transitions and creation-date cohort calculations.
- **Integration tests:** PostgreSQL transaction isolation and booking capacity, durable job recovery, webhook deduplication, payment/refund matching, projections, and trial migration. Exercise outbox atomicity and broker failure and recovery scenarios in ARD-OPS-005 as architecture verification. Verify one current mark per booking, report replay after corrections, and later atomic lead conversion and reopening without history loss. Verify the diagnostics index receives only sanitized summaries.
- **Contract tests:** Product API, identity assertions, provider payment and notification payloads, and legacy file formats. Verify event envelope and payload compatibility across publisher and subscriber versions. Verify diagnostic response allowlists, no-results responses, and live entitlement verification.
- **End-to-end tests:** All three app surfaces; failed renewal and manual recovery; provider-dashboard refund sync; scoped reporting; QR scan and fallback; expiry schedule changes, prior-term suppression, automatic-renewal exclusion, consent, and later private feedback. Verify roster marking, explicit no-show, unmarked bookings remaining unmarked after completion even with check-in, authorized corrections, and per-class, branch, and count-weighted consolidated reports that exclude cancelled bookings and omit upcoming classes from the rate. Verify later class feedback reuses the launch mark without a second attendance entry. Exercise later lead activity history, manual conversion with a confirmed purchase, reopening, and scoped current-status cohort reports. Verify the diagnostics overview, sanitized correlation lookup, and no-results behavior.
- **Security tests:** MFA and invalid identity checks, cross-role and cross-branch denial, direct object access controls, consent and payment data controls, and restricted audit/archive access. Verify attendance scope and denied corrections leave the mark unchanged; verify later lead and report scopes on direct requests. Verify designated external grant and revocation, denial after revocation in an active session, no portal or non-designated administrator grant path, and denial of member/payment reads and mutations to a Developer-only user. Verify that unauthorized workloads cannot publish, subscribe, or replay and that protected values are absent from event and telemetry payloads as architecture verification under ARD-SEC-004.
- **Performance tests, where applicable:** Representative peak activity, projection freshness per category, database contention, zone failover, and staging recovery rehearsals. Measure internal job progress and database contention during broker disruption and backlog drain.

Minimum quality expectations:

- **Coverage Threshold:** At least 80% backend line coverage.
- **Blocking Security Severity:** Unresolved High or Critical findings from dependency and artifact scans block release; SBOM required.
- **Required Build/Lint Checks:** Passing tests, builds, lint, and type checks for all three apps and the backend, including the worker code.

## 15. Architecture Constraints

- ARC-CON-001 — Follow the mandated stack in Section 5: React for frontend development, including React Native for member mobile, and FastAPI for the backend.
- ARC-CON-002 — Support one launch country and currency. Verify local payment, recurring authorization, privacy, consent, and applicable data residency and retention obligations before launch; choose the production region only after verification (CON-001, PRD-NFR-003).
- ARC-CON-003 — Retire the replaced tools without ongoing integrations; keep legacy history in a separate read-only archive (CON-002, PRD-FR-010).
- ARC-CON-004 — Do not import legacy authorization. Use fresh authorization for automatic renewal, allow manual renewal without it, keep raw card data outside the platform, and initiate refunds at the provider at launch (CON-003, PRD-FR-002, PRD-FR-003, PRD-NFR-003).
- ARC-CON-005 — Do not introduce offline QR verification, waitlists, or an access grace period after failed renewal and paid-term expiry at launch (PRD-FR-002, PRD-FR-004, PRD-FR-006).
- ARC-CON-006 — No first-rollout date or budget is assumed. Use readiness and pilot evidence to plan wider rollout, including the reconciliation-time baseline and target. Later-phase features do not block launch (CON-004, KPI-001).
- ARC-CON-007 — First-rollout workloads use one approved cloud region across zones; backup placement and recovery must respect verified market obligations (PRD-NFR-003).
- ARC-CON-008 — Use one head-office expiry schedule, the approved launch channels and consent rules, and no branch schedule override or separate reminder channel; do not send newly configured past reminders retroactively (PRD-FR-016).
- ARC-CON-009 — Live Developer diagnostics are read-only and contain no member or payment data. Only designated identity administrators outside the Management Portal can administer the live Developer grant (PRD-FR-019).

## 16. Risks and Trade-offs

| ID | Risk/Trade-off | Impact | Mitigation |
|---|---|---|---|
| ARC-RISK-001 | Booking, job, and reporting workload share PostgreSQL | Projection lag or front-desk and booking latency at peak | Bound worker batches and query cost, monitor contention, and load-test operations with projections enabled. |
| ARC-RISK-002 | External outcomes can be delayed, duplicated, or unknown | Duplicate charge, incorrect term, missing message, or incorrect totals | Adopt stable identifiers, provider reconciliation, idempotent transitions, and review for uncertain outcomes. |
| ARC-RISK-003 | Regional loss requires restore, not standby failover | Recovery outage or data loss within the approved recovery objectives | Verify backup locations and restore eligibility; rehearse restore and reconcile provider state before restarting payment work. |
| ARC-RISK-004 | Legacy data discrepancies and fresh payment opt-in at cutover | Incorrect terms or balances, missed renewals, or competing charges | Trial import, reconcile and sign off, communicate reauthorization, and verify legacy charging shutdown before activating new charging. |
| ARC-RISK-005 | Browser or branch connectivity prevents a live scan | Disrupted entry or mixed attendance figures | Validate approved devices and branch procedures; keep manual records visibly distinct. |
| ARC-RISK-006 | Reminder configuration or eligibility changes while work is queued | Stale, duplicate, or non-consented reminder | Recheck authoritative state and consent at dispatch; test schedule, term, and opt-in changes and interrupted sends. |
| ARC-RISK-007 | Personal training session records and feedback policy are undefined | Later feedback release lacks trustworthy eligibility or leaks private content | Keep later scope gated on approved session identity, attendance authority, privacy rules, and record-level access tests. |
| ARC-RISK-008 | Broker outage or failed publishing grows the outbox; recovery can deliver duplicates or older events | Delayed subscribers, shared database pressure, or repeated and stale effects | Isolate relay capacity, alert on backlog age and storage growth, preserve unpublished events, throttle backlog drain, and use stable IDs and version-aware idempotent consumers. |
| ARC-RISK-009 | Live diagnostics expose source error details or accept stale entitlement evidence | Member or payment data exposure or access after revocation | Use a separate allowlisted index and read identity, verify the current grant per request, and test contaminated source errors and revocation within an active session. |

## 17. Open Architecture Questions

| ID | Question | Owner | Status | Decision/Due Date |
|---|---|---|---|---|
| ARC-OQ-001 | Confirm document version, named architecture owner and contributors, last-updated date, and named approvers and approval dates. | Solution Architecture | Open | TBD before ARD approval |
| ARC-OQ-002 | Confirm repository component areas, supported runtime and database versions, managed runtime and app distribution details, and the infrastructure-as-code tool. | Engineering and Platform | Open | TBD before implementation setup |
| ARC-OQ-003 | Select identity providers and federation profile; define member account linking, staff provisioning/deprovisioning, and detailed role binding. Confirm the designated identity administrator delegation and authoritative live Developer entitlement verification and revocation behavior. | IAM and Security | Open | TBD before authentication integration |
| ARC-OQ-004 | Confirm country/currency, approved cloud and production region, permitted backup locations, market/control evidence, data classifications and retention by record type, and zone/interruption and regional recovery objectives. | Finance, Compliance, Security, and Platform | Open | TBD before production environment approval |
| ARC-OQ-005 | Confirm representative peak workload, report attribution and counting rules, and reconciliation measurement windows. Capture baseline before migration and set the target from pilot evidence before expansion (PRD OQ-001, OQ-002). | Operations, Product, and Engineering | Open | TBD at the PRD readiness gates |
| ARC-OQ-006 | Approve notification events and channels, consent source, providers, initial reminder offsets, send time and time zone, and scheduled-send failure and duplicate-outcome policies (PRD OQ-004, OQ-013). | Product, Operations, and Compliance | Open | TBD before notification acceptance |
| ARC-OQ-007 | Confirm device/browser and accessibility needs, QR validity and fallback reconciliation rules, within-branch rights, booking cutoffs, treatment of existing reservations and refund effects on access (PRD OQ-005, OQ-006, OQ-009). | Product, Branch Operations, and Engineering | Open | TBD before pilot workflow acceptance |
| ARC-OQ-008 | Select pilot branches, legacy file mappings, archive reviewer grants, mismatch thresholds, final handoff, and cutover recovery steps (PRD OQ-007). | Operations, Finance, and Engineering | Open | TBD before pilot cutover |
| ARC-OQ-009 | Select the payment provider and confirm hosted mandate and reconciliation capabilities, provider API profiles, exact REST and job contracts, idempotency mechanisms, and worker/reconciliation cadence. Interface names in Section 8 are provisional (assumption). | Finance and Engineering | Open | TBD before integration implementation |
| ARC-OQ-010 | Specify later-phase commission and automation behavior and remaining lead lifecycle transitions; personal training session source and attendance marking and correction rights; feedback fields, timing and edit/withdrawal; eligibility of manual visits and treatment of corrected source records (PRD OQ-008, OQ-010, OQ-011, OQ-012). | Product, Finance, and Branch Operations | Open | TBD before later-phase specifications |
| ARC-OQ-011 | Confirm telemetry platform, alert thresholds, escalation owners, and operating runbooks; verify logs preserve privacy and audit restrictions. | Platform, Security, and Operations | Open | TBD before production readiness review |
| ARC-OQ-012 | Select the broker and validate durable publish confirmation and zone tolerance. Define the event catalog, subscribers, routing, and schema compatibility rules before integration. Approve relay and consumer retry budgets, outbox and broker retention, deduplication and replay windows, storage and lag thresholds, and dead-letter and regional recovery procedures before production readiness. | Engineering, Platform, and Security | Open | Before event integration and production readiness, respectively |
| ARC-OQ-013 | Define the authoritative class completion rule, the allowed first-mark window including first marks after completion by trainers and front-desk staff, and how to display the attendance rate when no non-cancelled bookings for completed classes are in scope (PRD OQ-014). | Product and Branch Operations | Open | Before booked-class attendance and reporting acceptance |
| ARC-OQ-014 | Approve follow-up activity types and outcomes, who can correct activity history, and how conversion handles reversed, incorrectly linked, or cross-branch purchases and cohorts with no leads (PRD OQ-015). | Product, Finance, and Branch Operations | Open | Before later-phase lead management specification |
| ARC-OQ-015 | Approve the sanitized error summary field allowlist and correlation lookup retention (PRD OQ-016). | Product, Security, and Engineering | Open | Before Developer diagnostics acceptance |

## 18. Feature Mapping

Later-phase rows map to architectural extension points, not to committed implementations or new launch interfaces.

| Feature | Relevant Components | Decision IDs | Interface IDs | Security IDs |
|---|---|---|---|---|
| FEAT-001 | COMP-001, COMP-003, COMP-004, COMP-006 | ARD-DEC-001, ARD-DEC-002, ARD-DEC-003 | ARD-API-001, ARD-API-006 | ARD-SEC-001 |
| FEAT-002 | COMP-001, COMP-003, COMP-004, COMP-005, COMP-006 | ARD-DEC-002, ARD-DEC-004 | ARD-API-001, ARD-API-002, ARD-API-003 | ARD-SEC-001, ARD-SEC-002 |
| FEAT-003 | COMP-001, COMP-002, COMP-003, COMP-004, COMP-005, COMP-006 | ARD-DEC-001, ARD-DEC-002, ARD-DEC-003, ARD-DEC-011 | ARD-API-001, ARD-API-003, ARD-API-006 | ARD-SEC-001 |
| FEAT-004 | COMP-001, COMP-002, COMP-004, COMP-006 | ARD-DEC-001, ARD-DEC-002, ARD-DEC-008 | ARD-API-001 | ARD-SEC-001 |
| FEAT-005 | COMP-001, COMP-003, COMP-004, COMP-005, COMP-006 | ARD-DEC-002, ARD-DEC-004, ARD-DEC-006 | ARD-API-001, ARD-API-003, ARD-API-004 | ARD-SEC-001, ARD-SEC-002 |
| FEAT-006 | COMP-003, COMP-004, COMP-005, COMP-006 | ARD-DEC-003, ARD-DEC-005, ARD-DEC-008, ARD-DEC-011 | ARD-API-001, ARD-API-003, ARD-API-006 | ARD-SEC-001, ARD-SEC-003 |
| FEAT-007 | COMP-006, COMP-007 | ARD-DEC-007, ARD-DEC-009 | ARD-API-005 | ARD-SEC-002, ARD-SEC-003 |
| FEAT-008 | COMP-003, COMP-004, COMP-006 | ARD-DEC-001, ARD-DEC-002, ARD-DEC-003 | ARD-API-001 | ARD-SEC-001 |
| FEAT-009 | COMP-002, COMP-003, COMP-004, COMP-006 | ARD-DEC-001, ARD-DEC-002, ARD-DEC-003, ARD-DEC-012 | ARD-API-001 | ARD-SEC-001 |
| FEAT-010 | COMP-003, COMP-004, COMP-005, COMP-006 | ARD-DEC-001, ARD-DEC-002 | ARD-API-001, ARD-API-003 | ARD-SEC-001, ARD-SEC-003 |
| FEAT-011 | COMP-001, COMP-002, COMP-003, COMP-004, COMP-006 | ARD-DEC-001, ARD-DEC-002, ARD-DEC-003, ARD-DEC-011 | ARD-API-001 | ARD-SEC-001, ARD-SEC-002, ARD-SEC-003 |
| FEAT-012 | COMP-003, COMP-004, COMP-009 | ARD-DEC-003, ARD-DEC-013 | ARD-API-006, ARD-API-008 | ARD-SEC-005 |

The transactional outbox is a shared integration capability (COMP-004, COMP-005, COMP-006, COMP-008; ARD-DEC-010, ARD-API-007, ARD-SEC-004). Feature-specific event and subscriber bindings are TBD (ARC-OQ-012).

## 19. Approval

| Role | Name | Decision | Date |
|---|---|---|---|
| Solution Architect | TBD (ARC-OQ-001) | Pending | TBD (ARC-OQ-001) |
| Security Reviewer | TBD (ARC-OQ-001) | Pending | TBD (ARC-OQ-001) |
| Engineering Lead | TBD (ARC-OQ-001) | Pending | TBD (ARC-OQ-001) |