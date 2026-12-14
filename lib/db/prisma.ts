import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { edgePrisma } from "./edge-prisma";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  dbUnavailableUntil?: number;
};

function isLocalhostUrl(url: string): boolean {
  return (
    url.includes("localhost") ||
    url.includes("127.0.0.1") ||
    url.includes("::1")
  );
}

/**
 * Detects whether a real PostgreSQL connection string is configured for the active runtime.
 * On Cloudflare Workers, `localhost` PostgreSQL URLs are immediately treated as unconfigured
 * so requests switch in 0ms to the Cloudflare KV Edge Store without waiting on TCP timeouts.
 */
export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  if (!url || url.includes("placeholder")) {
    return false;
  }
  const inWorkers =
    typeof (globalThis as Record<string, unknown>).WebSocketPair !== "undefined" ||
    process.env.NEXT_RUNTIME === "edge";
  if (inWorkers && isLocalhostUrl(url)) {
    return false;
  }
  return true;
}

export function shouldUseEdgeStore(): boolean {
  if (!isDatabaseConfigured()) return true;
  if (
    globalForPrisma.dbUnavailableUntil &&
    globalForPrisma.dbUnavailableUntil > Date.now()
  ) {
    return true;
  }
  return false;
}

export function markDatabaseUnavailable(ttlMs = 60_000): void {
  globalForPrisma.dbUnavailableUntil = Date.now() + ttlMs;
}

/**
 * Creates a Prisma client configured with the PostgreSQL driver adapter
 * so queries run without native Rust engine binaries on Cloudflare Workers.
 */
export function createPrismaClient(): PrismaClient {
  const connectionString =
    process.env.DATABASE_URL ??
    "postgresql://placeholder:placeholder@localhost:5432/placeholder";

  const adapter = new PrismaPg({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 2500,
  });

  return new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["warn", "error"]
        : ["error"],
  });
}

function getRealPrismaClient(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createPrismaClient();
  }
  return globalForPrisma.prisma;
}

function isConnectionFailure(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return (
    msg.includes("ECONNREFUSED") ||
    msg.includes("ETIMEDOUT") ||
    msg.includes("ENOTFOUND") ||
    msg.includes("P1001") ||
    msg.includes("Connection terminated") ||
    msg.includes("timeout exceeded")
  );
}

function wrapWithFallback<T extends object>(realObj: T, edgeObj: T): T {
  return new Proxy(realObj, {
    get(target, prop) {
      const realVal = Reflect.get(target, prop, target);
      const edgeVal = Reflect.get(edgeObj, prop, edgeObj);
      if (typeof realVal !== "function") {
        if (realVal && typeof realVal === "object" && edgeVal && typeof edgeVal === "object") {
          return wrapWithFallback(realVal as object, edgeVal as object);
        }
        return realVal;
      }
      return (...args: unknown[]) => {
        try {
          const res = realVal.apply(target, args);
          if (res && typeof (res as Promise<unknown>).then === "function") {
            return (res as Promise<unknown>).catch((err: unknown) => {
              if (isConnectionFailure(err)) {
                markDatabaseUnavailable();
                return (edgeVal as (...a: unknown[]) => unknown).apply(edgeObj, args);
              }
              throw err;
            });
          }
          return res;
        } catch (err) {
          if (isConnectionFailure(err)) {
            markDatabaseUnavailable();
            return (edgeVal as (...a: unknown[]) => unknown).apply(edgeObj, args);
          }
          throw err;
        }
      };
    },
  });
}

export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    if (shouldUseEdgeStore()) {
      const val = Reflect.get(edgePrisma, prop, edgePrisma);
      return typeof val === "function" ? val.bind(edgePrisma) : val;
    }
    const real = getRealPrismaClient();
    const realVal = Reflect.get(real, prop, real);
    const edgeVal = Reflect.get(edgePrisma, prop, edgePrisma);
    if (typeof realVal === "function") {
      return (...args: unknown[]) => {
        try {
          const out = realVal.apply(real, args);
          if (out && typeof (out as Promise<unknown>).then === "function") {
            return (out as Promise<unknown>).catch((err: unknown) => {
              if (isConnectionFailure(err)) {
                markDatabaseUnavailable();
                return (edgeVal as (...a: unknown[]) => unknown).apply(edgePrisma, args);
              }
              throw err;
            });
          }
          return out;
        } catch (err) {
          if (isConnectionFailure(err)) {
            markDatabaseUnavailable();
            return (edgeVal as (...a: unknown[]) => unknown).apply(edgePrisma, args);
          }
          throw err;
        }
      };
    }
    if (realVal && typeof realVal === "object" && edgeVal && typeof edgeVal === "object") {
      return wrapWithFallback(realVal as object, edgeVal as object);
    }
    return realVal;
  },
});
