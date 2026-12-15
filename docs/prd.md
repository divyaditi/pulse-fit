# Product Requirements Document (PRD)

## Document Metadata

- **Product/Application:** Gym Management Platform
- **Document ID:** PRD-GYM
- **Version:** TBD
- **Status:** Draft
- **Owner:** TBD
- **Contributors:** TBD
- **Last Updated:** TBD

---

## 1. Executive Summary

Replace fragmented gym tools with one platform for a mid-market, multi-branch operator. The Member Mobile App gives members self-service payment, booking, and QR check-in. The Front-Desk/Trainer App supports branch operations, trainer schedules, and booked-class attendance marking. The Management Portal gives head office and branch managers a shared operational view, including class attendance metrics, with access scoped to their roles.

The first production rollout covers core workflows across all three apps. Trainer commissions, lead management, broader business automation, and private member feedback and ratings follow in a later phase. The primary measure of value is less staff time spent on weekly payment reconciliation per branch.

## 2. Problem Statement

Fragmented tools create duplicate entry, manual reconciliation, and inconsistent branch reporting. Front-desk and branch teams repeat work to maintain member and payment records, while head office has to reconcile branch figures before it can use them. The operator identified this manual work as the reason to replace the existing tools; the reconciliation-time baseline has not yet been measured.

## 3. Product Vision

Members and staff work from the same membership, payment, and booking records. A plan's branch rules apply consistently to bookings and check-ins, and head office can see what is happening across branches without assembling separate reports. Once those workflows are proven, the platform also supports trainer commissions, lead management, and routine business automation.

## 4. Goals and Success Measures

### 4.1 Goals

- Reduce weekly payment reconciliation effort without losing visibility into payments, refunds, or outstanding balances.
- Give members a single place to renew, pay online, book classes, and present a QR code for entry.
- Apply membership eligibility consistently across branches while keeping staff access within assigned responsibilities.
- Give branch managers and head office timely reports from the same operational records.

### 4.2 Success Measures

| ID | Measure | Baseline | Target | Measurement Method |
|---|---|---|---|---|
| KPI-001 | Staff time spent on weekly payment reconciliation per branch | TBD before migration (OQ-001) | TBD from pilot results before wider rollout (OQ-001) | Track staff time by branch before migration and during the pilot. Use the same definition of reconciliation work in both periods, including payment matching, refunds, and exception handling. Compare each pilot branch against its own baseline. |

## 5. Scope

### 5.1 In Scope

- **First rollout:** Member Mobile App, Front-Desk/Trainer App, and Management Portal; memberships, renewals, online payments, class bookings, booked-class attendance marking, QR check-ins, trainer schedules, customer notifications (including membership expiry reminders), multi-branch access controls, and near-real-time reporting (including class attendance metrics). The Management Portal also includes a Developer role for read-only live troubleshooting without access to member or payment records.
- **Cutover:** Replace legacy tools and migrate active member profiles and terms, upcoming bookings and trainer schedules, and outstanding balances. Preserve historical records in a separate read-only archive.
- **Later phase:** Trainer commissions, lead management (including status updates, follow-up tracking, and conversion reporting), broader business automation, and private member feedback and ratings for classes, personal training sessions, and facilities. The feedback feature reuses booked-class attendance recorded at launch and includes staff recording of attendance for specific personal training sessions. These remain product requirements but are not first-rollout acceptance gates.

### 5.2 Out of Scope

- Ongoing integrations with the legacy tools being replaced, or migration of archived history into the live platform.
- Carryover of legacy recurring payment authorizations, or issuing refunds from the Management Portal at launch.
- Class waitlists, offline QR verification, and access grace periods after a failed renewal and the end of the paid term.
- Multi-country or multi-currency support in the first rollout.

## 6. Personas and Users

### PERSONA-001 — Member

- **Description:** Gym customer using the Member Mobile App.
- **Primary Need:** Manage membership and payments, book eligible classes, and check in. In the later phase, privately rate and give feedback on attended sessions and facility visits.
- **Key Pain Point:** Membership, booking, and entry depend on records maintained across separate tools.

### PERSONA-002 — Front-Desk Staff

- **Description:** Staff serving members at assigned branches through the Front-Desk/Trainer App.
- **Primary Need:** Verify entry, assist members, handle check-in exceptions, and mark booked-class attendance at assigned branches. In the later phase, update leads and track follow-ups at assigned branches.
- **Key Pain Point:** Fragmented records create duplicate work and reconciliation effort.

### PERSONA-003 — Trainer

- **Description:** Staff delivering classes and using the Front-Desk/Trainer App.
- **Primary Need:** See their own schedule and assigned class rosters, and mark attendance on those rosters.
- **Key Pain Point:** Schedules and bookings held in separate tools can be harder to reconcile (assumption; OQ-009).

### PERSONA-004 — Branch Manager

- **Description:** Manager responsible for operations within assigned branches.
- **Primary Need:** Manage branch operations and review membership, payment, booking, check-in, and class attendance activity. Mark booked-class attendance and correct marks after class completion within assigned branches. In the later phase, review private member feedback for assigned branches, update leads and track follow-ups, and monitor lead conversion for assigned branches.
- **Key Pain Point:** Manual reconciliation and inconsistent reporting consume staff time.

