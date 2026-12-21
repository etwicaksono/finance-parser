import { NextRequest } from "next/server";
import { scanReceiptImages } from "@/services/scan-receipt";
import { isApiAuthorized } from "@/lib/api/auth";
import { fail, ok, unauthorized } from "@/lib/api/utils";
import { parseJsonBody } from "@/lib/api/validation";
import { scanReceiptBodySchema } from "@/lib/api/schemas/scan-receipt";

export async function POST(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  const body = await parseJsonBody(request, scanReceiptBodySchema);
  if (!body.ok) return body.response;
  const result = await scanReceiptImages(
    // Output Zod mengetik field opsional sebagai `T | undefined`; service
    // memakai exactOptionalPropertyTypes, jadi bentuk yang sama perlu cast.
    body.data.images as Parameters<typeof scanReceiptImages>[0],
    body.data.translateNames === true,
    body.data.aiConfig
  );
  if (!result.success) return fail(result.error);
  return ok({ data: result.data, parsedIds: result.parsedIds });
}
