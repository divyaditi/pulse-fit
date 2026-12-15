Feature: FEAT-000 Platform Foundation

  @FEAT-000 @FAC-001
  Scenario: Preview shell starts against the minimal API health contract
    Given the FastAPI service is running in the preview environment
    And the React web preview is started with the project development command
    When an operator opens the management, desk, and member preview entry points
    Then each entry point loads from the same web preview service
    And the preview confirms platform availability using the backend health response
    And the health response contains only the minimal service status

  @FEAT-000 @FAC-001
  Scenario: App packages keep the agreed service boundaries during build evidence
    Given release evidence exists for the management portal, desk app, member preview, member mobile package, API, and worker
    When the build evidence is reviewed for the platform foundation
    Then every app package is built or started from its own application root
    And the web and mobile clients call the FastAPI boundary instead of direct database, worker, or broker controls
    And the worker uses the database and broker boundaries without exposing product routes

  @FEAT-000 @FAC-002
  Scenario: In-scope authenticated branch staff receive protected data
    Given a front-desk staff member has a valid staff identity, required grants, and assignment to the Downtown branch
    When the staff member requests a protected Downtown branch roster
    Then the request succeeds
    And the response includes only roster data within the staff member's branch scope

  @FEAT-000 @FAC-002
  Scenario: Missing credentials do not expose protected data
    Given a request has no platform credential
    When the request asks for a protected Downtown branch roster
    Then the platform rejects the request as unauthenticated
    And the response contains no member, payment, roster, or operational records

  @FEAT-000 @FAC-002
  Scenario: Invalid credentials do not expose protected data
    Given a request presents a credential that cannot be verified by the platform
    When the request asks for a protected Downtown branch roster
    Then the platform rejects the request as unauthenticated
    And the response contains no member, payment, roster, or operational records

  @FEAT-000 @FAC-002
  Scenario: Out-of-scope grants do not expose protected data
    Given a trainer has a valid staff identity and grants limited to the Uptown branch
    When the trainer requests a protected Downtown branch roster
    Then the platform rejects the request as out of scope
    And the response contains no member, payment, roster, or operational records

  @FEAT-000 @FAC-002
  Scenario: Valid identity without the required grant does not expose protected data
    Given a member has a valid member identity but no staff roster grant
    When the member requests a protected branch roster
    Then the platform rejects the request as forbidden
    And the response contains no member, payment, roster, or operational records

  @FEAT-000 @FAC-003
  Scenario: Rolled-back domain writes leave no follow-up work
    Given a domain command is attempted inside a database transaction
    When the transaction rolls back before commit
    Then the business change is not visible
    And no internal job is due for the rolled-back command
    And no domain event is available for relay publishing

  @FEAT-000 @FAC-003
  Scenario: Committed commands and due jobs continue while the broker is unavailable
    Given the broker is temporarily unavailable
    And a domain command commits with an internal job and a domain event
    When the worker claims due internal jobs
    Then the due job completes independently of broker availability
    And the committed event remains pending for relay publishing
    And the API command result is not changed by the broker interruption

  @FEAT-000 @FAC-003
  Scenario: Relay recovery publishes committed events without duplicate subscriber effects
    Given the broker has recovered after a relay interruption
    And a committed domain event still has its original event identity
    And the subscriber has already recorded its local effect for that event
    When the relay publishes the committed event again
    Then the broker accepts the event using the original event identity
    And the subscriber acknowledges the delivery without applying a second local effect

  @FEAT-000 @FAC-004
  Scenario: Expired claims recover without exposing protected data during refresh
    Given a staff request has an expired access claim and a valid refresh path
    When the staff member repeats the protected request after claim recovery
    Then the platform verifies the current identity and grants before returning data
    And the final successful response contains only data within the staff member's current branch scope
    And the expired claim response contains no protected data

  @FEAT-000 @FAC-004
  Scenario: Stale messages cannot move business state backward
    Given a projection has already recorded a newer version of a branch event
    When an older delivery for the same business record arrives later
    Then the subscriber acknowledges the stale delivery
    And the projection keeps the newer state
    And the stale delivery is recorded as ignored evidence

  @FEAT-000 @FAC-004
  Scenario: Exhausted failures remain visible for authorized replay
    Given a domain event has exhausted its retry attempts without a successful subscriber effect
    When an authorized operator opens replay evidence for the failed event
    Then the failed event remains visible with its original event identity
    And replay uses the original event identity rather than creating a replacement event
    And unauthorized users cannot view or replay the failed event

  @FEAT-000 @FAC-005
  Scenario: Release evidence satisfies quality, coverage, SBOM, and security gates
    Given release evidence has been collected for the frontend apps, backend API, worker, and member mobile package
    When the release gate is reviewed
    Then all required builds, lint checks, type checks, and tests have passed
    And backend line coverage is at least eighty percent
    And an SBOM is present for each deployable artifact
    And no unresolved High or Critical dependency or artifact finding remains

  @FEAT-000 @FAC-006
  Scenario: Staging zone loss continues without database backup restore
    Given the staging platform is deployed across availability zones in the approved region
    When one availability zone is removed from service during the failover exercise
    Then API health remains accepted without restoring a backup
    And worker job claiming continues without restoring a backup
    And PostgreSQL remains accepted without restoring a backup
    And the durable broker remains accepted without restoring a backup

  @FEAT-000 @FAC-006
  Scenario: Regional restore rehearsal reconciles external effects
    Given the staging regional restore rehearsal starts from an approved backup
    And external payment, notification, broker, and identity effects are preserved as evidence
    When the restored environment is compared with provider and broker truth
    Then missing accepted external effects are reconciled before normal writes resume
    And replay uses original stable identities for jobs, provider effects, broker events, and subscriber receipts
    And measured recovery objectives and follow-up owners are recorded
