import { z } from "zod";
import type { accounts } from "@/db/schema";
import { Serialized, timestampSchema } from "@/lib/api/schemas/common";

export type AccountRow = typeof accounts.$inferSelect;

export const accountRowSchema: z.ZodType<Serialized<AccountRow>> = z
  .object({
    id: z.string(),
    name: z.string(),
    createdAt: timestampSchema,
  })
  .describe("Baris tabel akun.");

export const accountListResponseSchema = z.object({
  data: z.array(accountRowSchema),
});

export const accountResponseSchema = z.object({ data: accountRowSchema });

export const createAccountBodySchema = z.object(
  { name: z.string({ error: "Account name is required" }) },
  { error: "Account name is required" }
);
