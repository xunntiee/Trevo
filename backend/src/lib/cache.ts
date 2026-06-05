import { createClient, type RedisClientType } from "redis";
import { env } from "../config/env";
import { logger } from "./logger";

let client: RedisClientType | null = null;
let connectPromise: Promise<RedisClientType | null> | null = null;

export function isCacheEnabled() {
  return Boolean(env.REDIS_URL);
}

function createRedisCacheClient() {
  const nextClient = createClient({
    url: env.REDIS_URL,
  });

  nextClient.on("error", (error) => {
    logger.warn("Redis cache client error", { message: error.message });
  });

  nextClient.on("reconnecting", () => {
    logger.warn("Redis cache reconnecting");
  });

  return nextClient;
}

async function getClient() {
  if (!isCacheEnabled()) {
    return null;
  }

  if (client && (client.isReady || client.isOpen)) {
    return client;
  }

  if (connectPromise) {
    return connectPromise;
  }

  client = createRedisCacheClient();
  const activeClient = client;

  connectPromise = activeClient
    .connect()
    .then(() => {
      logger.info("Redis cache connected");
      return activeClient;
    })
    .catch((error) => {
      logger.warn("Redis cache unavailable", { message: error.message });
      try {
        activeClient.disconnect();
      } catch {
        // Ignore cleanup failures; cache stays optional.
      }
      if (client === activeClient) {
        client = null;
      }
      return null;
    })
    .finally(() => {
      connectPromise = null;
    });

  return connectPromise;
}

async function getJson<T>(key: string) {
  const activeClient = await getClient();
  if (!activeClient) {
    return null;
  }

  try {
    const raw = await activeClient.get(key);
    if (!raw) {
      return null;
    }

    return JSON.parse(raw) as T;
  } catch (error) {
    logger.warn("Redis cache read failed", {
      key,
      message: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

async function setJson(key: string, value: unknown, ttlSeconds: number) {
  const activeClient = await getClient();
  if (!activeClient) {
    return false;
  }

  try {
    await activeClient.set(key, JSON.stringify(value), {
      EX: ttlSeconds,
    });
    return true;
  } catch (error) {
    logger.warn("Redis cache write failed", {
      key,
      ttlSeconds,
      message: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}

async function del(...keys: string[]) {
  if (keys.length === 0) {
    return 0;
  }

  const activeClient = await getClient();
  if (!activeClient) {
    return 0;
  }

  try {
    return await activeClient.del(keys);
  } catch (error) {
    logger.warn("Redis cache delete failed", {
      keys,
      message: error instanceof Error ? error.message : String(error),
    });
    return 0;
  }
}

async function delByPrefix(prefix: string) {
  const activeClient = await getClient();
  if (!activeClient) {
    return 0;
  }

  try {
    let deleted = 0;
    let cursor = "0";

    do {
      const result = await activeClient.scan(cursor, {
        MATCH: `${prefix}*`,
        COUNT: 100,
      });

      cursor = result.cursor;

      if (result.keys.length > 0) {
        deleted += await activeClient.del(result.keys);
      }
    } while (cursor !== "0");

    return deleted;
  } catch (error) {
    logger.warn("Redis cache prefix delete failed", {
      prefix,
      message: error instanceof Error ? error.message : String(error),
    });
    return 0;
  }
}

export async function pingCacheConnection() {
  if (!isCacheEnabled()) {
    return {
      configured: false,
      reachable: true,
      message: "redis_not_configured",
    } as const;
  }

  const activeClient = await getClient();
  if (!activeClient) {
    return {
      configured: true,
      reachable: false,
      message: "redis_unavailable",
    } as const;
  }

  try {
    const response = await activeClient.ping();
    return {
      configured: true,
      reachable: response === "PONG",
      message: response === "PONG" ? "redis_ok" : "redis_unavailable",
    } as const;
  } catch (error) {
    logger.warn("Redis cache ping failed", {
      message: error instanceof Error ? error.message : String(error),
    });
    return {
      configured: true,
      reachable: false,
      message: "redis_unavailable",
    } as const;
  }
}

export async function closeCacheConnection() {
  if (!client) {
    return;
  }

  try {
    if (client.isOpen) {
      await client.quit();
    }
  } catch (error) {
    logger.warn("Redis cache close failed", {
      message: error instanceof Error ? error.message : String(error),
    });
  } finally {
    client = null;
  }
}

export const cache = {
  getJson,
  setJson,
  del,
  delByPrefix,
};
