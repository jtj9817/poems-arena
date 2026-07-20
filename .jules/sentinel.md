## 2026-04-06 - [Added Rate Limiter]
**Vulnerability:** Missing rate limiting on sensitive API endpoints.
**Learning:** Found that the main API routing was lacking a fundamental rate limit defense which could expose it to DoS or brute force.
**Prevention:** Added a basic in-memory rate limiting middleware in the API entry point `apps/api/src/index.ts` to limit requests to 100 per minute per IP.

## 2026-05-18 - [Fix Rate Limiter IP Spoofing]
**Vulnerability:** IP spoofing in the rate limiting middleware via `X-Forwarded-For`.
**Learning:** The rate limiter incorrectly extracted the first IP from `X-Forwarded-For` (`split(',')[0]`). A malicious client could easily spoof this header by providing a fake IP, causing the proxy to append the real IP at the end, but the app would rate-limit the fake IP instead of the real one.
**Prevention:** Always prioritize `X-Real-IP` if set by a trusted proxy, and if using `X-Forwarded-For`, extract the *last* IP in the list (`split(',').pop()`), which is typically the one reliably appended by the immediate reverse proxy.