import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createAccountBodySchema } from "@/lib/api/schemas/accounts";
import { flagQuerySchema } from "@/lib/api/schemas/common";
import { saveAiSettingsBodySchema } from "@/lib/api/schemas/ai-settings";
import { createKeywordCleaningRuleBodySchema } from "@/lib/api/schemas/keyword-cleaning-rules";
import {
  batchAddMappingsBodySchema,
  createMappingBodySchema,
  mappingWithLabelsSchema,
  replaceMappingLabelsBodySchema,
  upsertMappingLabelsBodySchema,
} from "@/lib/api/schemas/mappings";
import {
  labelRowSchema,
  updateLabelBodySchema,
} from "@/lib/api/schemas/labels";
import {
  createSessionBodySchema,
  sessionPageResponseSchema,
  sessionRowSchema,
  updateSessionBodySchema,
} from "@/lib/api/schemas/sessions";
import { classifyBodySchema } from "@/lib/api/schemas/classify";
import { scanReceiptBodySchema } from "@/lib/api/schemas/scan-receipt";
import { parseJsonBody, parseQuery } from "@/lib/api/validation";

function jsonRequest(body: string) {
  return new Request("http://localhost/api/example", {
    method: "POST",
    body,
    headers: { "Content-Type": "application/json" },
  });
}

async function expectError(
  result: Awaited<ReturnType<typeof parseJsonBody>>,
  message: string
) {
  expect(result.ok).toBe(false);
  if (result.ok) return;
  expect(result.response.status).toBe(400);
  expect(await result.response.json()).toEqual({ error: message });
}

describe("parseJsonBody", () => {
  it("mengembalikan data ter-parse bila body valid", async () => {
    const result = await parseJsonBody(
      jsonRequest(JSON.stringify({ name: "Bank BCA" })),
      createAccountBodySchema
    );
    expect(result).toEqual({ ok: true, data: { name: "Bank BCA" } });
  });

  it("mempertahankan pesan 400 lama untuk body kosong, bukan objek, dan field hilang", async () => {
    await expectError(
      await parseJsonBody(jsonRequest(""), createAccountBodySchema),
      "Account name is required"
    );
    await expectError(
      await parseJsonBody(jsonRequest("not json"), createAccountBodySchema),
      "Account name is required"
    );
    await expectError(
      await parseJsonBody(jsonRequest("[]"), createAccountBodySchema),
      "Account name is required"
    );
    await expectError(
      await parseJsonBody(jsonRequest("{}"), createAccountBodySchema),
      "Account name is required"
    );
    await expectError(
      await parseJsonBody(jsonRequest('{"name": 42}'), createAccountBodySchema),
      "Account name is required"
    );
  });

  it("mempertahankan pesan error spesifik per field", async () => {
    await expectError(
      await parseJsonBody(
        jsonRequest('{"name":"Makan","signType":"bogus"}'),
        // Reuse pola categories lewat schema keyword cleaning untuk cek enum.
        createKeywordCleaningRuleBodySchema
      ),
      "type and value are required"
    );
    await expectError(
      await parseJsonBody(
        jsonRequest('{"type":"bogus","value":"kg"}'),
        createKeywordCleaningRuleBodySchema
      ),
      "type must be quantity_unit or discount_prefix"
    );
    await expectError(
      await parseJsonBody(
        jsonRequest('{"provider":"openai"}'),
        saveAiSettingsBodySchema
      ),
      "provider must be gemini or swiftrouter, activeModel is required"
    );
  });

  it("mempertahankan semantik kehadiran key labelIds pada mapping", async () => {
    const withLabels = await parseJsonBody(
      jsonRequest('{"keyword":"kopi","labelIds":[]}'),
      createMappingBodySchema
    );
    const withoutLabels = await parseJsonBody(
      jsonRequest('{"keyword":"kopi"}'),
      createMappingBodySchema
    );
    expect(withLabels.ok && "labelIds" in withLabels.data).toBe(true);
    expect(withoutLabels.ok && "labelIds" in withoutLabels.data).toBe(false);
  });

  it("menerima payload aktual dari client.ts", async () => {
    const session = await parseJsonBody(
      jsonRequest(
        JSON.stringify({
          name: "Session 1",
          data: [{ id: "r1", date: "2026-12-19", item: "kopi", amount: 1000 }],
          images: [
            "https://example.com/a.jpg",
            { id: "i1", url: "u", name: "n", isParsed: true },
          ],
          metadata: { whatsappText: "abc" },
        })
      ),
      createSessionBodySchema
    );
    expect(session.ok).toBe(true);

    const partial = await parseJsonBody(
      jsonRequest(JSON.stringify({ name: "Nama baru" })),
      updateSessionBodySchema
    );
    expect(partial).toEqual({ ok: true, data: { name: "Nama baru" } });

    const labels = await parseJsonBody(
      jsonRequest('{"keyword":"kopi","labelIds":["l1"],"createdBy":"user"}'),
      upsertMappingLabelsBodySchema
    );
    expect(labels.ok).toBe(true);
  });
});

