import { z } from "zod";
import {
  createOpenApiDocument,
  errorResponse,
  jsonResponse,
  type OpenApiDocument,
  type RouteDef,
} from "@/lib/api/openapi/registry";
import {
  accountListResponseSchema,
  accountResponseSchema,
  createAccountBodySchema,
} from "@/lib/api/schemas/accounts";
import {
  aiSettingsSchema,
  saveAiSettingsBodySchema,
} from "@/lib/api/schemas/ai-settings";
import {
  authStatusResponseSchema,
  loginBodySchema,
} from "@/lib/api/schemas/auth";
import {
  categoryListResponseSchema,
  categoryResponseSchema,
  createCategoryBodySchema,
  updateCategoryBodySchema,
} from "@/lib/api/schemas/categories";
import {
  batchClassifyBodySchema,
  batchClassifyResponseSchema,
  classifyBodySchema,
  classifyResponseSchema,
} from "@/lib/api/schemas/classify";
import {
  deleteImageBodySchema,
  uploadImageBodySchema,
  uploadImageResponseSchema,
} from "@/lib/api/schemas/cloudinary";
import {
  contraKeywordBodySchema,
  contraKeywordListResponseSchema,
  contraKeywordPaginatedResponseSchema,
  contraKeywordResponseSchema,
  listContraKeywordsQuerySchema,
} from "@/lib/api/schemas/contra-keywords";
import {
  createKeywordCleaningRuleBodySchema,
  keywordCleaningRuleListResponseSchema,
  keywordCleaningRuleResponseSchema,
  keywordCleaningRulesResponseSchema,
  listKeywordCleaningRulesQuerySchema,
  updateKeywordCleaningRuleBodySchema,
} from "@/lib/api/schemas/keyword-cleaning-rules";
import {
  createLabelBodySchema,
  labelListResponseSchema,
  labelResponseSchema,
  updateLabelBodySchema,
} from "@/lib/api/schemas/labels";
import {
  allMappingsResponseSchema,
  batchAddMappingsBodySchema,
  cleanupMappingsResponseSchema,
  createMappingBodySchema,
  listMappingsQuerySchema,
  mappingResponseSchema,
  mappingRowResponseSchema,
  mappingsPageResponseSchema,
  replaceMappingLabelsBodySchema,
  updateMappingBodySchema,
  upsertMappingLabelsBodySchema,
} from "@/lib/api/schemas/mappings";
import {
  scanReceiptBodySchema,
  scanReceiptResponseSchema,
} from "@/lib/api/schemas/scan-receipt";
import {
  createSessionBodySchema,
  listSessionsQuerySchema,
  sessionListResponseSchema,
  sessionPageResponseSchema,
  sessionRowSchema,
  updateSessionBodySchema,
  updateSessionResponseSchema,
} from "@/lib/api/schemas/sessions";
import {
  idParamsSchema,
  successResponseSchema,
} from "@/lib/api/schemas/common";

const TAGS: OpenApiDocument["tags"] = [
  {
    name: "Auth",
    description: "Login dengan password aplikasi dan status sesi.",
  },
  {
    name: "AI Settings",
    description: "Provider dan model AI yang dipakai klasifikasi/pindai nota.",
  },
  { name: "Accounts", description: "Master data akun." },
  {
    name: "Categories",
    description:
      "Master data kategori beserta tipe tanda (income/expense/both).",
  },
  { name: "Labels", description: "Master data label beserta warna chip." },
  {
    name: "Mappings",
    description:
      "Pemetaan kata kunci ke kategori dan label, termasuk batch dan cleanup.",
  },
  {
    name: "Contra Keywords",
    description:
      "Kata kunci yang membatalkan/menandai baris transaksi tertentu.",
  },
  {
    name: "Keyword Cleaning Rules",
    description:
      "Aturan pembersihan kata kunci (satuan jumlah dan prefix diskon).",
  },
  {
    name: "Sessions",
    description:
      "Riwayat session transaksi beserta baris, gambar, dan metadata.",
  },
  {
    name: "Classify",
    description: "Klasifikasi transaksi dengan AI (tunggal dan batch).",
  },
  {
    name: "Scan Receipt",
    description: "Ekstraksi baris transaksi dari gambar nota dengan AI.",
  },
  {
    name: "Cloudinary",
    description: "Unggah dan hapus gambar nota di Cloudinary.",
  },
];

