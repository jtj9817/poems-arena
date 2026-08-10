## 2026-04-06 - [Added Rate Limiter]
**Vulnerability:** Missing rate limiting on sensitive API endpoints.
**Learning:** Found that the main API routing was lacking a fundamental rate limit defense which could expose it to DoS or brute force.
**Prevention:** Added a basic in-memory rate limiting middleware in the API entry point `apps/api/src/index.ts` to limit requests to 100 per minute per IP.
## 2026-08-10 - [Fixed Rate Limiter IP Spoofing & Input Length DoS Risk]
**Vulnerability:** Rate limiter IP could be spoofed using left-most `X-Forwarded-For` value, and voting endpoint lacked input length limits allowing for potential DoS via large strings.
**Learning:** The left-most IP in the `X-Forwarded-For` header can be easily manipulated by clients. Always trust `X-Real-IP` if set by a trusted proxy or extract the right-most value from `X-Forwarded-For` which represents the nearest proxy. Additionally, Zod string validation must always have bounded maximums `.max()`.
**Prevention:** Changed the IP extraction logic to safely fetch the client IP and updated `voteSchema` to include `.max(100)` limits.
