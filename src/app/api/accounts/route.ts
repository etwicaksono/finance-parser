import { NextRequest } from "next/server";
import { getAccounts, addAccount } from "@/services/accounts";
import { isApiAuthorized } from "@/lib/api/auth";
import { fromAction, unauthorized } from "@/lib/api/utils";
import { parseJsonBody } from "@/lib/api/validation";
import { createAccountBodySchema } from "@/lib/api/schemas/accounts";

export async function GET(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  return fromAction(await getAccounts());
}

export async function POST(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  const body = await parseJsonBody(request, createAccountBodySchema);
  if (!body.ok) return body.response;
  return fromAction(await addAccount(body.data.name));
}
