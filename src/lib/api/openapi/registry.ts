import { z } from "zod";
import { errorResponseSchema } from "@/lib/api/schemas/common";

export type HttpMethod = "get" | "post" | "put" | "patch" | "delete";

export interface ResponseDef {
  status: number;
  description: string;
  schema?: z.ZodType;
}

export interface RouteDef {
  method: HttpMethod;
  /** Path OpenAPI, mis. `/api/accounts/{id}`. */
  path: string;
  summary: string;
  description?: string;
  tag: string;
  /** Endpoint tanpa auth (tidak memunculkan 401 dan memakai `security: []`). */
  public?: boolean;
  /** Schema path parameter; tiap key shape menjadi parameter `{key}`. */
  pathParams?: z.ZodObject<z.ZodRawShape>;
  /** Schema query string; tiap key shape menjadi query parameter. */
  query?: z.ZodObject<z.ZodRawShape>;
  /** Schema body JSON. */
  body?: z.ZodType;
  responses: ResponseDef[];
}

/** Response sukses dengan body JSON. */
export function jsonResponse(
  status: number,
  schema: z.ZodType,
  description: string
): ResponseDef {
  return { status, schema, description };
}

/** Response error `{ error: string }`. */
export function errorResponse(
  status: number,
  description: string
): ResponseDef {
  return { status, schema: errorResponseSchema, description };
}

export interface OpenApiOperation {
  tags: string[];
  summary: string;
  description?: string;
  security: Record<string, string[]>[];
  parameters?: Record<string, unknown>[];
  requestBody?: Record<string, unknown>;
  responses: Record<string, unknown>;
}

export interface OpenApiDocument {
  openapi: "3.1.0";
  info: { title: string; version: string; description?: string };
  servers: { url: string }[];
  security: Record<string, string[]>[];
  tags: { name: string; description: string }[];
  paths: Record<string, Record<string, OpenApiOperation>>;
  components: {
    securitySchemes: Record<string, Record<string, unknown>>;
    schemas: Record<string, unknown>;
  };
}

/** Header `Authorization: Bearer <API_TOKEN>` atau cookie sesi. */
export const SECURITY_SCHEMES: OpenApiDocument["components"]["securitySchemes"] =
  {
    bearerAuth: {
      type: "http",
      scheme: "bearer",
      description:
        "Nilai `API_TOKEN` lingkungan server (`Authorization: Bearer <API_TOKEN>`).",
    },
    cookieAuth: {
      type: "apiKey",
      in: "cookie",
      name: "finance_parser_session",
      description: "Cookie sesi yang dibuat oleh `POST /api/auth`.",
    },
  };

const GLOBAL_SECURITY: OpenApiDocument["security"] = [
  { bearerAuth: [] },
  { cookieAuth: [] },
];

/** Hapus key `$schema` yang dibubuhkan `z.toJSONSchema` pada root schema. */
function stripMeta(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripMeta);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => key !== "$schema")
        .map(([key, entry]) => [key, stripMeta(entry)])
    );
  }
  return value;
}

/**
 * Konversi Zod → JSON Schema (draft 2020-12, kompatibel OpenAPI 3.1).
 * `io: "input"` untuk request (query/body), `"output"` untuk response.
 * Tipe yang tak terrepresentasikan (`z.unknown()`) menjadi `{}`.
 */
export function toJsonSchema(
  schema: z.ZodType,
  io: "input" | "output" = "output"
): Record<string, unknown> {
  const jsonSchema = z.toJSONSchema(schema, {
    io,
    unrepresentable: "any",
  });
  return stripMeta(jsonSchema) as Record<string, unknown>;
}

/** Parameter path/query yang diturunkan dari shape sebuah `z.object`. */
function schemaParameters(
  schema: z.ZodObject<z.ZodRawShape>,
  location: "path" | "query"
): Record<string, unknown>[] {
  const { properties = {}, required = [] } = toJsonSchema(schema, "input");
  const requiredNames = Array.isArray(required) ? required : [];
  return Object.entries(properties as Record<string, unknown>).map(
    ([name, definition]) => ({
      name,
      in: location,
      required: location === "path" || requiredNames.includes(name),
      schema: definition,
    })
  );
}

function buildResponses(route: RouteDef): Record<string, unknown> {
  const responses: Record<string, unknown> = Object.fromEntries(
    route.responses.map((response) => [
      String(response.status),
      {
        description: response.description,
        ...(response.schema && {
          content: {
            "application/json": { schema: toJsonSchema(response.schema) },
          },
        }),
      },
    ])
  );
  if (!route.public && !("401" in responses)) {
    responses["401"] = {
      description: "Tidak terautentikasi.",
      content: {
        "application/json": { schema: toJsonSchema(errorResponseSchema) },
      },
    };
  }
  return responses;
}

function buildOperation(route: RouteDef): OpenApiOperation {
  const parameters = [
    ...(route.pathParams ? schemaParameters(route.pathParams, "path") : []),
    ...(route.query ? schemaParameters(route.query, "query") : []),
  ];

  return {
    tags: [route.tag],
    summary: route.summary,
    ...(route.description && { description: route.description }),
    security: route.public ? [] : GLOBAL_SECURITY,
    ...(parameters.length > 0 && { parameters }),
    ...(route.body && {
      requestBody: {
        required: true,
        content: {
          "application/json": { schema: toJsonSchema(route.body, "input") },
        },
      },
    }),
    responses: buildResponses(route),
  };
}

export function createOpenApiDocument(
  routes: RouteDef[],
  tags: OpenApiDocument["tags"]
): OpenApiDocument {
  const paths: OpenApiDocument["paths"] = {};
  for (const route of routes) {
    const operations = (paths[route.path] ??= {});
    if (route.method in operations) {
      throw new Error(
        `Duplicate route registration: ${route.method} ${route.path}`
      );
    }
    operations[route.method] = buildOperation(route);
  }

  return {
    openapi: "3.1.0",
    info: {
      title: "Finance Parser API",
      version: "1.0.0",
      description:
        "Dokumen OpenAPI dibangkitkan langsung dari Zod schema yang juga dipakai " +
        "route handler untuk memvalidasi request, sehingga dokumentasi selalu " +
        "mengikuti kode. Semua error berbentuk `{ error: string }`.",
    },
    servers: [{ url: "/" }],
    security: GLOBAL_SECURITY,
    tags,
    paths,
    components: {
      securitySchemes: SECURITY_SCHEMES,
      schemas: { ErrorResponse: toJsonSchema(errorResponseSchema) },
    },
  };
}
