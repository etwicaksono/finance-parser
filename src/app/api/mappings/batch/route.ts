import { NextRequest } from "next/server";
import { batchAddMappings } from "@/services/mappings";
import { isApiAuthorized } from "@/lib/api/auth";
import { fromAction, unauthorized } from "@/lib/api/utils";
import { parseJsonBody } from "@/lib/api/validation";
import { batchAddMappingsBodySchema } from "@/lib/api/schemas/mappings";

export async function POST(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  const body = await parseJsonBody(request, batchAddMappingsBodySchema);
  if (!body.ok) return body.response;
  return fromAction(
    await batchAddMappings(body.data.mappings, body.data.createdBy ?? "user")
  );
}
