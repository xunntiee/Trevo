import { createClient, type RedisClientType } from "redis";
import { env } from "../config/env";
import { logger } from "./logger";

type MemoryWindowCounter = {
  windowStart: number;
  count: number;
};

const memoryCounters = new Map<string, MemoryWindowCounter>();
let redisClient: RedisClientType | null = null;
let connectPromise: Promise<RedisClientType> | null = null;

function isRedisBackedRateLimitEnabled() {
  return Boolean(env.REDIS_URL);
}

function createRedisRateLimitClient() {
  const client = createClient({
    url: env.REDIS_URL,
  });

  client.on("error", (error) => {
    logger.warn("Redis rate-limit client error", { message: error.message });
  });

  client.on("reconnecting", () => {
    logger.warn("Redis rate-limit client reconnecting");
  });

  return client;
}

async function getRedisRateLimitClient() {
  if (!isRedisBackedRateLimitEnabled()) {
    return null;
  }

  if (redisClient?.isReady || redisClient?.isOpen) {
    return redisClient;
  }

  if (connectPromise) {
    return connectPromise;
  }

  redisClient = createRedisRateLimitClient();
  const activeClient = redisClient;

  connectPromise = activeClient
    .connect()
    .then(() => {
      logger.info("Redis rate-limit client connected");
      return activeClient;
    })
    .catch((error) => {
      logger.error("Redis rate-limit client unavailable", {
        message: error instanceof Error ? error.message : String(error),
      });
      try {
        activeClient.disconnect();
      } catch {
        // Ignore cleanup errors during initial connect failure.
      }
      if (redisClient === activeClient) {
        redisClient = null;
      }
      throw error;
    })
    .finally(() => {
      connectPromise = null;
    });

  return connectPromise;
}

function incrementMemoryCounter(key: string, windowMs: number) {
  const now = Date.now();
  const current = memoryCounters.get(key);
  if (!current || now - current.windowStart >= windowMs) {
    memoryCounters.set(key, { windowStart: now, count: 1 });
    return {
      count: 1,
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  current.count += 1;
  memoryCounters.set(key, current);
  const remainingWindowMs = Math.max(current.windowStart + windowMs - now, 0);
  return {
    count: current.count,
    retryAfterSeconds: Math.ceil(remainingWindowMs / 1000),
  };
}

async function incrementRedisCounter(namespace: string, key: string, windowMs: number) {
  const activeClient = await getRedisRateLimitClient();
  if (!activeClient) {
    throw new Error("Redis rate-limit client is not configured");
  }

  const redisKey = `rate-limit:${namespace}:${key}`;
  const count = await activeClient.incr(redisKey);

  if (count === 1) {
    await activeClient.pExpire(redisKey, windowMs);
  }

  const ttlMs = await activeClient.pTTL(redisKey);
  return {
    count,
    retryAfterSeconds: ttlMs > 0 ? Math.ceil(ttlMs / 1000) : Math.ceil(windowMs / 1000),
  };
}

export async function incrementRateLimitCounter(
  namespace: string,
  key: string,
  windowMs: number,
) {
  if (!isRedisBackedRateLimitEnabled()) {
    return incrementMemoryCounter(`${namespace}:${key}`, windowMs);
  }

  return incrementRedisCounter(namespace, key, windowMs);
}

export async function incrementExternalRateLimitCounter(key: string, windowMs: number) {
  return incrementRateLimitCounter("external", key, windowMs);
}

export async function incrementAuthRateLimitCounter(key: string, windowMs: number) {
  return incrementRateLimitCounter("auth", key, windowMs);
}

export async function closeExternalRateLimitStore() {
  if (!redisClient) {
    return;
  }

  try {
    if (redisClient.isOpen) {
      await redisClient.quit();
    }
  } catch (error) {
    logger.warn("Redis rate-limit client close failed", {
      message: error instanceof Error ? error.message : String(error),
    });
  } finally {
    redisClient = null;
  }
}
