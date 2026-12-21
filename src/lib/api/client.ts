/**
 * Browser-side API client. Every function mirrors a service function in
 * `src/services/*` and returns the same `{ data } | { error }` shape the
 * server actions used to, so callers keep checking `result.error`.
 *
 * All traffic goes through `/api/*` route handlers (visible in the Network
 * tab). Types are imported type-only so no server code reaches the bundle.
 */
import type * as accounts from "@/services/accounts";
import type * as aiSettings from "@/services/ai-settings";
import type * as auth from "@/services/auth";
import type * as categories from "@/services/categories";
import type * as classify from "@/services/classify";
import type * as contraKeywords from "@/services/contra-keywords";
import type * as keywordCleaningRules from "@/services/keyword-cleaning-rules";
import type * as labels from "@/services/labels";
import type * as mappings from "@/services/mappings";
import type * as scanReceipt from "@/services/scan-receipt";
import type * as sessions from "@/services/sessions";
import type { LabelColorFields } from "@/features/labels/label-colors";
import type { KeywordCleaningRuleType } from "@/lib/keyword-utils";
import type { CategorySign, SessionImage, TransactionRow } from "@/types";

export type { AiProviderType, AiSettingsConfig } from "@/services/ai-settings";

/** Resolved return type of a service function. */
type Result<F extends (...args: never[]) => unknown> = Awaited<ReturnType<F>>;

type ErrorBody = { error?: unknown };

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers: { "Content-Type": "application/json", ...init.headers },
    });
  } catch (error) {
    console.error(`API request failed: ${init.method ?? "GET"} ${url}`, error);
    return { error: "Network error" } as T;
  }

  const payload = (await res.json().catch(() => null)) as unknown;
  if (res.ok) return payload as T;

  const message =
    payload && typeof (payload as ErrorBody).error === "string"
      ? (payload as { error: string }).error
      : `Request failed (${res.status})`;
  return { error: message } as T;
}

function post<T>(url: string, body?: unknown): Promise<T> {
  return request<T>(
    url,
    body === undefined
      ? { method: "POST" }
      : { method: "POST", body: JSON.stringify(body) }
  );
}

function patch<T>(url: string, body: unknown): Promise<T> {
  return request<T>(url, { method: "PATCH", body: JSON.stringify(body) });
}

/** Appends defined, non-empty params as a query string. */
function withQuery(url: string, params: Record<string, unknown>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    sp.set(key, String(value));
  }
  const qs = sp.toString();
  return qs ? `${url}?${qs}` : url;
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export function login(password: string): Promise<Result<typeof auth.login>> {
  return post("/api/auth", { password });
}

export function logout(): Promise<Result<typeof auth.logout>> {
  return post("/api/auth/logout");
}

export async function checkAuth(): Promise<boolean> {
  const res = await request<{ authenticated?: boolean }>("/api/auth");
  return res.authenticated === true;
}

// ---------------------------------------------------------------------------
// AI settings
// ---------------------------------------------------------------------------

export function getAiSettings(): Promise<aiSettings.AiSettingsConfig> {
  return request("/api/ai-settings");
}

export async function saveAiSettings(
  settings: aiSettings.AiSettingsConfig
): Promise<void> {
  await request("/api/ai-settings", {
    method: "PUT",
    body: JSON.stringify(settings),
  });
}

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------

export function getAccounts(): Promise<Result<typeof accounts.getAccounts>> {
  return request("/api/accounts");
}

export function addAccount(
  name: string
): Promise<Result<typeof accounts.addAccount>> {
  return post("/api/accounts", { name });
}

export function updateAccount(
  id: string,
  name: string
): Promise<Result<typeof accounts.updateAccount>> {
  return patch(`/api/accounts/${encodeURIComponent(id)}`, { name });
}

