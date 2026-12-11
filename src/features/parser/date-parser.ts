export interface DateExtraction {
  date: string;
  isAmbiguous: boolean;
}

/**
 * Extracts a WhatsApp timestamp from the beginning of a line.
 * Formats supported:
 * - [5/16, 11:38] -> [M/D, HH:mm]
 * - [16/05/26, 11:38:00] -> [DD/MM/YY, HH:mm:ss]
 * - [16/05/2026, 11:38] -> [DD/MM/YYYY, HH:mm]
 *
 * The WhatsApp copy format uses M/D for short timestamps with a comma and time.
 * Returns DateExtraction or null.
 */
export function extractChatDate(
  line: string,
  defaultYear: number = new Date().getFullYear(),
  format: "auto" | "whatsapp-copy" = "auto",
): DateExtraction | null {
  const match = line.match(/^\[(.*?)\]/);
  if (!match) return null;

  const content = match[1] || ""; // e.g. "5/16, 11:38"
  if (format === "whatsapp-copy") {
    const shortTimestamp = content.match(/^(\d{1,2})\/(\d{1,2}),\s*\d{1,2}:\d{1,2}\s*$/);
    if (shortTimestamp) {
      const [, month, day] = shortTimestamp;
      const date = formatIso(defaultYear, Number(month), Number(day));
      if (date) return { date, isAmbiguous: false };
    }
  }

  const datePart = content.split(/[, ]+/)[0];
  if (!datePart) return null;

  const parts = datePart.split(/[-/.]/).map(Number);
  const p0 = parts[0] as number;
  const p1 = parts[1] as number;
  const p2 = parts[2] as number;

  let d = 1, m = 1, y = defaultYear;

  if (parts.length === 2) {
    if (p0 > 12) {
      d = p0;
      m = p1;
    } else if (p1 > 12) {
      m = p0;
      d = p1;
    } else {
      d = p0;
      m = p1;
    }
  } else if (parts.length === 3) {
    if (p0 > 12) {
      d = p0;
      m = p1;
    } else if (p1 > 12) {
      m = p0;
      d = p1;
    } else {
      d = p0;
      m = p1;
    }
    y = p2;
    if (y < 100) y += 2000;
  } else {
    return null;
  }

  const isoDate = formatIso(y, m, d);
  if (!isoDate) return null;

  return {
    date: isoDate,
    isAmbiguous: d <= 12 && m <= 12 && d !== m
  };
}

/**
 * Extracts an explicit override date from the text message.
 * Matches formats like: 14/05/2026, 14-05-2026, Kamis, 14-05-2026, 14 Mei 2026
 * If found, returns DateExtraction, else null.
 */
export function extractExplicitDate(text: string, defaultYear: number = new Date().getFullYear()): DateExtraction | null {
  // Regex to match DD/MM/YYYY or DD-MM-YYYY or DD/MM/YY
  const regex = /\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/;
  const match = text.match(regex);
  if (match) {
    let d = parseInt(match[1] || "1", 10);
    let m = parseInt(match[2] || "1", 10);
    let y = parseInt(match[3] || "2000", 10);

    const originalD = d;
    const originalM = m;

    if (y < 100) y += 2000;
    if (m > 12 && d <= 12) {
      const temp = d;
      d = m;
      m = temp;
    }
    const isoDate = formatIso(y, m, d);
    if (!isoDate) return null;
    return {
      date: isoDate,
      isAmbiguous: originalD <= 12 && originalM <= 12 && originalD !== originalM
    };
  }

  // Textual dates: 14 May 2026, 14 Mei 2026, 14 Mei
  const textRegex = /\b(\d{1,2})\s+(Jan|Feb|Mar|Apr|Mei|May|Jun|Jul|Agu|Aug|Sep|Okt|Oct|Nov|Des|Dec)[a-z]*(?:\s+(\d{2,4}))?\b/i;
  const textMatch = text.match(textRegex);
  if (textMatch) {
    const d = parseInt(textMatch[1] || "1", 10);
    const mStr = (textMatch[2] || "jan").toLowerCase();
    const months: Record<string, number> = {
      jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6,
      jul: 7, agu: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12
    };
    const m = months[mStr] || 1;
    let y = textMatch[3] ? parseInt(textMatch[3], 10) : defaultYear;
    if (y < 100) y += 2000;
    
    const isoDate = formatIso(y, m, d);
    if (!isoDate) return null;

    // Textual dates are never ambiguous because the month is explicitly named
    return {
      date: isoDate,
      isAmbiguous: false
    };
  }

  return null;
}

function formatIso(y: number, m: number, d: number): string | null {
  if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
  // Basic validation
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${y}-${pad(m)}-${pad(d)}`;
}

/**
 * Checks if the given text is solely a date declaration.
 * This prevents a line like "Kamis, 14-05-2026" from being parsed as a transaction.
 */
export function isJustDate(text: string): boolean {
  const dayNames = "(?:senin|selasa|rabu|kamis|jumat|sabtu|minggu|monday|tuesday|wednesday|thursday|friday|saturday|sunday)";
  const numericDate = "\\d{1,2}[-/\\s.]+\\d{1,2}(?:[-/\\s.]+\\d{2,4})?";
  const textDate = "\\d{1,2}\\s+(?:jan|feb|mar|apr|mei|may|jun|jul|agu|aug|sep|okt|oct|nov|des|dec)[a-z]*(?:\\s+\\d{2,4})?";
  const regex = new RegExp(`^(?:${dayNames}\\s*,?\\s*)?(?:${numericDate}|${textDate})$`, "i");
  return regex.test(text.trim());
}

/**
 * Checks if a given ISO date string (YYYY-MM-DD) is ambiguous,
 * meaning both the month and day parts are <= 12 and not equal.
 */
export function isIsoDateAmbiguous(isoDate: string | null | undefined): boolean {
  if (!isoDate) return false;
  const parts = isoDate.split("-");
  if (parts.length !== 3) return false;
  const m = parseInt(parts[1] || "1", 10);
  const d = parseInt(parts[2] || "1", 10);
  return m <= 12 && d <= 12 && m !== d;
}
