import { NextRequest } from "next/server";
import { login, checkAuth } from "@/services/auth";
import { fromAction, ok } from "@/lib/api/utils";
import { parseJsonBody } from "@/lib/api/validation";
import { loginBodySchema } from "@/lib/api/schemas/auth";

export async function GET() {
  return ok({ authenticated: await checkAuth() });
}

export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request, loginBodySchema);
  if (!body.ok) return body.response;
  return fromAction(await login(body.data.password));
}
