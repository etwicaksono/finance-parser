import { NextRequest } from "next/server";
import { getLabels, createLabel } from "@/services/labels";
import { isApiAuthorized } from "@/lib/api/auth";
import { compact, fromAction, unauthorized } from "@/lib/api/utils";
import { parseJsonBody } from "@/lib/api/validation";
import { createLabelBodySchema } from "@/lib/api/schemas/labels";

export async function GET(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  return fromAction(await getLabels());
}

export async function POST(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  const body = await parseJsonBody(request, createLabelBodySchema);
  if (!body.ok) return body.response;
  return fromAction(
    await createLabel(
      body.data.name,
      compact({
        textColor: body.data.textColor as string | undefined,
        bgColor: body.data.bgColor as string | undefined,
      })
    )
  );
}
