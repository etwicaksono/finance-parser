import { ApiReference } from "@scalar/nextjs-api-reference";

/** Publik: UI dokumentasi API Scalar yang membaca `/api/openapi`. */
export const GET = ApiReference({
  url: "/api/openapi",
  pageTitle: "Finance Parser API",
});
