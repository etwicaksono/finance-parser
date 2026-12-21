import { NextRequest } from "next/server";

const SESSION_COOKIE_NAME = "finance_parser_session";

/** Accepts either "Authorization: Bearer <API_TOKEN>" or an existing session cookie. */
export function isApiAuthorized(request: NextRequest): boolean {
  const token = process.env.API_TOKEN;
  const authHeader = request.headers.get("authorization");
  if (token && authHeader === `Bearer ${token}`) return true;
  return request.cookies.has(SESSION_COOKIE_NAME);
}