/** Response sukses `{ success: true }` status 200. */
const success = () => jsonResponse(200, successResponseSchema, "Berhasil.");

/** Definisi seluruh endpoint API; satu entri per method handler. */
export const API_ROUTES: RouteDef[] = [
  // -------------------------------------------------------------------------
  // Auth
  // -------------------------------------------------------------------------
  {
    method: "get",
    path: "/api/auth",
    tag: "Auth",
    summary: "Cek status sesi",
    description:
      "Publik. Melaporkan apakah cookie sesi `finance_parser_session` ada.",
    public: true,
    responses: [
      jsonResponse(200, authStatusResponseSchema, "Status sesi saat ini."),
    ],
  },
  {
    method: "post",
    path: "/api/auth",
    tag: "Auth",
    summary: "Login",
    description:
      "Publik. Membandingkan password dengan `APP_PASSWORD`; berhasil → set cookie `finance_parser_session` (httpOnly, 30 hari).",
    public: true,
    responses: [
      success(),
      errorResponse(
        400,
        "Password kosong/salah atau `APP_PASSWORD` belum diset."
      ),
    ],
    body: loginBodySchema,
  },
  {
    method: "post",
    path: "/api/auth/logout",
    tag: "Auth",
    summary: "Logout",
    description: "Menghapus cookie sesi `finance_parser_session`.",
    responses: [success()],
  },

  // -------------------------------------------------------------------------
  // AI Settings
  // -------------------------------------------------------------------------
  {
    method: "get",
    path: "/api/ai-settings",
    tag: "AI Settings",
    summary: "Baca pengaturan AI",
    description:
      "Mengembalikan pengaturan dari cookie `finance_parser_ai_settings`, fallback ke env `AI_PROVIDER`/`GEMINI_MODELS`/`SWIFTROUTER_MODELS`.",
    responses: [
      jsonResponse(
        200,
        aiSettingsSchema,
        "Pengaturan AI aktif (objek telanjang, tanpa pembungkus `data`)."
      ),
    ],
  },
  {
    method: "put",
    path: "/api/ai-settings",
    tag: "AI Settings",
    summary: "Simpan pengaturan AI",
    description:
      "Menyimpan provider dan model ke cookie `finance_parser_ai_settings` (path `/`, 1 tahun). Tidak menyentuh database.",
    responses: [
      success(),
      errorResponse(
        400,
        "Provider di luar gemini/swiftrouter atau activeModel kosong."
      ),
    ],
    body: saveAiSettingsBodySchema,
  },

  // -------------------------------------------------------------------------
  // Accounts
  // -------------------------------------------------------------------------
  {
    method: "get",
    path: "/api/accounts",
    tag: "Accounts",
    summary: "Daftar akun",
    responses: [
      jsonResponse(200, accountListResponseSchema, "Semua akun."),
      errorResponse(400, "Gagal membaca akun."),
    ],
  },
  {
    method: "post",
    path: "/api/accounts",
    tag: "Accounts",
    summary: "Tambah akun",
    responses: [
      jsonResponse(200, accountResponseSchema, "Akun baru."),
      errorResponse(400, "Nama kosong atau gagal menambah akun."),
    ],
    body: createAccountBodySchema,
  },
  {
    method: "patch",
    path: "/api/accounts/{id}",
    tag: "Accounts",
    summary: "Ubah nama akun",
    description:
      "ID yang tidak ditemukan bukan error: response tetap 200 dengan body `{}` tanpa field `data`.",
    responses: [
      jsonResponse(200, accountResponseSchema, "Akun setelah diubah."),
      errorResponse(400, "Nama kosong atau gagal mengubah akun."),
    ],
    pathParams: idParamsSchema,
    body: createAccountBodySchema,
  },
  {
    method: "delete",
    path: "/api/accounts/{id}",
    tag: "Accounts",
    summary: "Hapus akun",
    responses: [
      jsonResponse(200, accountResponseSchema, "Akun yang dihapus."),
      errorResponse(404, "Akun tidak ditemukan."),
      errorResponse(400, "Gagal menghapus akun."),
    ],
    pathParams: idParamsSchema,
  },

  // -------------------------------------------------------------------------
  // Categories
  // -------------------------------------------------------------------------
  {
    method: "get",
    path: "/api/categories",
    tag: "Categories",
    summary: "Daftar kategori",
    responses: [
      jsonResponse(200, categoryListResponseSchema, "Semua kategori."),
      errorResponse(400, "Gagal membaca kategori."),
    ],
  },
  {
    method: "post",
    path: "/api/categories",
    tag: "Categories",
    summary: "Tambah kategori",
    responses: [
      jsonResponse(200, categoryResponseSchema, "Kategori baru."),
      errorResponse(
        400,
        "Nama kosong, signType tidak valid, atau gagal menambah kategori."
      ),
    ],
    body: createCategoryBodySchema,
  },
  {
    method: "patch",
    path: "/api/categories/{id}",
    tag: "Categories",
    summary: "Ubah kategori",
    description:
      "ID yang tidak ditemukan bukan error: response tetap 200 dengan body `{}` tanpa field `data`.",
    responses: [
      jsonResponse(200, categoryResponseSchema, "Kategori setelah diubah."),
      errorResponse(
        400,
        "Nama kosong, signType tidak valid, atau gagal mengubah kategori."
      ),
    ],
    pathParams: idParamsSchema,
    body: updateCategoryBodySchema,
  },
  {
    method: "delete",
    path: "/api/categories/{id}",
    tag: "Categories",
    summary: "Hapus kategori",
    description: "Mapping yang memakai kategori ini ikut terhapus (cascade).",
    responses: [
      jsonResponse(200, categoryResponseSchema, "Kategori yang dihapus."),
      errorResponse(400, "Gagal menghapus kategori."),
      errorResponse(404, "Kategori tidak ditemukan."),
    ],
    pathParams: idParamsSchema,
  },

  // -------------------------------------------------------------------------
  // Labels
  // -------------------------------------------------------------------------
  {
    method: "get",
    path: "/api/labels",
    tag: "Labels",
    summary: "Daftar label",
    responses: [
      jsonResponse(
        200,
        labelListResponseSchema,
        "Semua label diurutkan berdasarkan nama."
      ),
      errorResponse(400, "Gagal membaca label."),
    ],
  },
  {
    method: "post",
    path: "/api/labels",
    tag: "Labels",
    summary: "Tambah label",
    responses: [
      jsonResponse(200, labelResponseSchema, "Label baru."),
      errorResponse(
        400,
        "Nama kosong/mengandung koma, warna bukan hex, label sudah ada, atau gagal menambah label."
      ),
    ],
    body: createLabelBodySchema,
  },
  {
    method: "patch",
    path: "/api/labels/{id}",
    tag: "Labels",
    summary: "Ubah label",
    description:
      "Nama selalu dipakai. Warna hanya diperbarui bila `textColor` atau `bgColor` dikirim. " +
      "ID yang tidak ditemukan bukan error: response tetap 200 dengan body `{}` tanpa field `data`.",
    responses: [
      jsonResponse(200, labelResponseSchema, "Label setelah diubah."),
      errorResponse(
        400,
        "Nama kosong/mengandung koma, warna bukan hex, label sudah ada, atau gagal mengubah label."
      ),
    ],
    pathParams: idParamsSchema,
    body: updateLabelBodySchema,
  },
  {
    method: "delete",
    path: "/api/labels/{id}",
    tag: "Labels",
    summary: "Hapus label",
    responses: [
      jsonResponse(200, labelResponseSchema, "Label yang dihapus."),
      errorResponse(404, "Label tidak ditemukan."),
      errorResponse(400, "Gagal menghapus label."),
    ],
    pathParams: idParamsSchema,
  },

  // -------------------------------------------------------------------------
  // Mappings
  // -------------------------------------------------------------------------
  {
    method: "get",
    path: "/api/mappings",
    tag: "Mappings",
    summary: "Daftar mapping",
    description:
      "Mode paginated (default) mengembalikan 100 baris per halaman. " +
      "`?all=true` mengembalikan semua mapping tanpa pagination.",
    responses: [
      jsonResponse(
        200,
        z.union([mappingsPageResponseSchema, allMappingsResponseSchema]),
        "Halaman mapping (`all` tidak ada) atau semua mapping (`all=true`)."
      ),
      errorResponse(400, "Query tidak valid atau gagal membaca mapping."),
    ],
    query: listMappingsQuerySchema,
  },
  {
    method: "post",
    path: "/api/mappings",
    tag: "Mappings",
    summary: "Tambah atau perbarui mapping",
    description:
      "Keyword dinormalkan ke huruf kecil. Bila keyword sudah ada, kategori diperbarui dan `usageCount` bertambah.",
    responses: [
      jsonResponse(200, mappingResponseSchema, "Mapping yang disimpan."),
      errorResponse(400, "Keyword kosong, sudah ada, atau gagal menyimpan."),
    ],
    body: createMappingBodySchema,
  },
  {
    method: "patch",
    path: "/api/mappings/{id}",
    tag: "Mappings",
    summary: "Ubah mapping",
    responses: [
      jsonResponse(200, mappingResponseSchema, "Mapping setelah diubah."),
      errorResponse(
        400,
        "Keyword kosong, mapping tidak ditemukan, atau keyword sudah dipakai mapping lain."
      ),
    ],
    pathParams: idParamsSchema,
    body: updateMappingBodySchema,
  },
  {
    method: "delete",
    path: "/api/mappings/{id}",
    tag: "Mappings",
    summary: "Hapus mapping",
    description: "Mengembalikan baris mapping tanpa `labelIds`.",
    responses: [
      jsonResponse(200, mappingRowResponseSchema, "Mapping yang dihapus."),
      errorResponse(404, "Mapping tidak ditemukan."),
      errorResponse(400, "Gagal menghapus mapping."),
    ],
    pathParams: idParamsSchema,
  },
  {
    method: "post",
    path: "/api/mappings/batch",
    tag: "Mappings",
    summary: "Tambah banyak mapping sekaligus",
    description:
      "Setiap item wajib memiliki `keyword` dan `categoryId` bertipe string; bila ada satu item tidak valid, " +
      "seluruh batch ditolak (400) dan tidak ada data yang disimpan. Item valid di-upsert satu per keyword " +
      "dalam satu transaksi. Batch yang seluruh `keyword`/`categoryId`-nya kosong ditolak (400).",
    responses: [
      success(),
      errorResponse(
        400,
        "Body bukan `{ mappings: [{ keyword, categoryId }] }` (ada item tanpa keyword/categoryId string), " +
          "semua item kosong, atau gagal menyimpan."
      ),
    ],
    body: batchAddMappingsBodySchema,
  },
  {
    method: "post",
    path: "/api/mappings/cleanup",
    tag: "Mappings",
    summary: "Gabungkan mapping duplikat",
    description:
      "Mengelompokkan mapping berdasarkan keyword yang sudah dibersihkan, menghapus duplikat, dan menormalkan keyword utama.",
    responses: [
      jsonResponse(
        200,
        cleanupMappingsResponseSchema,
        "`{ count: 0 }` bila tabel kosong, selain itu ringkasan pembersihan."
      ),
      errorResponse(400, "Gagal membersihkan mapping."),
    ],
  },
  {
    method: "put",
    path: "/api/mappings/labels",
    tag: "Mappings",
    summary: "Simpan label berdasarkan keyword",
    description:
      "Bila keyword belum ada, dibuat mapping tanpa kategori; bila sudah ada hanya label yang diganti.",
    responses: [
      jsonResponse(200, mappingResponseSchema, "Mapping dengan label terbaru."),
      errorResponse(
        400,
        "Keyword/labelIds tidak valid atau gagal menyimpan label."
      ),
    ],
    body: upsertMappingLabelsBodySchema,
  },
  {
    method: "put",
    path: "/api/mappings/{id}/labels",
    tag: "Mappings",
    summary: "Ganti label sebuah mapping",
    responses: [
      jsonResponse(200, mappingResponseSchema, "Mapping dengan label terbaru."),
      errorResponse(400, "labelIds bukan array atau gagal menyimpan label."),
    ],
    pathParams: idParamsSchema,
    body: replaceMappingLabelsBodySchema,
  },

  // -------------------------------------------------------------------------
  // Contra keywords
  // -------------------------------------------------------------------------
  {
    method: "get",
    path: "/api/contra-keywords",
    tag: "Contra Keywords",
    summary: "Daftar kata kunci kontra",
    description:
      "Mode paginated aktif bila ada query `page`, `pageSize`, `search`, atau `paginated=true`; " +
      "selain itu mengembalikan daftar lengkap.",
    responses: [
      jsonResponse(
        200,
        z.union([
          contraKeywordPaginatedResponseSchema,
          contraKeywordListResponseSchema,
        ]),
        "Halaman kata kunci atau daftar lengkap."
      ),
      errorResponse(400, "Query tidak valid atau gagal membaca kata kunci."),
    ],
    query: listContraKeywordsQuerySchema,
  },
  {
    method: "post",
    path: "/api/contra-keywords",
    tag: "Contra Keywords",
    summary: "Tambah kata kunci kontra",
    description: "Keyword dinormalkan ke huruf kecil tanpa spasi tepi.",
    responses: [
      jsonResponse(200, contraKeywordResponseSchema, "Kata kunci baru."),
      errorResponse(400, "Keyword kosong, sudah ada, atau gagal menyimpan."),
    ],
    body: contraKeywordBodySchema,
  },
  {
    method: "patch",
    path: "/api/contra-keywords/{id}",
    tag: "Contra Keywords",
    summary: "Ubah kata kunci kontra",
    responses: [
      success(),
      errorResponse(400, "Keyword kosong, sudah ada, atau tidak ditemukan."),
    ],
    pathParams: idParamsSchema,
    body: contraKeywordBodySchema,
  },
  {
    method: "delete",
    path: "/api/contra-keywords/{id}",
    tag: "Contra Keywords",
    summary: "Hapus kata kunci kontra",
    responses: [success(), errorResponse(400, "Gagal menghapus kata kunci.")],
    pathParams: idParamsSchema,
  },
  {
    method: "post",
    path: "/api/contra-keywords/seed",
    tag: "Contra Keywords",
    summary: "Isi kata kunci kontra bawaan",
    description: "Hanya mengisi bila tabel kosong.",
    responses: [success(), errorResponse(400, "Gagal mengisi data bawaan.")],
  },

  // -------------------------------------------------------------------------
  // Keyword cleaning rules
  // -------------------------------------------------------------------------
  {
    method: "get",
    path: "/api/keyword-cleaning-rules",
    tag: "Keyword Cleaning Rules",
    summary: "Daftar aturan pembersih kata kunci",
    description:
      "Default mengelompokkan nilai menurut tipe; `?raw=true` mengembalikan baris mentah dengan pagination.",
    responses: [
      jsonResponse(
        200,
        z.union([
          keywordCleaningRulesResponseSchema,
          keywordCleaningRuleListResponseSchema,
        ]),
        "Aturan yang dikelompokkan (default) atau halaman baris mentah (`raw=true`)."
      ),
      errorResponse(400, "Query tidak valid atau gagal membaca aturan."),
    ],
    query: listKeywordCleaningRulesQuerySchema,
  },
  {
    method: "post",
    path: "/api/keyword-cleaning-rules",
    tag: "Keyword Cleaning Rules",
    summary: "Tambah aturan",
    responses: [
      jsonResponse(200, keywordCleaningRuleResponseSchema, "Aturan baru."),
      errorResponse(
        400,
        "Tipe/value tidak valid, nilai kosong, sudah ada, atau gagal menyimpan."
      ),
    ],
    body: createKeywordCleaningRuleBodySchema,
  },
  {
    method: "patch",
    path: "/api/keyword-cleaning-rules/{id}",
    tag: "Keyword Cleaning Rules",
    summary: "Ubah nilai aturan",
    responses: [
      success(),
      errorResponse(
        400,
        "Nilai kosong, sudah ada, aturan tidak ditemukan, atau gagal mengubah."
      ),
    ],
    pathParams: idParamsSchema,
    body: updateKeywordCleaningRuleBodySchema,
  },
  {
    method: "delete",
    path: "/api/keyword-cleaning-rules/{id}",
    tag: "Keyword Cleaning Rules",
    summary: "Hapus aturan",
    responses: [success(), errorResponse(400, "Gagal menghapus aturan.")],
    pathParams: idParamsSchema,
  },
  {
    method: "post",
    path: "/api/keyword-cleaning-rules/seed",
    tag: "Keyword Cleaning Rules",
    summary: "Isi aturan bawaan",
    description: "Hanya mengisi bila tabel kosong.",
    responses: [success(), errorResponse(400, "Gagal mengisi data bawaan.")],
  },

  // -------------------------------------------------------------------------
  // Sessions
  // -------------------------------------------------------------------------
  {
    method: "get",
    path: "/api/sessions",
    tag: "Sessions",
    summary: "Daftar session",
    description:
      "Mode paginated aktif bila ada query `page`, `pageSize`, `search`, atau `paginated=true`; " +
      "selain itu mengembalikan 50 session terakhir tanpa isi transaksi.",
    responses: [
      jsonResponse(
        200,
        z.union([sessionPageResponseSchema, sessionListResponseSchema]),
        "Halaman ringkasan session atau daftar session terbaru."
      ),
      errorResponse(400, "Query tidak valid atau gagal membaca session."),
    ],
    query: listSessionsQuerySchema,
  },
  {
    method: "post",
    path: "/api/sessions",
    tag: "Sessions",
    summary: "Buat session",
    responses: [
      jsonResponse(
        201,
        sessionRowSchema,
        "Session baru (baris telanjang, status 201)."
      ),
      errorResponse(400, "Nama session kosong."),
      errorResponse(500, "Gagal membuat session."),
    ],
    body: createSessionBodySchema,
  },
  {
    method: "get",
    path: "/api/sessions/{id}",
    tag: "Sessions",
    summary: "Detail session",
    responses: [
      jsonResponse(200, sessionRowSchema, "Baris session lengkap."),
      errorResponse(404, "Session tidak ditemukan."),
    ],
    pathParams: idParamsSchema,
  },
  {
    method: "patch",
    path: "/api/sessions/{id}",
    tag: "Sessions",
    summary: "Ubah session",
    description:
      "Bila hanya `name` yang dikirim, hanya nama yang diubah dan response `{ success: true }`. " +
      "Bila `data`/`images`/`metadata` ikut dikirim, field yang dikirim semuanya diperbarui dan " +
      "response berupa baris session.",
    responses: [
      jsonResponse(
        200,
        updateSessionResponseSchema,
        "`{ success: true }` (hanya rename) atau baris session yang diperbarui."
      ),
      errorResponse(
        400,
        "Body bukan JSON valid, nama kosong, atau session tidak ditemukan (rename)."
      ),
      errorResponse(404, "Session tidak ditemukan."),
    ],
    pathParams: idParamsSchema,
    body: updateSessionBodySchema,
  },
  {
    method: "delete",
    path: "/api/sessions/{id}",
    tag: "Sessions",
    summary: "Hapus session",
    description: "Gambar Cloudinary milik session ikut dihapus (best effort).",
    responses: [success(), errorResponse(404, "Session tidak ditemukan.")],
    pathParams: idParamsSchema,
  },

  // -------------------------------------------------------------------------
  // Classify & scan
  // -------------------------------------------------------------------------
  {
    method: "post",
    path: "/api/classify",
    tag: "Classify",
    summary: "Klasifikasi satu transaksi",
    responses: [
      jsonResponse(200, classifyResponseSchema, "Hasil klasifikasi AI."),
      errorResponse(400, "Item tidak ada."),
      errorResponse(500, "Klasifikasi gagal (provider AI error)."),
    ],
    body: classifyBodySchema,
  },
  {
    method: "post",
    path: "/api/classify/batch",
    tag: "Classify",
    summary: "Klasifikasi banyak transaksi",
    description:
      "Item diduplikasi (huruf kecil, trim) sebelum dipanggil; item yang gagal tidak ada di hasil.",
    responses: [
      jsonResponse(
        200,
        batchClassifyResponseSchema,
        "Hasil klasifikasi per item."
      ),
      errorResponse(400, "Items bukan array string."),
    ],
    body: batchClassifyBodySchema,
  },
  {
    method: "post",
    path: "/api/scan-receipt",
    tag: "Scan Receipt",
    summary: "Pindai gambar nota",
    description:
      'Semua gambar diproses paralel; baris hasil digabung dan diberi `source: "scan"`.',
    responses: [
      jsonResponse(
        200,
        scanReceiptResponseSchema,
        "Baris transaksi hasil pindaian."
      ),
      errorResponse(
        400,
        "Images bukan array yang valid, atau semua gambar gagal dibaca (`Gagal membaca nota: ...`)."
      ),
    ],
    body: scanReceiptBodySchema,
  },

  // -------------------------------------------------------------------------
  // Cloudinary
  // -------------------------------------------------------------------------
  {
    method: "post",
    path: "/api/cloudinary/upload",
    tag: "Cloudinary",
    summary: "Unggah gambar",
    description:
      "Base64 dibungkus sebagai `data:image/jpeg;base64,...` dan diunggah ke folder `finance-parser`.",
    responses: [
      jsonResponse(200, uploadImageResponseSchema, "URL aman gambar."),
      errorResponse(400, "Base64 tidak ada."),
      errorResponse(500, "Unggahan ke Cloudinary gagal."),
    ],
    body: uploadImageBodySchema,
  },
  {
    method: "post",
    path: "/api/cloudinary/delete",
    tag: "Cloudinary",
    summary: "Hapus gambar",
    description:
      "Public id diambil dari URL Cloudinary; URL di luar format `/upload/` gagal.",
    responses: [
      success(),
      errorResponse(400, "URL tidak ada."),
      errorResponse(500, "Penghapusan gagal."),
    ],
    body: deleteImageBodySchema,
  },
];

let cached: OpenApiDocument | undefined;

/** Dokumen OpenAPI lengkap; dibangun sekali lalu di-cache. */
export function getOpenApiDocument(): OpenApiDocument {
  cached ??= createOpenApiDocument(API_ROUTES, TAGS);
  return cached;
}
