-- Identity and audit foundation.
CREATE TABLE IF NOT EXISTS member_identity (
    member_id TEXT PRIMARY KEY,
    subject TEXT NOT NULL UNIQUE,
    issuer TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS staff_identity (
    staff_id TEXT PRIMARY KEY,
    subject TEXT NOT NULL UNIQUE,
    issuer TEXT NOT NULL,
    mfa_required INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS staff_branch_grant (
    grant_id TEXT PRIMARY KEY,
    staff_id TEXT NOT NULL REFERENCES staff_identity(staff_id),
    branch_id TEXT NOT NULL,
    role TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revoked_at TEXT,
    UNIQUE (staff_id, branch_id, role)
);

CREATE TABLE IF NOT EXISTS audit_event (
    audit_event_id TEXT PRIMARY KEY,
    actor_id TEXT NOT NULL,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE OR REPLACE FUNCTION reject_audit_event_mutation()
RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'audit_event is append-only';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS audit_event_no_update ON audit_event;
CREATE TRIGGER audit_event_no_update
BEFORE UPDATE ON audit_event
FOR EACH ROW
EXECUTE FUNCTION reject_audit_event_mutation();

DROP TRIGGER IF EXISTS audit_event_no_delete ON audit_event;
CREATE TRIGGER audit_event_no_delete
BEFORE DELETE ON audit_event
FOR EACH ROW
EXECUTE FUNCTION reject_audit_event_mutation();
