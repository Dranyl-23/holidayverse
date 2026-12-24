# Deployment and Operations Reference

## Before release

- Confirm production environment variables and secrets.
- Configure HTTPS, reverse proxy, and API routing.
- Build frontend assets.
- Run migrations using a reviewed deployment procedure.
- Configure storage permissions.
- Configure backups and verify restoration.
- Configure logs, health checks, and monitoring.
- Confirm admin access and public workflows.
- Prepare rollback steps.

## After release

- Test world loading and asset delivery.
- Test API endpoints and visitor submissions.
- Test moderation and admin authorization.
- Inspect server and browser logs.
- Check database health and backup completion.
- Monitor performance and error rates.
- Document incidents and corrective actions.

Never treat a successful deployment command as proof that production is healthy.
