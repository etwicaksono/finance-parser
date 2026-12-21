import { NextRequest } from "next/server";
import { seedDefaultKeywordCleaningRules } from "@/services/keyword-cleaning-rules";
import { isApiAuthorized } from "@/lib/api/auth";
import { fromAction, unauthorized } from "@/lib/api/utils";

export async function POST(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  return fromAction(await seedDefaultKeywordCleaningRules());
}
