/** A row pasted into the manual JSON input. */
export type ParsedRow = { date: string | null; item: string; amount: number };

/**
 * Collects every JSON array body found in pasted chat output.
 * Handles the shapes ChatGPT/Gemini like to produce: one or more ```json```
 * blocks, and arrays wrapped in prose when the code block was copied loosely.
 */
function extractArrayBodies(raw: string): string[] {
  const blocks: string[] = [];
  const fenceRegex = /```(?:json)?\s*([\s\S]*?)```/gi;

  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(raw)) !== null) {
    const body = match[1]?.trim();
    if (body?.startsWith("[")) blocks.push(body);
  }
  if (blocks.length > 0) return blocks;

  // No fences: fall back to bracket-balanced slices so stray commentary
  // ("Berikut hasilnya:") does not break the parse.
  let depth = 0;
  let start = -1;
  for (let i = 0; i < raw.length; i += 1) {
    const char = raw[i];
    if (char === "[") {
      if (depth === 0) start = i;
      depth += 1;
    } else if (char === "]") {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        blocks.push(raw.slice(start, i + 1));
        start = -1;
      }
    }
  }
  return blocks;
}

/**
 * Parses pasted AI output into transaction rows. Tries a plain JSON array
 * first (the clean case), then merges every array block it can find, so a
 * multi-block answer from a long receipt still lands in one batch.
 * Throws when nothing parseable is present.
 */
export function parseAiJsonRows(raw: string): ParsedRow[] {
  const trimmed = raw.trim();

  try {
    const direct: unknown = JSON.parse(trimmed);
    if (Array.isArray(direct)) return direct as ParsedRow[];
  } catch {
    // handled by the block extraction below
  }

  const rows = extractArrayBodies(trimmed).flatMap((block) => {
    try {
      const parsed: unknown = JSON.parse(block);
      return Array.isArray(parsed) ? (parsed as ParsedRow[]) : [];
    } catch {
      // Skip a truncated block instead of losing the readable ones.
      return [];
    }
  });

  if (rows.length === 0) {
    throw new Error("JSON harus berupa array []");
  }
  return rows;
}
