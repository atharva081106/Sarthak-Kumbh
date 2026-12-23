// Lightweight Amrit Snan concurrency load test for SARTHAK कुंभ API (Node 22+)
const BASE_URL = process.env.API_URL || 'http://localhost:4000';
const CONCURRENCY = Number(process.env.CONCURRENCY || 25);
const TOTAL_REQUESTS = Number(process.env.TOTAL_REQUESTS || 150);

const ENDPOINTS = [
  '/ready',
  '/api/v1/destinations',
  '/api/v1/routes',
  '/api/v1/emergency',
  '/api/v1/announcements',
];

async function run() {
  const latencies = [];
  let errors = 0;
  let nextIdx = 0;

  async function worker() {
    while (nextIdx < TOTAL_REQUESTS) {
      const i = nextIdx++;
      const path = ENDPOINTS[i % ENDPOINTS.length];
      const start = performance.now();
      try {
        const res = await fetch(`${BASE_URL}${path}`);
        if (!res.ok) errors++;
      } catch {
        errors++;
      }
      latencies.push(performance.now() - start);
    }
  }

  const startedAt = performance.now();
  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  const totalMs = performance.now() - startedAt;

  latencies.sort((a, b) => a - b);
  const p95 = latencies[Math.floor(latencies.length * 0.95)] ?? 0;
  const avg = latencies.reduce((s, v) => s + v, 0) / (latencies.length || 1);

  console.log(
    JSON.stringify({
      totalRequests: TOTAL_REQUESTS,
      concurrency: CONCURRENCY,
      errors,
      totalMs: Math.round(totalMs),
      avgMs: Math.round(avg),
      p95Ms: Math.round(p95),
    }),
  );

  if (errors > 0) process.exit(1);
}

run();