### PERSONA-005 — Head-Office Management

- **Description:** Staff responsible for centralized operations across all branches.
- **Primary Need:** Manage branch settings and compare operational and financial activity across locations, including class attendance. Mark booked-class attendance and correct marks after class completion across branches. In the later phase, review private member feedback across branches, update leads and track follow-ups, and monitor lead conversion across branches.
- **Key Pain Point:** Inconsistent branch reports make it harder to get a reliable consolidated view.

### PERSONA-006 — Developer

- **Description:** Technical user authorized to troubleshoot the live platform through the Management Portal.
- **Primary Need:** View service health, aggregate error rates, and job and event backlog counts, and look up sanitized error summaries by correlation ID without access to member or payment records.

## 7. Assumptions and Dependencies

### Assumptions

- ASM-001 — Legacy exports can be mapped to live records without losing links among members, balances, bookings, schedules, and branches (assumption; validate in a trial migration, OQ-007).
- ASM-002 — Pilot branches can measure reconciliation work consistently before and after migration (assumption; validate with Operations, OQ-001).

### Dependencies

- DEP-001 — A payment provider that supports online payment, fresh recurring authorization, and synchronization of provider-confirmed payments and refunds.
- DEP-002 — Access to legacy exports and a read-only historical archive; branch staff available to verify migrated records.
- DEP-003 — Front-desk devices capable of scanning member QR codes, branch connectivity for live verification, and a branch procedure for manual fallback.
- DEP-004 — A notification delivery mechanism and verified local payment and privacy requirements before launch (OQ-003, OQ-004).
- DEP-005 — Later-phase feedback eligibility depends on identifiable class and personal training session records, recorded class attendance from the first rollout, staff-recorded personal training attendance from the later phase, and recorded facility check-ins. How personal training session records are made available remains open (OQ-010).

## 8. Functional Requirements

### PRD-FR-001 — Membership Plans and Branch Eligibility

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-005, PERSONA-004, PERSONA-001

**Requirement**

The system shall let authorized staff manage memberships and configure the branches each plan is valid at. Bookings and QR check-ins shall use the same plan eligibility rules.

**Business Rationale**

Branch access should not depend on which app or staff member checks it.

**Acceptance Criteria**

1. With a paid membership on a plan valid at Branch A but not Branch B, a member can book an available class and complete a valid QR check-in at Branch A. Both actions are denied at Branch B.
2. After an authorized plan change adds Branch B, both workflows permit the same member at Branch B when their other conditions are met.

### PRD-FR-002 — Online Payments and Renewals

- **Priority:** Must
- **Feature:** FEAT-002
- **Persona:** PERSONA-001

**Requirement**

The system shall support manual online renewals and automatic renewal only after the member authorizes payment in the new platform. A failed automatic payment shall not shorten the paid term. After that term ends, the system shall block new bookings and QR check-ins until renewal payment succeeds.

**Acceptance Criteria**

1. A migrated member with a legacy authorization but no new authorization is not charged automatically and can renew manually. A member who authorizes payment in the new platform can renew automatically.
2. After a failed automatic renewal, an otherwise eligible member can book and check in during the paid term. Once it ends, both actions are denied, and the member can still initiate manual payment.
3. When the provider confirms a successful manual or automatic renewal, the paid term updates and eligible booking and check-in resume. A pending or declined payment does not extend the term.

### PRD-FR-003 — Provider Refunds and Payment Reconciliation

- **Priority:** Must
- **Feature:** FEAT-002
- **Persona:** PERSONA-004, PERSONA-005

**Requirement**

The system shall show online payments and confirmed refunds for reconciliation. Authorized staff shall issue refunds in the payment provider dashboard, not in the Management Portal.

**Acceptance Criteria**

1. After an authorized staff member refunds a test payment in the provider dashboard, the confirmed refund appears against the original payment and is reflected in reconciliation totals without manual re-entry.
2. A refund not yet confirmed by the provider does not appear as a confirmed refund. Reprocessing the same confirmation does not double-count it.

### PRD-FR-004 — Class Booking and Capacity

- **Priority:** Must
- **Feature:** FEAT-003
- **Persona:** PERSONA-001

**Requirement**

The system shall let eligible members book and cancel classes, enforce class capacity, and reopen spots after cancellation without a waitlist.

**Acceptance Criteria**

1. When two eligible members request the last available spot at the same time, only one receives a confirmed booking; the other sees that the class is full. The roster does not exceed capacity.
2. After a valid cancellation of a confirmed booking, an eligible member can book the released spot without joining a waitlist.

### PRD-FR-005 — Trainer Schedules and Rosters

- **Priority:** Must
- **Feature:** FEAT-003
- **Persona:** PERSONA-003, PERSONA-004

**Requirement**

The system shall support management of trainer schedules and class assignments by authorized management users and show trainers their own schedules and assigned class rosters.

**Acceptance Criteria**

1. When an authorized manager updates a trainer's scheduled class, the trainer sees the updated assignment in the Front-Desk/Trainer App.
2. After a confirmed booking or cancellation, the assigned trainer sees the resulting roster. A trainer not assigned to that class cannot open its roster.

### PRD-FR-006 — QR Check-In and Manual Fallback

- **Priority:** Must
- **Feature:** FEAT-004
- **Persona:** PERSONA-001, PERSONA-002

