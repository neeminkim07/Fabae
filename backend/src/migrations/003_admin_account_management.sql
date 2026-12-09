ALTER TABLE admin_audit_logs DROP CONSTRAINT IF EXISTS admin_audit_logs_action_check;
ALTER TABLE admin_audit_logs ADD CONSTRAINT admin_audit_logs_action_check
  CHECK (action IN (
    'report_resolved', 'report_dismissed', 'message_hidden',
    'account_locked', 'account_unlocked', 'account_created',
    'account_updated', 'account_deleted'
  ));
