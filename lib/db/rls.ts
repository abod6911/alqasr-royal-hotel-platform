import type { Prisma, UserRole } from "@prisma/client";
import { prisma } from "./prisma";

export type RlsActorContext = {
  role: UserRole | "GUEST_SESSION" | "PUBLIC_GUEST" | "SYSTEM";
  userId?: string | null;
};

/**
 * Executes a Prisma transaction with Postgres transaction-local RLS session variables
 * (`app.current_role` and `app.current_user_id`) bound for the duration of the transaction.
 */
export async function withRlsContext<T>(
  actor: RlsActorContext,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
  options?: {
    isolationLevel?: Prisma.TransactionIsolationLevel;
    maxWait?: number;
    timeout?: number;
  }
): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_role', ${actor.role}, true)`;
      await tx.$executeRaw`SELECT set_config('app.current_user_id', ${actor.userId ?? ""}, true)`;
      return fn(tx);
    },
    options
  );
}