**Requirement**

The system shall let members present a QR code and let front-desk staff validate live eligibility at the check-in branch. When connectivity prevents verification, staff shall use a manual fallback log under branch policy and reconcile it after service returns without marking those entries QR-verified.

**Acceptance Criteria**

1. A successful QR scan for an eligible member records a verified check-in at the correct branch. An invalid code or an ineligible membership does not produce a verified check-in.
2. During a simulated outage, the app does not report a scan as verified. After restoration, staff can reconcile an entry from the fallback log and distinguish it from QR-verified attendance.

### PRD-FR-007 — Customer Notifications

- **Priority:** Must
- **Feature:** FEAT-005
- **Persona:** PERSONA-001

**Requirement**

The system shall send customer notifications for configured launch events, including a failed automatic renewal, which shall direct the member to manual payment. Launch notifications also include membership expiry reminders (PRD-FR-016). Other launch triggers, channels, consent rules, and delivery handling are open (OQ-004).

**Acceptance Criteria**

1. A failed automatic renewal triggers a notification for the affected member through the approved launch channel, with instructions to pay manually.
2. A successful automatic renewal does not trigger the failed-renewal notification.

### PRD-FR-008 — Multi-Branch Roles and Permissions

- **Priority:** Must
- **Feature:** FEAT-006
- **Persona:** PERSONA-002, PERSONA-003, PERSONA-004, PERSONA-005

**Requirement**

The system shall let head office manage all branches, restrict branch managers and front-desk staff to assigned branches, and limit trainers to their own schedules and assigned class rosters. Booked-class attendance marking and corrections shall follow the role and scope rules in PRD-FR-017. The detailed within-branch permissions are open (OQ-006).

**Acceptance Criteria**

1. A head-office user can view and manage records for Branch A and Branch B. A manager or front-desk user assigned only to Branch A cannot view or change Branch B records by navigating directly to them.
2. A trainer can open their own schedule and assigned roster but is denied access to another trainer's schedule and an unassigned roster.

### PRD-FR-009 — Branch and Consolidated Reporting

- **Priority:** Must
- **Feature:** FEAT-006
- **Persona:** PERSONA-004, PERSONA-005

**Requirement**

The system shall provide near-real-time Management Portal dashboards for memberships and renewals, payments and refunds, bookings, and check-ins, with branch and consolidated views scoped to the viewer's role. Dashboards shall show when the displayed data was last updated.

The system shall also report booked, attended, no-show, and unmarked counts and class attendance rates in per-class, branch, and consolidated views, scoped to the viewer's role. The booked count for these attendance metrics shall count non-cancelled bookings, and each such booking shall count once as attended, no-show, or unmarked. The attendance rate shall divide attended bookings by all non-cancelled bookings for completed classes in the selected view, including unmarked bookings in the denominator. Reports shall reflect saved attendance corrections under the same freshness requirement as other launch dashboard metrics.

**Acceptance Criteria**

1. With known activity in two branches, each branch view shows only that branch's in-scope activity; the head-office consolidated view matches the source records across both without double-counting.
2. After a source change is reflected, the dashboard displays a corresponding last-updated time. In a test where reporting ingestion stops, refreshing the page does not advance that time as if fresh data had arrived.
3. Given one completed class with three non-cancelled bookings (one attended, one explicitly marked no-show, and one unmarked) and one cancelled booking, its report shows three booked, one attended, one no-show, one unmarked, and an attendance rate of one out of three. An upcoming class does not affect the attendance rate.
4. Given that completed class at Branch A and a completed class at Branch B with one non-cancelled, attended booking, a manager assigned only to Branch A sees the Branch A result, while head office sees a consolidated rate of two out of four, calculated from booking totals rather than averaging branch percentages. When an authorized manager corrects the Branch A no-show to attended, the affected views update within the approved reporting freshness threshold without increasing the booked count.

### PRD-FR-010 — Legacy Migration and Archive

- **Priority:** Must
- **Feature:** FEAT-007
- **Persona:** PERSONA-004, PERSONA-005

**Requirement**

The system shall support migration of active profiles and membership terms, upcoming bookings and trainer schedules, and outstanding balances. Historical records shall remain in a separate read-only archive. Legacy payment authorizations shall not carry over.

**Acceptance Criteria**

1. A trial migration reconciles counts and outstanding-balance totals against approved legacy exports. Sampled bookings and schedules resolve to the correct members, trainers, and branches. Unresolved discrepancies are identified for cutover review.
2. An authorized reviewer can retrieve historical records from the archive but cannot change them. The live platform can run normal workflows without a connection to the replaced tools.
3. A migrated member's active term remains available without importing authorization to charge the member automatically.

### PRD-FR-011 — Trainer Commission Management

- **Priority:** Must (later phase)
- **Feature:** FEAT-008
- **Persona:** PERSONA-005

**Requirement**

The system shall support trainer commission management under the approved commission rules (OQ-008).

**Acceptance Criteria**

1. Given eligible and ineligible sample activity under the approved rules, commission results match the expected amounts and exclude activity deemed ineligible.

### PRD-FR-012 — Lead Management

- **Priority:** Must (later phase)
- **Feature:** FEAT-009
- **Persona:** PERSONA-002, PERSONA-004, PERSONA-005

