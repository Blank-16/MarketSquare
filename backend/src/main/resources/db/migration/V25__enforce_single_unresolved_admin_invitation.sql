CREATE UNIQUE INDEX uk_admin_invitations_unresolved_email
    ON admin_invitations (lower(email))
    WHERE accepted_at IS NULL AND revoked_at IS NULL;
