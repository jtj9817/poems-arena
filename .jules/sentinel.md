## 2026-04-06 - [Added Rate Limiter]
**Vulnerability:** Missing rate limiting on sensitive API endpoints.
**Learning:** Found that the main API routing was lacking a fundamental rate limit defense which could expose it to DoS or brute force.
**Prevention:** Added a basic in-memory rate limiting middleware in the API entry point `apps/api/src/index.ts` to limit requests to 100 per minute per IP.