**Requirement**

The system shall let authorized staff record and retrieve leads and update their status using New, Contacted, Converted, and Lost. Front-desk staff and branch managers shall be able to update leads and track follow-ups only at assigned branches; head office shall be able to do so across all branches. Staff shall be able to log completed contact attempts against a lead with the activity type, date, staff member, and outcome, and set or update the lead's next follow-up due date.

An authorized staff member shall mark a lead Converted manually and link it to a confirmed membership purchase. An authorized staff member shall be able to reopen a Lost lead as Contacted without creating a new lead or losing its follow-up history. Remaining lifecycle rules are open (OQ-008).

**Acceptance Criteria**

1. An authorized user can record a test lead, retrieve it, and apply an approved transition using the four defined statuses. The resulting status persists.
2. An in-scope front-desk user or branch manager can update a lead's status, log a completed contact attempt, and set or change its next follow-up due date. On reopening the lead, the saved activity shows its type, date, staff member, and outcome, and the current due date is visible separately from the completed activity history.
3. Front-desk staff and branch managers assigned only to Branch A cannot view or change Branch B leads or their follow-up records, including by direct request. A head-office user can update leads and follow-ups in both branches.
4. A conversion attempt without a linked confirmed membership purchase is rejected and leaves the previous status unchanged. When authorized staff mark the lead Converted with a confirmed purchase, the new status and purchase link persist. Confirming a purchase alone does not change the lead status.
5. When authorized staff reopen a Lost lead, its status becomes Contacted on the same record. Its original creation date and completed follow-up history remain intact, and no duplicate lead is created.

### PRD-FR-013 — Business Operations Automation

- **Priority:** Must (later phase)
- **Feature:** FEAT-010
- **Persona:** PERSONA-004, PERSONA-005

**Requirement**

The system shall automate the business workflows approved for the later phase (OQ-008).

**Acceptance Criteria**

1. For each approved workflow, a qualifying test event produces its expected action without staff initiation, and a non-qualifying test event does not produce that action.

### PRD-FR-014 — Personal Training Attendance for Feedback Eligibility

- **Priority:** Must (later phase)
- **Feature:** FEAT-011
- **Persona:** PERSONA-001; authorized staff roles TBD (OQ-010)

**Requirement**

The system shall let authorized staff mark a member as attended for a specific personal training session. A booking or a general facility check-in shall not count as personal training attendance. For class feedback, the system shall use attendance recorded for the specific class under PRD-FR-017.

**Acceptance Criteria**

1. When authorized staff mark a member as attended for a specific personal training session, the saved attendance applies to that member and session only. It does not mark another member or a different session as attended.
2. A user without permission to record personal training attendance cannot create an attendance record. Given only a booking or a general facility check-in, no personal training attendance is recorded.
3. When later-phase class feedback is available, a member whose booking is marked attended under PRD-FR-017 can use that record to establish eligibility for the specific class without staff recording attendance again.

### PRD-FR-015 — Private Member Feedback and Ratings

- **Priority:** Must (later phase)
- **Feature:** FEAT-011
- **Persona:** PERSONA-001, PERSONA-004, PERSONA-005

**Requirement**

The system shall allow members to submit a rating and written feedback for a class, personal training session, or facility. A member must have staff-recorded attendance for the specific class or personal training session, or a recorded check-in at the facility being reviewed. The system shall allow one submission per attended session and one per facility check-in for that member. Only the submitting member, head office, and managers of the relevant branch shall be able to see the submission.

**Acceptance Criteria**

1. Given staff-recorded attendance for a class and a personal training session, a member can submit and later view a rating and written feedback for each session. A booking or a general facility check-in without staff-recorded attendance does not let the member submit session feedback.
2. Given a recorded check-in at Branch A, the member can submit a facility rating and written feedback for that visit. Without a recorded check-in at Branch B, the member cannot review that facility.
3. After a submission is saved, another attempt using the same attendance or check-in record is rejected without creating a second submission. A separate attended session or a separate eligible check-in at the same facility allows a new submission.
4. The submitting member, head office, and managers assigned to the relevant branch can retrieve the rating and written feedback. Other members, managers outside that branch, front-desk staff, and trainers acting in their trainer role cannot retrieve either, including by navigating directly to the submission.

### PRD-FR-016 — Membership Expiry Reminders

- **Priority:** Must
- **Feature:** FEAT-005
- **Persona:** PERSONA-001, PERSONA-005

**Requirement**

The system shall let head office configure one schedule for all branches, specifying how many days before membership expiry to send each reminder. At the scheduled times, the system shall notify members with active memberships who need to renew manually. Members with automatic renewal enabled shall not receive pre-expiry reminders; the existing failed-renewal notification still applies if their payment fails. Schedule changes shall apply to future reminder times for all active memberships, without sending reminders for times that have already passed. Reminders shall use the approved launch notification channels and consent rules, with no separate reminder channel setting (OQ-004).

**Business Rationale**

Give members who renew manually time to act before their membership expires, with the goal of improving renewal rates.

**Acceptance Criteria**

