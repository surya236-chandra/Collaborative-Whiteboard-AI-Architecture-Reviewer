import Redis from "ioredis";
import { getEnv } from "../config/env.js";
import { logger } from "../config/logger.js";

class InMemoryTTLStore {
  constructor() {
    this.map = new Map();
  }

  _prune(key) {
    const entry = this.map.get(key);
    if (!entry) return null;
    if (entry.expiresAt && Date.now() >= entry.expiresAt) {
      this.map.delete(key);
      return null;
    }
    return entry;
  }

  async get(key) {
    const entry = this._prune(key);
    return entry ? entry.value : null;
  }

  async set(key, value, ttlSeconds) {
    const expiresAt = ttlSeconds ? Date.now() + ttlSeconds * 1000 : null;
    this.map.set(key, { value: String(value), expiresAt });
    return "OK";
  }

  async del(key) {
    this.map.delete(key);
    return 1;
  }

  async incrWithTTL(key, ttlSeconds) {
    const entry = this._prune(key);
    if (!entry) {
      const expiresAt = Date.now() + ttlSeconds * 1000;
      this.map.set(key, { value: "1", expiresAt });
      return { count: 1, ttlSeconds };
    }
    const next = Number(entry.value || 0) + 1;
    entry.value = String(next);
    const remainingSec = entry.expiresAt
      ? Math.max(1, Math.ceil((entry.expiresAt - Date.now()) / 1000))
      : ttlSeconds;
    return { count: next, ttlSeconds: remainingSec };
  }

  async getNumber(key) {
    const val = await this.get(key);
    return val ? Number(val) || 0 : 0;
  }

  async ttl(key) {
    const entry = this._prune(key);
    if (!entry || !entry.expiresAt) return -1;
    return Math.max(0, Math.ceil((entry.expiresAt - Date.now()) / 1000));
  }

  async clearAll() {
    this.map.clear();
  }

  size() {
    return this.map.size;
  }
}

class RedisShortService {
  constructor() {
    this.client = null;
    this.mode = "memory-fallback"; // "redis" | "memory-fallback"
    this.connected = false;
    this.memory = new InMemoryTTLStore();
  }

  async connect() {
    const env = getEnv();
    if (!env.REDIS_URL || env.NODE_ENV === "test") {
      this.mode = "memory-fallback";
      this.connected = true;
      return;
    }

    try {
      const isTls = env.REDIS_URL.startsWith("rediss://");
      this.client = new Redis(env.REDIS_URL, {
        family: 0, // Dual-stack IPv4 + IPv6 (required for Railway *.railway.internal private networking & Upstash)
        maxRetriesPerRequest: 2,
        enableReadyCheck: true,
        lazyConnect: true,
        ...(isTls ? { tls: { rejectUnauthorized: false } } : {})
      });

      this.client.on("error", (err) => {
        logger.warn({ err: err.message }, "Redis connection issue; short-service fallback active");
      });

      await this.client.connect();
      await this.client.ping();
      this.mode = "redis";
      this.connected = true;
      logger.info({ mode: "redis" }, "Connected to Redis for short-lived services");
    } catch (err) {
      logger.warn(
        { err: err.message },
        "Could not connect to REDIS_URL — falling back to in-memory TTL store"
      );
      if (this.client) {
        this.client.disconnect();
        this.client = null;
      }
      this.mode = "memory-fallback";
      this.connected = true;
    }
  }

  async disconnect() {
    if (this.client) {
      await this.client.quit().catch(() => this.client.disconnect());
      this.client = null;
    }
    this.connected = false;
  }

  getStatus() {
    return {
      mode: this.mode,
      connected: this.mode === "redis" ? this.client?.status === "ready" : true
    };
  }

  async get(key) {
    if (this.mode === "redis" && this.client?.status === "ready") {
      try {
        return await this.client.get(key);
      } catch {
        return this.memory.get(key);
      }
    }
    return this.memory.get(key);
  }

  async set(key, value, ttlSeconds = 600) {
    if (this.mode === "redis" && this.client?.status === "ready") {
      try {
        if (ttlSeconds) {
          return await this.client.set(key, String(value), "EX", ttlSeconds);
        }
        return await this.client.set(key, String(value));
      } catch {
        return this.memory.set(key, value, ttlSeconds);
      }
    }
    return this.memory.set(key, value, ttlSeconds);
  }

  async del(key) {
    if (this.mode === "redis" && this.client?.status === "ready") {
      try {
        return await this.client.del(key);
      } catch {
        return this.memory.del(key);
      }
    }
    return this.memory.del(key);
  }

  async incrWithTTL(key, ttlSeconds = 3600) {
    if (this.mode === "redis" && this.client?.status === "ready") {
      try {
        const count = await this.client.incr(key);
        if (count === 1) {
          await this.client.expire(key, ttlSeconds);
          return { count, ttlSeconds };
        }
        const rem = await this.client.ttl(key);
        return { count, ttlSeconds: rem > 0 ? rem : ttlSeconds };
      } catch {
        return this.memory.incrWithTTL(key, ttlSeconds);
      }
    }
    return this.memory.incrWithTTL(key, ttlSeconds);
  }

  async getNumber(key) {
    const val = await this.get(key);
    return val ? Number(val) || 0 : 0;
  }

  async getJSON(key) {
    const raw = await this.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  async setJSON(key, obj, ttlSeconds = 3600) {
    return this.set(key, JSON.stringify(obj), ttlSeconds);
  }

  async clearTestStore() {
    await this.memory.clearAll();
  }
}

export const redisService = new RedisShortService();
