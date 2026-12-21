import { NextResponse } from "next/server";
import { getOpenApiDocument } from "@/lib/api/openapi/routes";

/** Publik: dokumen OpenAPI 3.1 dibangkitkan dari Zod schema route handler. */
export async function GET() {
  return NextResponse.json(getOpenApiDocument());
}