1. After head office saves a schedule, eligible members at two different branches receive reminders at the configured lead times before their respective memberships expire. A branch manager cannot change the shared schedule or set a branch override.
2. A member with automatic renewal enabled receives no pre-expiry reminder at a configured reminder time. If the automatic renewal payment fails, the member receives the existing failed-renewal notification under PRD-FR-007.
3. When head office changes the schedule while memberships are active, future reminders follow the new schedule without waiting for a new term. A future reminder removed by the change is not sent, and a newly configured reminder whose time has already passed is not sent retroactively.
4. If a manual renewal is confirmed before a reminder is due for the previous expiry date, the reminder for that date is not sent. Future reminders are evaluated against the updated expiry date.
5. At the scheduled time, an otherwise eligible member receives a reminder only through an approved launch channel permitted by the applicable consent rules. If no approved channel is permitted for that member, no reminder is sent. Head office does not configure a separate reminder channel.

### PRD-FR-017 — Booked-Class Attendance

- **Priority:** Must
- **Feature:** FEAT-003
- **Persona:** PERSONA-002, PERSONA-003, PERSONA-004, PERSONA-005

**Requirement**

The system shall let authorized trainers and staff mark a member's non-cancelled booking on a specific class roster as attended or no-show. Trainers may mark only their assigned classes, front-desk staff and branch managers only classes at their assigned branches, and head office classes across branches. A booking without an explicit mark shall remain unmarked, including after class completion. A booking or facility check-in alone shall not count as class attendance. After class completion, only managers assigned to the relevant branch and head office may correct an existing attendance mark.

**Business Rationale**

Distinguish recorded attendance and confirmed no-shows from bookings that staff have not yet marked, so managers can interpret class attendance reports accurately.

**Acceptance Criteria**

1. An assigned trainer, front-desk staff member or manager at the class branch, and head-office user can each save a mark for a non-cancelled booking in scope. The saved mark appears against that booking only; it does not change attendance for another member or another occurrence of the same class.
2. An unassigned trainer, staff member or manager outside the class branch, or member cannot mark attendance by submitting a direct request. An otherwise authorized user cannot mark a cancelled booking or a member without a booking for that class.
3. When a class with unmarked bookings is completed, those bookings remain unmarked, including for members with a facility check-in. When an authorized user explicitly saves a no-show for a booking, it is recorded as a no-show instead of unmarked.
4. After class completion, a manager of the relevant branch or a head-office user can change an existing mark. The assigned trainer, front-desk staff, and managers outside the relevant branch cannot change it. A denied attempt leaves the saved mark unchanged.

### PRD-FR-018 — Lead Conversion Reporting

- **Priority:** Must (later phase)
- **Feature:** FEAT-009
- **Persona:** PERSONA-004, PERSONA-005

**Requirement**

The Management Portal shall report lead conversion progress for a selected date range. Reports shall include leads created in that range and count each lead once under its current status: New, Contacted, Converted, or Lost. The conversion rate shall divide the number of leads currently Converted by the total number of leads created in that range within the selected report scope. Branch managers shall see only their assigned branches; head office shall be able to view branch results and consolidated results across branches.

**Acceptance Criteria**

1. For a selected range containing four leads, one in each status, the report shows one lead in each status and a conversion rate of 25%. A lead created before the range but converted in it is excluded; an in-range lead converted after the range is counted as Converted if that is its current status.
2. When a Lost lead in the selected range is reopened as Contacted, the report counts it under Contacted rather than Lost without changing the number of leads in the group.
3. When Branch A has one Converted lead out of two and Branch B has one Converted lead out of four in the selected range, a manager assigned only to Branch A sees a rate of one out of two and cannot access Branch B results. Head office can see each branch and a consolidated rate of two out of six, calculated from lead counts rather than by averaging branch rates.

### PRD-FR-019 — Developer Role and Read-Only Diagnostics

- **Priority:** Must
- **Feature:** FEAT-012
- **Persona:** PERSONA-006

**Requirement**

The Management Portal shall provide a Developer role for read-only troubleshooting of the live platform. Developers shall be able to view service health, aggregate error rates, and job and event backlog counts, and search for sanitized error summaries by correlation ID. Diagnostic results shall not expose member or payment data, and the Developer role shall not grant access to member or payment records or permission to run corrective actions or change platform state.

Only designated identity administrators operating outside the Management Portal shall grant or revoke Developer access to the live platform. The Management Portal shall not provide a way to grant or revoke this role.

**Acceptance Criteria**

1. A user with the Developer role can open diagnostics in the Management Portal and view service health, aggregate error rates, and job and event backlog counts.
2. When a test error contains member or payment data in its source details, searching for its correlation ID returns a sanitized summary without that data; the response does not include the unsanitized error. A correlation ID with no matching summary returns a no-results outcome without exposing raw diagnostic data.
3. A user with only the Developer role cannot retrieve a member or payment record, change settings, or retry a job or replay an event, including by direct request. Denied requests disclose no protected records and leave platform state unchanged.
4. A designated identity administrator can grant Developer access outside the Management Portal, after which the assigned user can open diagnostics. Once the grant is revoked, subsequent diagnostics requests are denied. A user without a Developer grant cannot access the diagnostics, including by direct request.
5. No Management Portal role, including head office or Developer, can grant or revoke live Developer access. An identity administrator who is not designated to manage this role cannot grant or revoke it outside the portal.

## 9. Non-Functional Requirements

