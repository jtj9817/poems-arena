## 2026-04-06 - [Added Rate Limiter]
**Vulnerability:** Missing rate limiting on sensitive API endpoints.
**Learning:** Found that the main API routing was lacking a fundamental rate limit defense which could expose it to DoS or brute force.
**Prevention:** Added a basic in-memory rate limiting middleware in the API entry point `apps/api/src/index.ts` to limit requests to 100 per minute per IP.
## 2026-06-25 - [Add CSRF Protection]
**Vulnerability:** Missing Cross-Site Request Forgery (CSRF) protection on the API.
**Learning:** Found that the API (which uses Hono) handled CORS and basic headers but was missing `hono/csrf` middleware. This could leave state-changing endpoints, like `POST /api/v1/votes`, vulnerable if accessed via a compromised client.
**Prevention:** Ensured `csrf` middleware from `hono/csrf` is applied globally to reject cross-origin requests that don't match our allowed frontend origin list.
