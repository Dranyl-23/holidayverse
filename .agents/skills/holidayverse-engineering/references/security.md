# Security and Privacy Reference

## Threat model

Consider:
- Spam and automated submissions
- Abusive or illegal user-generated content
- Malicious file uploads
- Broken access control
- Private wish/time-capsule disclosure
- Admin account compromise
- Injection and XSS
- Secret leakage
- Denial-of-service and resource exhaustion

## Controls

- Server-side validation and authorization
- Rate limits and challenge verification when risk warrants
- Output encoding and safe rendering
- Upload MIME/content validation, size limits, scanning where available, and non-executable storage
- Secure session and CSRF configuration
- HTTPS and secure headers
- Admin roles and audit logs
- Least-privilege database and filesystem access
- Dependency review and patching
- Data minimization and retention/deletion procedures

## Privacy rules

Exploration must not require registration. Collect only data needed for the feature. Private content must be protected server-side, not merely hidden in the UI. Avoid exposing visitor identifiers or private records in public APIs.

## Release gate

No unresolved critical or high-severity security issue may be accepted without explicit documented risk approval from the project owner.