### PRD-NFR-001 — Data Access Isolation

- **Category:** Security
- **Priority:** Must

**Requirement**

The system shall enforce role, branch, and record access limits wherever protected data is read or changed, not only in app navigation.

**Acceptance Criteria**

1. In cross-role and cross-branch tests, direct read and write requests outside the test user's authorized scope are denied and disclose no protected records. Equivalent authorized requests succeed.

### PRD-NFR-002 — Reporting Freshness

- **Category:** Performance
- **Priority:** Must

**Requirement**

The system shall meet the approved near-real-time reporting freshness threshold under representative branch activity. Maximum lag and load profile: TBD (OQ-002).

**Acceptance Criteria**

1. Under the approved load profile, measure elapsed time from source-event confirmation to dashboard visibility for each launch reporting category. The results meet the approved freshness threshold, and the dashboard shows the last successful update time.

### PRD-NFR-003 — Payment and Member Data Compliance

- **Category:** Compliance
- **Priority:** Must

**Requirement**

The system shall meet applicable launch-market payment and member-data privacy requirements, including the verified rules for renewal authorization and historical record handling. Applicable obligations: TBD (OQ-003).

**Acceptance Criteria**

1. Before production launch, the operator verifies the applicable obligations and records passing evidence for each applicable payment and privacy control.
2. Renewal tests demonstrate that the platform cannot charge a migrated member automatically based solely on a legacy authorization.

## 10. User Journeys

### JOURNEY-001 — Recover From a Failed Renewal

1. An automatic payment fails for a member who authorized payments in the new platform.
2. The member receives a failure notification and retains otherwise eligible access through the paid term.
3. If the term ends first, new bookings and QR check-ins are blocked. The member pays manually, and provider confirmation restores eligible access.

**Related Requirements:** PRD-FR-001, PRD-FR-002, PRD-FR-007, PRD-NFR-003

### JOURNEY-002 — Book a Class and Check In

1. A member selects a class at a branch covered by their plan and books an available spot.
2. The assigned trainer sees the booking on the class roster. The member presents a QR code at the branch.
3. Staff record a live-verified check-in when eligibility is confirmed. If an outage prevents verification, staff follow branch policy and later reconcile the manual entry separately.

**Related Requirements:** PRD-FR-001, PRD-FR-004, PRD-FR-005, PRD-FR-006, PRD-NFR-001

### JOURNEY-003 — Reconcile Branch Payments

1. A branch manager reviews payment and refund activity for an assigned branch.
2. A provider-confirmed refund appears against the original payment without duplicate entry.
3. Head office reviews consolidated totals and checks the last-updated time before using them.

**Related Requirements:** PRD-FR-003, PRD-FR-008, PRD-FR-009, PRD-NFR-001, PRD-NFR-002

### JOURNEY-004 — Submit Private Feedback After a Session or Facility Visit

1. Authorized trainers or staff record attendance for the specific class from its booked roster. For a personal training session, authorized staff record attendance for that session in the later phase. For facility feedback, the member's recorded check-in establishes eligibility instead.
2. The member submits a rating and written feedback for that session or visit. The member cannot submit a second review for the same attendance or check-in.
3. The submitting member, head office, and managers of the relevant branch can view the submission; it is not visible to other users.

**Related Requirements:** PRD-FR-006, PRD-FR-008, PRD-FR-014, PRD-FR-015, PRD-FR-017, PRD-NFR-001

### JOURNEY-005 — Mark and Review Class Attendance

1. An assigned trainer or authorized staff member opens the class roster and marks booked members as attended or explicitly as no-show. Remaining bookings stay unmarked.
2. A branch manager reviews the counts and attendance rate for completed classes in their assigned branches. Head office can also see consolidated results.
3. If a saved mark is wrong after class completion, a manager of the relevant branch or head office corrects it. The affected reports reflect the corrected result.

**Related Requirements:** PRD-FR-005, PRD-FR-008, PRD-FR-009, PRD-FR-017, PRD-NFR-002

### JOURNEY-006 — Follow Up With a Lead and Review Conversion

1. An authorized staff member opens a lead, logs a completed contact attempt, and sets the next follow-up due date.
2. If a Lost lead re-engages, authorized staff reopen the same lead as Contacted and retain its history. If the prospect purchases a membership, authorized staff link the confirmed purchase and mark the lead Converted.
3. A branch manager or head-office user selects a creation date range in the Management Portal and reviews current status counts and conversion rates within their reporting scope.

**Related Requirements:** PRD-FR-012, PRD-FR-018, PRD-NFR-001

### JOURNEY-007 — Investigate a Live Platform Error

1. A developer whose live access was granted by a designated identity administrator opens the Management Portal diagnostics and reviews service health, aggregate error rates, and backlog counts.
2. The developer searches for the reported correlation ID and reads the sanitized error summary if one is available. The lookup does not disclose member or payment data or let the developer change platform state.

**Related Requirements:** PRD-FR-019, PRD-NFR-001

## 11. Feature Breakdown

### FEAT-001 — Membership Management

- **Summary:** Membership records, plan configuration, and shared branch eligibility.
- **Priority:** Must
- **Related Requirements:** PRD-FR-001, PRD-NFR-001
- **Expected Spec File:** `specs/FEAT-001-membership-management.spec.md`

