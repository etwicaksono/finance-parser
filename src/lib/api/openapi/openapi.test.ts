import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import type { z } from "zod";
import { toJsonSchema } from "@/lib/api/openapi/registry";
import { API_ROUTES, getOpenApiDocument } from "@/lib/api/openapi/routes";

const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
const API_DIR = path.join(process.cwd(), "src", "app", "api");

type FileRoute = { path: string; methods: string[] };

function collectFileRoutes(dir: string, prefix: string): FileRoute[] {
  const routes: FileRoute[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      routes.push(...collectFileRoutes(full, `${prefix}/${entry.name}`));
    } else if (entry.name === "route.ts") {
      const source = fs.readFileSync(full, "utf8");
      const methods: string[] = [];
      for (const method of HTTP_METHODS) {
        const exported =
          new RegExp(`export\\s+(?:async\\s+)?function\\s+${method}\\b`).test(
            source
          ) ||
          new RegExp(`export\\s+const\\s+${method}\\b`).test(source) ||
          new RegExp(`export\\s*\\{[^}]*\\b${method}\\b[^}]*\\}`).test(source);
        if (exported) methods.push(method.toLowerCase());
      }
      routes.push({
        path: prefix.replace(/\[(\w+)\]/g, "{$1}"),
        methods,
      });
    }
  }
  return routes;
}

