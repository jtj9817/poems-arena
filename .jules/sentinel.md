## 2026-04-06 - [Added Rate Limiter]
**Vulnerability:** Missing rate limiting on sensitive API endpoints.
**Learning:** Found that the main API routing was lacking a fundamental rate limit defense which could expose it to DoS or brute force.
**Prevention:** Added a basic in-memory rate limiting middleware in the API entry point `apps/api/src/index.ts` to limit requests to 100 per minute per IP.
## 2026-05-04 - [DoS via Missing Input Length Limits]
**Vulnerability:** API endpoint `/votes` had missing length constraints on string input fields (`duelId`, `selectedPoemId`), making it vulnerable to Denial of Service (DoS) through memory exhaustion from excessively large inputs.
**Learning:** Even internal ID parameters require bounds checking to prevent resource exhaustion attacks.
**Prevention:** Added `.max(100)` to the string validations in the zod schema (`voteSchema`) to enforce a safe upper limit on input size.