### FEAT-002 — Payments and Renewals

- **Summary:** Online payment, manual and automatic renewal, failed-payment recovery, and refund reconciliation.
- **Priority:** Must
- **Related Requirements:** PRD-FR-002, PRD-FR-003, PRD-NFR-003
- **Expected Spec File:** `specs/FEAT-002-payments-and-renewals.spec.md`

### FEAT-003 — Classes and Trainer Scheduling

- **Summary:** Capacity-controlled bookings, trainer schedules, assigned rosters, and booked-class attendance marking and corrections.
- **Priority:** Must
- **Related Requirements:** PRD-FR-004, PRD-FR-005, PRD-FR-017, PRD-NFR-001
- **Expected Spec File:** `specs/FEAT-003-classes-and-trainer-scheduling.spec.md`

### FEAT-004 — Branch Check-In

- **Summary:** Live QR verification and reconciliation of manual outage entries.
- **Priority:** Must
- **Related Requirements:** PRD-FR-006, PRD-NFR-001
- **Expected Spec File:** `specs/FEAT-004-branch-check-in.spec.md`

### FEAT-005 — Customer Notifications

- **Summary:** Event-driven member messages, including failed-renewal guidance and scheduled membership expiry reminders for manual renewals.
- **Priority:** Must
- **Related Requirements:** PRD-FR-007, PRD-FR-016, PRD-NFR-003
- **Expected Spec File:** `specs/FEAT-005-customer-notifications.spec.md`

### FEAT-006 — Multi-Branch Operations and Reporting

- **Summary:** Branch-scoped access, central management, and near-real-time operational views, including class attendance metrics.
- **Priority:** Must
- **Related Requirements:** PRD-FR-008, PRD-FR-009, PRD-FR-017, PRD-NFR-001, PRD-NFR-002
- **Expected Spec File:** `specs/FEAT-006-multi-branch-operations-and-reporting.spec.md`

### FEAT-007 — Migration and Archive

- **Summary:** Active-record migration, reconciliation, and separate read-only historical access.
- **Priority:** Must
- **Related Requirements:** PRD-FR-010, PRD-NFR-003
- **Expected Spec File:** `specs/FEAT-007-migration-and-archive.spec.md`

### FEAT-008 — Trainer Commissions

- **Summary:** Commission management under approved rules.
- **Priority:** Must (later phase)
- **Related Requirements:** PRD-FR-011
- **Expected Spec File:** `specs/FEAT-008-trainer-commissions.spec.md`

### FEAT-009 — Lead Management

- **Summary:** Lead records, branch-scoped status updates and follow-up tracking, confirmed-purchase links for conversions, and conversion reporting by lead creation date.
- **Priority:** Must (later phase)
- **Related Requirements:** PRD-FR-012, PRD-FR-018, PRD-NFR-001
- **Expected Spec File:** `specs/FEAT-009-lead-management.spec.md`

### FEAT-010 — Business Automation

- **Summary:** Automation of approved routine operations beyond launch workflows.
- **Priority:** Must (later phase)
- **Related Requirements:** PRD-FR-013
- **Expected Spec File:** `specs/FEAT-010-business-automation.spec.md`

### FEAT-011 — Member Feedback and Ratings

- **Summary:** Staff-recorded personal training attendance and private, eligibility-checked member feedback for classes, personal training sessions, and facilities. Class feedback uses booked-class attendance recorded at launch.
- **Priority:** Must (later phase)
- **Related Requirements:** PRD-FR-006, PRD-FR-008, PRD-FR-014, PRD-FR-015, PRD-FR-017, PRD-NFR-001
- **Expected Spec File:** `specs/FEAT-011-member-feedback-and-ratings.spec.md`

### FEAT-012 — Developer Diagnostics

- **Summary:** Read-only Management Portal diagnostics and sanitized error lookup by correlation ID, with live access managed exclusively by designated identity administrators outside the portal.
- **Priority:** Must
- **Related Requirements:** PRD-FR-019, PRD-NFR-001
- **Expected Spec File:** `specs/FEAT-012-developer-diagnostics.spec.md`

## 12. Constraints

- CON-001 — The first rollout supports one country and one currency. Verify applicable local payment and privacy requirements before launch.
- CON-002 — The operator retires the replaced tools without ongoing integrations to them. Historical information remains in a separate read-only archive.
- CON-003 — Automatic renewal requires fresh member authorization in the new platform. Manual renewal remains available without it.
- CON-004 — Neither a deadline nor a budget or delivery capacity is fixed. Use readiness and pilot results to plan wider rollout.

## 13. Risks

Impact and likelihood are initial assessment assumptions, not measured outcomes.

| ID | Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|---|
| RISK-001 | Migrated terms, bookings, or balances differ from legacy records | High | Medium | Run a trial migration, reconcile balances and record counts, and review discrepancies before cutover. |
| RISK-002 | Members miss renewals because prior payment authorization does not carry over | High | Medium | Explain reauthorization before cutover, retain manual renewal, and verify failed-payment notification and recovery in the pilot. |
| RISK-003 | Connectivity loss interrupts entry or makes attendance totals unreliable | Medium | Medium | Train staff on branch fallback and test that manual entries remain distinguishable after reconciliation. |
| RISK-004 | Delayed or duplicate provider events distort reconciliation totals | High | Medium | Test delayed and repeated confirmations and check platform totals against provider-confirmed records during the pilot. |