describe("getOpenApiDocument", () => {
  it("menghasilkan dokumen OpenAPI 3.1 yang valid", () => {
    const doc = getOpenApiDocument();

    expect(doc.openapi).toBe("3.1.0");
    expect(doc.info).toMatchObject({
      title: "Finance Parser API",
      version: "1.0.0",
    });
    expect(doc.servers).toEqual([{ url: "/" }]);
    expect(doc.security).toEqual([{ bearerAuth: [] }, { cookieAuth: [] }]);
    expect(doc.components.securitySchemes).toEqual({
      bearerAuth: expect.objectContaining({ type: "http", scheme: "bearer" }),
      cookieAuth: expect.objectContaining({
        type: "apiKey",
        in: "cookie",
        name: "finance_parser_session",
      }),
    });
    expect(Object.keys(doc.paths).length).toBeGreaterThan(0);
    expect(doc.components.schemas.ErrorResponse).toMatchObject({
      type: "object",
      required: ["error"],
    });
  });

  it("mendaftarkan setiap route handler di src/app/api (kecuali /api/openapi)", () => {
    const doc = getOpenApiDocument();
    const fileRoutes = collectFileRoutes(API_DIR, "/api");

    expect(fileRoutes.length).toBeGreaterThan(0);
    for (const route of fileRoutes) {
      if (route.path === "/api/openapi") continue;
      const operations = doc.paths[route.path];
      expect(operations, `path ${route.path} belum terdaftar`).toBeDefined();
      for (const method of route.methods) {
        expect(
          operations?.[method],
          `${method.toUpperCase()} ${route.path} belum terdaftar`
        ).toBeDefined();
      }
    }
  });

  it("hanya memuat method yang benar-benar diekspor route handler di src/app/api", () => {
    const doc = getOpenApiDocument();
    const fileRoutes = collectFileRoutes(API_DIR, "/api");
    const fileMethods = new Map(
      fileRoutes.map((route) => [route.path, route.methods])
    );

    for (const [docPath, operations] of Object.entries(doc.paths)) {
      if (docPath === "/api/openapi") continue;
      const exported = fileMethods.get(docPath);
      expect(exported, `${docPath} tidak punya route handler`).toBeDefined();
      const documented = Object.keys(operations).filter((key) =>
        HTTP_METHODS.map((method) => method.toLowerCase()).includes(key)
      );
      expect(
        documented.sort(),
        `${docPath} mendokumentasikan method yang tidak diekspor`
      ).toEqual([...(exported ?? [])].sort());
    }
  });

  it("memakai security: [] hanya untuk endpoint publik dan selalu mendokumentasikan 401", () => {
    const doc = getOpenApiDocument();
    let operationCount = 0;

    for (const route of API_ROUTES) {
      const operation = doc.paths[route.path]?.[route.method];
      expect(operation, `${route.method} ${route.path}`).toBeDefined();
      operationCount++;

      if (route.public) {
        expect(operation?.security).toEqual([]);
        expect(operation?.responses).not.toHaveProperty("401");
      } else {
        expect(operation?.security).toEqual([
          { bearerAuth: [] },
          { cookieAuth: [] },
        ]);
        expect(operation?.responses).toHaveProperty("401");
      }
    }

    expect(operationCount).toBe(API_ROUTES.length);
  });

  it("mengonversi semua schema Zod tanpa error dan tanpa key $schema", () => {
    for (const route of API_ROUTES) {
      const schemas: [string, z.ZodType | undefined, "input" | "output"][] = [
        ["pathParams", route.pathParams, "input"],
        ["query", route.query, "input"],
        ["body", route.body, "input"],
        ...route.responses.map(
          (response): [string, z.ZodType | undefined, "input" | "output"] => [
            `response ${response.status}`,
            response.schema,
            "output",
          ]
        ),
      ];
      for (const [label, schema, io] of schemas) {
        if (!schema) continue;
        const jsonSchema = toJsonSchema(schema, io);
        expect(
          jsonSchema,
          `${route.method} ${route.path} ${label}`
        ).not.toHaveProperty("$schema");
      }
    }

    expect(JSON.stringify(getOpenApiDocument())).not.toContain('"$schema"');
  });

  it("mendokumentasikan 404/500 hanya pada operasi yang benar-benar bisa mengembalikannya", () => {
    const doc = getOpenApiDocument();
    const routeKey = (method: string, docPath: string) =>
      `${method} ${docPath}`;

    // Dari audit route handler + service: 404 hanya dari `fail(..., 404)` eksplisit.
    const real404 = new Set([
      routeKey("delete", "/api/accounts/{id}"),
      routeKey("delete", "/api/categories/{id}"),
      routeKey("delete", "/api/labels/{id}"),
      routeKey("delete", "/api/mappings/{id}"),
      routeKey("get", "/api/sessions/{id}"),
      routeKey("patch", "/api/sessions/{id}"),
      routeKey("delete", "/api/sessions/{id}"),
    ]);
    // 500 hanya dari `fail(..., 500)` eksplisit; route tanpa try/catch
    // (classify/batch, scan-receipt) memakai halaman error default Next, bukan JSON.
    const real500 = new Set([
      routeKey("post", "/api/sessions"),
      routeKey("post", "/api/classify"),
      routeKey("post", "/api/cloudinary/upload"),
      routeKey("post", "/api/cloudinary/delete"),
    ]);

    const documented404 = new Set<string>();
    const documented500 = new Set<string>();
    for (const route of API_ROUTES) {
      const responses = doc.paths[route.path]?.[route.method]?.responses ?? {};
      if ("404" in responses)
        documented404.add(routeKey(route.method, route.path));
      if ("500" in responses)
        documented500.add(routeKey(route.method, route.path));
    }
    expect(documented404).toEqual(real404);
    expect(documented500).toEqual(real500);
  });

  it("mendokumentasikan path parameter {id} dan bentuk error { error: string }", () => {
    const doc = getOpenApiDocument();

    const patchAccount = doc.paths["/api/accounts/{id}"]?.patch;
    expect(patchAccount?.parameters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "id", in: "path", required: true }),
      ])
    );
    // PATCH akun tidak punya 404: id hilang tetap 200 `{}` (dijelaskan di description).
    expect(patchAccount?.responses).not.toHaveProperty("404");
    expect(patchAccount?.description).toContain("tanpa field `data`");

    const deleteAccount = doc.paths["/api/accounts/{id}"]?.delete;
    expect(deleteAccount?.responses["404"]).toMatchObject({
      content: { "application/json": { schema: { required: ["error"] } } },
    });

    const listMappings = doc.paths["/api/mappings"]?.get;
    expect(listMappings?.parameters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "page", in: "query", required: false }),
        expect.objectContaining({
          name: "sortBy",
          in: "query",
          schema: expect.objectContaining({
            enum: ["keyword", "usageCount", "updatedAt"],
          }),
        }),
      ])
    );
  });

  it("menjadi cache (instansi dokumen sama antar panggilan)", () => {
    expect(getOpenApiDocument()).toBe(getOpenApiDocument());
  });
});
