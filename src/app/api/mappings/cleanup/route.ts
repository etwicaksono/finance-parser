import { NextRequest } from "next/server";
import { cleanupMappings } from "@/services/mappings";
import { isApiAuthorized } from "@/lib/api/auth";
import { fromAction, unauthorized } from "@/lib/api/utils";

export async function POST(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  return fromAction(await cleanupMappings());
}