export function deleteAccount(
  id: string
): Promise<Result<typeof accounts.deleteAccount>> {
  return request(`/api/accounts/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export function getCategories(): Promise<
  Result<typeof categories.getCategories>
> {
  return request("/api/categories");
}

export function addCategory(
  name: string,
  signType?: CategorySign
): Promise<Result<typeof categories.addCategory>> {
  return post("/api/categories", { name, signType });
}

export function updateCategory(
  id: string,
  name: string,
  signType?: CategorySign
): Promise<Result<typeof categories.updateCategory>> {
  return patch(`/api/categories/${encodeURIComponent(id)}`, { name, signType });
}

export function deleteCategory(
  id: string
): Promise<Result<typeof categories.deleteCategory>> {
  return request(`/api/categories/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

// ---------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------

export function getLabels(): Promise<Result<typeof labels.getLabels>> {
  return request("/api/labels");
}

export function createLabel(
  name: string,
  colors: LabelColorFields = {}
): Promise<Result<typeof labels.createLabel>> {
  return post("/api/labels", { name, ...colors });
}

export function updateLabel(
  id: string,
  name: string,
  colors?: LabelColorFields
): Promise<Result<typeof labels.updateLabel>> {
  return patch(`/api/labels/${encodeURIComponent(id)}`, {
    name,
    ...(colors ?? {}),
  });
}

export function deleteLabel(
  id: string
): Promise<Result<typeof labels.deleteLabel>> {
  return request(`/api/labels/${encodeURIComponent(id)}`, { method: "DELETE" });
}

// ---------------------------------------------------------------------------
// Keyword mappings
// ---------------------------------------------------------------------------

export function getMappings(
  options?: Parameters<typeof mappings.getMappings>[0]
): Promise<Result<typeof mappings.getMappings>> {
  return request(
    withQuery("/api/mappings", {
      page: options?.page,
      search: options?.search,
      categoryId: options?.categoryId,
      sortBy: options?.sortBy,
      sortOrder: options?.sortOrder,
    })
  );
}

export function getAllMappings(): Promise<
  Result<typeof mappings.getAllMappings>
> {
  return request("/api/mappings?all=true");
}

export function addMapping(
  keyword: string,
  categoryId?: string | null,
  options?: string | { labelIds?: string[]; createdBy?: string }
): Promise<Result<typeof mappings.addMapping>> {
  const body: Record<string, unknown> = { keyword };
  if (categoryId !== undefined && categoryId !== null)
    body.categoryId = categoryId;

  if (typeof options === "string") {
    body.createdBy = options;
  } else if (options) {
    // Only send labelIds when the caller passed the option, so category-only
    // updates never wipe stored labels (same contract as the service).
    if ("labelIds" in options) body.labelIds = options.labelIds ?? [];
    if (options.createdBy !== undefined) body.createdBy = options.createdBy;
  }
  return post("/api/mappings", body);
}

export function batchAddMappings(
  items: { keyword: string; categoryId: string }[],
  createdBy: string = "user"
): Promise<Result<typeof mappings.batchAddMappings>> {
  return post("/api/mappings/batch", { mappings: items, createdBy });
}

export function updateMapping(
  id: string,
  newKeyword: string,
  newCategoryId?: string | null,
  labelIds?: string[]
): Promise<Result<typeof mappings.updateMapping>> {
  return patch(`/api/mappings/${encodeURIComponent(id)}`, {
    keyword: newKeyword,
    ...(newCategoryId !== undefined && { categoryId: newCategoryId }),
    ...(labelIds !== undefined && { labelIds }),
  });
}

export function deleteMapping(
  id: string
): Promise<Result<typeof mappings.deleteMapping>> {
  return request(`/api/mappings/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function updateMappingLabels(
  id: string,
  labelIds: string[],
  updatedBy: string = "user"
): Promise<Result<typeof mappings.updateMappingLabels>> {
  return request(`/api/mappings/${encodeURIComponent(id)}/labels`, {
    method: "PUT",
    body: JSON.stringify({ labelIds, updatedBy }),
  });
}

export function upsertMappingLabelsByKeyword(
  keyword: string,
  labelIds: string[],
  createdBy: string = "user"
): Promise<Result<typeof mappings.upsertMappingLabelsByKeyword>> {
  return request("/api/mappings/labels", {
    method: "PUT",
    body: JSON.stringify({ keyword, labelIds, createdBy }),
  });
}

export function cleanupMappings(): Promise<
  Result<typeof mappings.cleanupMappings>
> {
  return post("/api/mappings/cleanup");
}

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------

export async function getSessions(): Promise<
  Result<typeof sessions.getSessions>
> {
  const res = await request<{ data?: Result<typeof sessions.getSessions> }>(
    "/api/sessions"
  );
  return res.data ?? [];
}

export function getSessionsPaginated(
  options?: Parameters<typeof sessions.getSessionsPaginated>[0]
): Promise<Result<typeof sessions.getSessionsPaginated>> {
  return request(
    withQuery("/api/sessions", {
      paginated: true,
      page: options?.page,
      pageSize: options?.pageSize,
      search: options?.search,
      sortBy: options?.sortBy,
      sortOrder: options?.sortOrder,
    })
  );
}

export async function getSessionById(
  id: string
): Promise<Result<typeof sessions.getSessionById>> {
  return request(`/api/sessions/${encodeURIComponent(id)}`);
}

export async function createSession(
  name: string,
  data: TransactionRow[] = [],
  images: (string | SessionImage)[] = [],
  metadata: Record<string, unknown> = {}
): Promise<Result<typeof sessions.createSession>> {
  return post("/api/sessions", { name, data, images, metadata });
}

export async function updateSession(
  id: string,
  updates: Parameters<typeof sessions.updateSession>[1]
): Promise<Result<typeof sessions.updateSession>> {
  return patch(`/api/sessions/${encodeURIComponent(id)}`, updates);
}

export function updateSessionName(
  id: string,
  name: string
): Promise<Result<typeof sessions.updateSessionName>> {
  return patch(`/api/sessions/${encodeURIComponent(id)}`, { name });
}

export async function deleteSession(id: string): Promise<boolean> {
  const res = await request<{ success?: boolean }>(
    `/api/sessions/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
  return res.success === true;
}

// ---------------------------------------------------------------------------
// Contra keywords
// ---------------------------------------------------------------------------

export function getContraKeywords(): Promise<
  Result<typeof contraKeywords.getContraKeywords>
> {
  return request("/api/contra-keywords");
}

export function getContraKeywordsPaginated(
  options?: Parameters<typeof contraKeywords.getContraKeywordsPaginated>[0]
): Promise<Result<typeof contraKeywords.getContraKeywordsPaginated>> {
  return request(
    withQuery("/api/contra-keywords", {
      paginated: true,
      page: options?.page,
      pageSize: options?.pageSize,
      search: options?.search,
      sortBy: options?.sortBy,
      sortOrder: options?.sortOrder,
    })
  );
}

export function addContraKeyword(
  keyword: string
): Promise<Result<typeof contraKeywords.addContraKeyword>> {
  return post("/api/contra-keywords", { keyword });
}

export function updateContraKeyword(
  id: string,
  keyword: string
): Promise<Result<typeof contraKeywords.updateContraKeyword>> {
  return patch(`/api/contra-keywords/${encodeURIComponent(id)}`, { keyword });
}

export function deleteContraKeyword(
  id: string
): Promise<Result<typeof contraKeywords.deleteContraKeyword>> {
  return request(`/api/contra-keywords/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function seedDefaultContraKeywords(): Promise<
  Result<typeof contraKeywords.seedDefaultContraKeywords>
> {
  return post("/api/contra-keywords/seed");
}

// ---------------------------------------------------------------------------
// Keyword cleaning rules
// ---------------------------------------------------------------------------

export function getKeywordCleaningRules(): Promise<
  Result<typeof keywordCleaningRules.getKeywordCleaningRules>
> {
  return request("/api/keyword-cleaning-rules");
}

export function getKeywordCleaningRulesRaw(
  options?: Parameters<
    typeof keywordCleaningRules.getKeywordCleaningRulesRaw
  >[0]
): Promise<Result<typeof keywordCleaningRules.getKeywordCleaningRulesRaw>> {
  return request(
    withQuery("/api/keyword-cleaning-rules", {
      raw: true,
      page: options?.page,
      pageSize: options?.pageSize,
      search: options?.search,
      sortBy: options?.sortBy,
      sortOrder: options?.sortOrder,
      type: options?.type,
    })
  );
}

export function addKeywordCleaningRule(
  type: KeywordCleaningRuleType,
  value: string
): Promise<Result<typeof keywordCleaningRules.addKeywordCleaningRule>> {
  return post("/api/keyword-cleaning-rules", { type, value });
}

export function updateKeywordCleaningRule(
  id: string,
  value: string
): Promise<Result<typeof keywordCleaningRules.updateKeywordCleaningRule>> {
  return patch(`/api/keyword-cleaning-rules/${encodeURIComponent(id)}`, {
    value,
  });
}

export function deleteKeywordCleaningRule(
  id: string
): Promise<Result<typeof keywordCleaningRules.deleteKeywordCleaningRule>> {
  return request(`/api/keyword-cleaning-rules/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function seedDefaultKeywordCleaningRules(): Promise<
  Result<typeof keywordCleaningRules.seedDefaultKeywordCleaningRules>
> {
  return post("/api/keyword-cleaning-rules/seed");
}

// ---------------------------------------------------------------------------
// AI classification & receipt scanning
// ---------------------------------------------------------------------------

export async function classifyTransaction(
  item: string,
  aiConfig?: Parameters<typeof classify.classifyTransaction>[1]
): Promise<Result<typeof classify.classifyTransaction>> {
  const res = await request<{
    data?: Result<typeof classify.classifyTransaction>;
  }>("/api/classify", {
    method: "POST",
    body: JSON.stringify({ item, aiConfig }),
  });
  // The service throws when classification fails; keep that contract.
  if (!res.data) {
    throw new Error(
      "error" in res ? String(res.error) : "Classification failed"
    );
  }
  return res.data;
}

export async function batchClassifyTransactions(
  items: string[],
  aiConfig?: Parameters<typeof classify.batchClassifyTransactions>[1]
): Promise<Result<typeof classify.batchClassifyTransactions>> {
  const res = await request<{
    data?: Record<string, Result<typeof classify.classifyTransaction>>;
  }>("/api/classify/batch", {
    method: "POST",
    body: JSON.stringify({ items, aiConfig }),
  });
  return new Map(Object.entries(res.data ?? {}));
}

export async function scanReceiptImages(
  images: Parameters<typeof scanReceipt.scanReceiptImages>[0],
  translateNames: boolean = false,
  aiConfig?: Parameters<typeof scanReceipt.scanReceiptImages>[2]
): Promise<Result<typeof scanReceipt.scanReceiptImages>> {
  const res = await request<{ data?: TransactionRow[]; parsedIds?: string[] }>(
    "/api/scan-receipt",
    {
      method: "POST",
      body: JSON.stringify({ images, translateNames, aiConfig }),
    }
  );
  if (!res.data) {
    return {
      success: false,
      error: "error" in res ? String(res.error) : "Scan failed",
    };
  }
  return { success: true, data: res.data, parsedIds: res.parsedIds ?? [] };
}

// ---------------------------------------------------------------------------
// Cloudinary
// ---------------------------------------------------------------------------

export async function uploadImageToCloudinary(
  base64: string
): Promise<string | null> {
  const res = await request<{ data?: string }>("/api/cloudinary/upload", {
    method: "POST",
    body: JSON.stringify({ base64 }),
  });
  return typeof res.data === "string" ? res.data : null;
}

export async function deleteImageFromCloudinary(url: string): Promise<boolean> {
  const res = await request<{ success?: boolean }>("/api/cloudinary/delete", {
    method: "POST",
    body: JSON.stringify({ url }),
  });
  return res.success === true;
}