describe("parseQuery", () => {
  const schema = z.object({
    all: flagQuerySchema,
    page: z.coerce.number().int().min(1).optional(),
    sortBy: z.enum(["keyword", "createdAt"]).optional(),
    search: z.string().optional(),
  });

  it("mengonversi string query ke tipe yang dinyatakan schema", () => {
    const result = parseQuery(
      new URLSearchParams("page=2&sortBy=keyword&search=abc"),
      schema
    );
    expect(result).toEqual({
      ok: true,
      data: { page: 2, sortBy: "keyword", search: "abc" },
    });
  });

  it("mengabaikan query yang tidak dideklarasikan dan menerima query kosong", () => {
    expect(parseQuery(new URLSearchParams(""), schema)).toEqual({
      ok: true,
      data: {},
    });
    expect(
      parseQuery(new URLSearchParams("unknown=1&all=true"), schema)
    ).toEqual({
      ok: true,
      data: { all: "true" },
    });
    // "false" dulu diabaikan (tidak 400) oleh guard manual; tetap diterima.
    expect(parseQuery(new URLSearchParams("all=false"), schema)).toEqual({
      ok: true,
      data: { all: "false" },
    });
  });

  it("mengembalikan 400 { error } untuk nilai tidak valid", () => {
    const badSort = parseQuery(new URLSearchParams("sortBy=bogus"), schema);
    expect(badSort.ok).toBe(false);
    if (!badSort.ok) {
      expect(badSort.response.status).toBe(400);
    }
    const badPage = parseQuery(new URLSearchParams("page=abc"), schema);
    expect(badPage.ok).toBe(false);
  });
});

describe("schema respons menerima data aktual", () => {
  const timestamp = "2026-12-19T04:39:43.983Z";

  it("mapping dengan label", () => {
    const row = {
      id: "m1",
      keyword: "kopi",
      categoryId: null,
      usageCount: 3,
      createdBy: "user",
      updatedBy: "user",
      createdAt: timestamp,
      updatedAt: timestamp,
      labelIds: ["l1"],
    };
    expect(mappingWithLabelsSchema.parse(row)).toEqual(row);
  });

  it("label dengan warna null", () => {
    const row = {
      id: "l1",
      name: "Food",
      textColor: null,
      bgColor: "#fde047",
      createdAt: timestamp,
    };
    expect(labelRowSchema.parse(row)).toEqual(row);
  });

  it("session dengan baris transaksi, gambar, dan metadata", () => {
    const row = {
      id: "s1",
      name: "Session 1",
      data: [
        {
          id: "r1",
          date: "2026-12-19",
          item: "kopi",
          amount: 1000,
          categoryId: null,
          accountId: null,
          labelIds: [],
          notes: "",
          source: "scan",
        },
      ],
      images: ["https://example.com/a.jpg"],
      metadata: { whatsappText: "abc" },
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    expect(sessionRowSchema.parse(row)).toEqual(row);
  });

  it("session paginated menerima sources berisi null (array_agg baris tanpa source)", () => {
    const row = {
      id: "s1",
      name: "Session 1",
      createdAt: timestamp,
      updatedAt: timestamp,
      rowCount: 1,
      imageCount: 0,
      sources: ["scan", null],
    };
    expect(
      sessionPageResponseSchema.parse({
        data: [row],
        total: 1,
        page: 1,
        pageSize: 10,
      })
    ).toEqual({
      data: [row],
      total: 1,
      page: 1,
      pageSize: 10,
    });
  });

  it("menolak data yang tidak sesuai kontrak", () => {
    expect(() =>
      sessionRowSchema.parse({
        id: "s1",
        name: "x",
        data: [],
        images: [],
        metadata: {},
        createdAt: "19-12-2026",
        updatedAt: timestamp,
      })
    ).toThrow();
    expect(() =>
      labelRowSchema.parse({ id: "l1", name: "Food", createdAt: timestamp })
    ).toThrow();
  });
});

describe("schema request lain", () => {
  it("label menerima warna null/undefined seperti dikirim labels-tab", () => {
    expect(
      updateLabelBodySchema.parse({
        name: "Food",
        textColor: null,
        bgColor: null,
      })
    ).toEqual({ name: "Food", textColor: null, bgColor: null });
    expect(updateLabelBodySchema.parse({ name: "Food" })).toEqual({
      name: "Food",
    });
  });

  it("batch mapping menolak item tanpa categoryId", () => {
    expect(
      batchAddMappingsBodySchema.safeParse({ mappings: [{ keyword: "kopi" }] })
        .success
    ).toBe(false);
    expect(batchAddMappingsBodySchema.safeParse({ mappings: [] }).success).toBe(
      true
    );
  });

  it("mapping labels mempertahankan pesan error lama", () => {
    const byKeyword = upsertMappingLabelsBodySchema.safeParse({
      keyword: "kopi",
    });
    expect(byKeyword.success).toBe(false);
    if (!byKeyword.success) {
      expect(byKeyword.error.issues[0]?.message).toBe(
        "keyword (string) and labelIds (array) are required"
      );
    }
    const byId = replaceMappingLabelsBodySchema.safeParse({});
    expect(byId.success).toBe(false);
    if (!byId.success) {
      expect(byId.error.issues[0]?.message).toBe("labelIds must be an array");
    }
  });

  it("aiConfig divalidasi sebagai objek provider + activeModel", () => {
    expect(
      classifyBodySchema.safeParse({
        item: "kopi",
        aiConfig: { provider: "gemini" },
      }).success
    ).toBe(false);
    expect(
      scanReceiptBodySchema.safeParse({
        images: [{ base64: "abc", mimeType: "image/jpeg" }],
        translateNames: true,
      }).success
    ).toBe(true);
  });
});
