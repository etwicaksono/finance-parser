import { NextRequest } from "next/server";
import { getAiSettings, saveAiSettings } from "@/services/ai-settings";
import { isApiAuthorized } from "@/lib/api/auth";
import { ok, unauthorized } from "@/lib/api/utils";
import { parseJsonBody } from "@/lib/api/validation";
import { saveAiSettingsBodySchema } from "@/lib/api/schemas/ai-settings";

export async function GET(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  return ok(await getAiSettings());
}

export async function PUT(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  const body = await parseJsonBody(request, saveAiSettingsBodySchema);
  if (!body.ok) return body.response;
  await saveAiSettings(body.data);
  return ok({ success: true });
}
