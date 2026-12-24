const MAX_LATENCY_SAMPLES = 500;

class MetricsRegistry {
  constructor() {
    this.startedAt = Date.now();
    this.httpRequestsTotal = 0;
    this.httpErrors4xx = 0;
    this.httpErrors5xx = 0;
    this.aiCacheHits = 0;
    this.aiCacheMisses = 0;
    this.latenciesMs = [];
  }

  recordHttp(durationMs, statusCode) {
    this.httpRequestsTotal += 1;
    if (statusCode >= 500) this.httpErrors5xx += 1;
    else if (statusCode >= 400) this.httpErrors4xx += 1;

    this.latenciesMs.push(Math.round(durationMs * 100) / 100);
    if (this.latenciesMs.length > MAX_LATENCY_SAMPLES) {
      this.latenciesMs.shift();
    }
  }

  recordAiCache(hit) {
    if (hit) this.aiCacheHits += 1;
    else this.aiCacheMisses += 1;
  }

  _percentile(sorted, p) {
    if (!sorted.length) return 0;
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
    return Math.round(sorted[idx] * 10) / 10;
  }

  getSnapshot(realtime = { activeRooms: 0, activeSockets: 0, redisPubSubActive: false }) {
    const sorted = [...this.latenciesMs].sort((a, b) => a - b);
    const totalAiLookups = this.aiCacheHits + this.aiCacheMisses;
    const mem = process.memoryUsage();

    return {
      httpRequestsTotal: this.httpRequestsTotal,
      httpErrors4xx: this.httpErrors4xx,
      httpErrors5xx: this.httpErrors5xx,
      errorRatePct:
        this.httpRequestsTotal > 0
          ? Math.round(((this.httpErrors4xx + this.httpErrors5xx) / this.httpRequestsTotal) * 1000) / 10
          : 0,
      latencyP50Ms: this._percentile(sorted, 50),
      latencyP95Ms: this._percentile(sorted, 95),
      aiCacheHits: this.aiCacheHits,
      aiCacheMisses: this.aiCacheMisses,
      aiCacheHitRatioPct:
        totalAiLookups > 0 ? Math.round((this.aiCacheHits / totalAiLookups) * 1000) / 10 : 0,
      heapUsedMb: Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10,
      rssMb: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
      realtime
    };
  }

  renderPrometheus(realtime) {
    const s = this.getSnapshot(realtime);
    return [
      "# HELP archboard_http_requests_total Total HTTP requests handled",
      "# TYPE archboard_http_requests_total counter",
      `archboard_http_requests_total ${s.httpRequestsTotal}`,
      "# HELP archboard_http_errors_total HTTP 4xx and 5xx responses",
      "# TYPE archboard_http_errors_total counter",
      `archboard_http_errors_total{class="4xx"} ${s.httpErrors4xx}`,
      `archboard_http_errors_total{class="5xx"} ${s.httpErrors5xx}`,
      "# HELP archboard_http_latency_ms Rolling HTTP response latency percentiles",
      "# TYPE archboard_http_latency_ms gauge",
      `archboard_http_latency_ms{quantile="0.5"} ${s.latencyP50Ms}`,
      `archboard_http_latency_ms{quantile="0.95"} ${s.latencyP95Ms}`,
      "# HELP archboard_ai_cache_total SHA-256 AI review cache lookups",
      "# TYPE archboard_ai_cache_total counter",
      `archboard_ai_cache_total{result="hit"} ${s.aiCacheHits}`,
      `archboard_ai_cache_total{result="miss"} ${s.aiCacheMisses}`,
      "# HELP archboard_ws_active_rooms Active Socket.io whiteboard rooms",
      "# TYPE archboard_ws_active_rooms gauge",
      `archboard_ws_active_rooms ${s.realtime.activeRooms}`,
      "# HELP archboard_ws_active_sockets Active connected Socket.io clients",
      "# TYPE archboard_ws_active_sockets gauge",
      `archboard_ws_active_sockets ${s.realtime.activeSockets}`,
      "# HELP archboard_process_heap_used_mb Node.js heap memory used in MB",
      "# TYPE archboard_process_heap_used_mb gauge",
      `archboard_process_heap_used_mb ${s.heapUsedMb}`,
      ""
    ].join("\n");
  }
}

export const metricsService = new MetricsRegistry();

export function metricsMiddleware(_req, res, next) {
  const startNs = process.hrtime.bigint();
  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
    metricsService.recordHttp(durationMs, res.statusCode || 200);
  });
  next();
}
