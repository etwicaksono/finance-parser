import { NextRequest } from "next/server";
import { classifyTransaction } from "@/services/classify";
import { isApiAuthorized } from "@/lib/api/auth";
import { fail, ok, unauthorized } from "@/lib/api/utils";
import { parseJsonBody } from "@/lib/api/validation";
import { classifyBodySchema } from "@/lib/api/schemas/classify";

export async function POST(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  const body = await parseJsonBody(request, classifyBodySchema);
  if (!body.ok) return body.response;
  try {
    const result = await classifyTransaction(
      body.data.item,
      body.data.aiConfig
    );
    return ok({ data: result });
  } catch (error) {
    console.error("API classify failed:", error);
    return fail(
      error instanceof Error ? error.message : "Classification failed",
      500
    );
  }
}
