## 2026-06-29 - [OOM DoS via Unbounded Rate Limiter Map]
**Vulnerability:** The basic in-memory rate limiter in `apps/api/src/index.ts` stored client records in a `Map` without imposing a maximum size limit. Attackers could exhaust server memory by continually sending requests with random/spoofed `x-forwarded-for` IPs.
**Learning:** In-memory maps used for rate-limiting or caching must be strictly bounded in size to prevent Out-Of-Memory (OOM) Denial of Service (DoS) attacks, particularly when the key is derived from user input (like IP addresses or headers).
**Prevention:** Always implement an eviction policy (e.g., FIFO or LRU) when storing user-derived keys in memory. If a map exceeds a safe threshold, remove the oldest entries before adding new ones.
