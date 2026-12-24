# Laravel Backend Engineering Reference

## API standards

Use consistent JSON response shapes, validation errors, pagination, and appropriate HTTP status codes. Version routes if future breaking changes are anticipated.

## Data integrity

Use foreign keys, unique constraints where appropriate, transactions for multi-step writes, indexes for actual query patterns, and explicit retention rules.

## Authorization

Use policies or gates for administrative and private records. Never trust IDs, roles, approval status, ownership, or visibility supplied by a client.

## Public submissions

Validate length, content, visibility, and allowed fields. Apply rate limits and abuse detection. Public content must remain pending until approved where moderation is required.

## Operational standards

Use queues for work that should not block a request, structured logs, safe exception handling, backups, and tested restore procedures. Avoid N+1 queries and unbounded collection responses.