## 14. Open Questions

Owner roles are proposed; named owners and calendar dates are not set.

| ID | Question | Owner | Status | Decision/Due Date |
|---|---|---|---|---|
| OQ-001 | What are the pre-migration reconciliation baselines and measurement windows, and what reduction will the pilot justify as the rollout target? | Operations | Open | Baseline before migration; target before wider rollout |
| OQ-002 | What freshness threshold, representative load, and branch-attribution rules apply to launch dashboards? | Product and Engineering | Open | Before reporting acceptance |
| OQ-003 | Which country, currency, and payment provider apply, and which payment, privacy, consent, and data retention obligations need evidence? | Finance and Compliance | Open | Before launch; provider selection before payment integration |
| OQ-004 | Which notification channels and events beyond failed renewal and membership expiry reminders are required at launch, and what consent and delivery failure rules apply? | Product and Operations | Open | Before notification acceptance |
| OQ-005 | What booking and cancellation cutoffs apply, what happens to existing reservations after eligibility lapses, and does a refund affect membership access? | Product and Operations | Open | Before launch workflow acceptance |
| OQ-006 | Which staff may make each within-branch change, which devices must be supported, and what are the QR validity and manual reconciliation rules? | Branch Operations and Engineering | Open | Before pilot acceptance |
| OQ-007 | Which branches will pilot the platform, which migration discrepancies block cutover, who may access the archive, and what is the cutover recovery plan? | Operations and Engineering | Open | Before pilot cutover |
| OQ-008 | What commission rules and business automation workflows are in scope for the later phase, and what lead lifecycle transitions remain to be defined beyond the conversion and reopening rules in PRD-FR-012? | Product, Finance, and Operations | Open | Before later-phase feature specification |
| OQ-009 | What trainer scheduling pain should the pilot verify, and which staff and member accessibility needs must be reflected in acceptance tests? | Product and Branch Operations | Open | Before pilot test planning |
| OQ-010 | Which staff roles may record or correct personal training attendance, and how will personal training session records be made available and linked to the relevant branch? | Product and Branch Operations | Open | Before later-phase feedback specification |
| OQ-011 | What rating scale and required fields apply, is there a submission window, and can a member edit or withdraw a submission? | Product and Branch Operations | Open | Before later-phase feedback specification |
| OQ-012 | Do reconciled manual check-ins qualify for facility feedback, and what happens to an existing submission if the attendance or check-in that qualified it is corrected or removed? | Product and Branch Operations | Open | Before later-phase feedback specification |
| OQ-013 | What reminder lead times should head office configure at launch, what send time and time zone apply, and how should the system handle a reminder that cannot be sent at its scheduled time? | Product and Operations | Open | Before notification acceptance |
| OQ-014 | What determines when a class is completed, when may staff first mark a booking attended or no-show, and may trainers or front-desk staff enter a first mark after completion? How should reports display the attendance rate when there are no non-cancelled bookings for completed classes? | Product and Branch Operations | Open | Before booked-class attendance and reporting acceptance |
| OQ-015 | Which follow-up activity types and outcomes are supported, and who may correct logged activities? How should conversion reporting handle a reversed or incorrectly linked purchase, a cross-branch purchase, or a date range with no leads? | Product, Finance, and Branch Operations | Open | Before later-phase lead management specification |
| OQ-016 | Which fields may sanitized error summaries show, and how long should those summaries remain searchable by correlation ID? | Product, Security, and Engineering | Open | Before Developer diagnostics acceptance |

## 15. Release and Rollout Considerations

- **Target Release:** First production rollout of all three apps and core workflows, including booked-class attendance marking and reporting, followed by trainer commissions, lead management, broader automation, personal training attendance, and private member feedback and ratings. No calendar date is committed.
- **Rollout Approach:** Measure the reconciliation baseline, pilot at selected branches, then use readiness evidence and pilot results to set the KPI target and plan expansion. Confirm pilot branches and cutover gates before launch.
- **Migration Considerations:** Trial the import, reconcile active terms, outstanding balances, upcoming bookings, and trainer schedules, and verify access to archived history. Tell members that automatic renewal requires fresh authorization before retiring legacy charging workflows.
- **Training/Support Considerations:** Prepare front-desk staff for live verification and outage reconciliation; trainers for schedules and rosters; and managers for branch permissions, provider refunds, and reporting. Train authorized staff to mark booked-class attendance and managers and head office to correct marks after class completion and interpret attendance metrics. Give members instructions for reauthorization, manual renewal, and check-in.

## 16. Definition of Product Success

The product is successful when:

- Staff time spent on weekly payment reconciliation per branch meets the target set from the pilot, measured against the pre-migration baseline using the same method.
- All Must-priority requirements are accepted for their respective release phases. Later-phase requirements do not block acceptance of the first rollout.
- Required quality, security, and compliance outcomes are evidenced, including report freshness, access isolation, and applicable launch-market obligations.

## 17. Approval

| Role | Name | Decision | Date |
|---|---|---|---|
| Product Owner | TBD | Pending | TBD |
| Business Sponsor | TBD | Pending | TBD |