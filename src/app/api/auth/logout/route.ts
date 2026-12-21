import { NextRequest } from "next/server";
import { logout } from "@/services/auth";
import { isApiAuthorized } from "@/lib/api/auth";
import { fromAction, unauthorized } from "@/lib/api/utils";

export async function POST(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  return fromAction(await logout());
}
