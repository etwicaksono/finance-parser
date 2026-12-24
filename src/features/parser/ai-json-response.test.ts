import { describe, expect, it } from "vitest";
import { parseAiJsonRows } from "./ai-json-response";

const row = { date: "2024-05-20", item: "Nasi Goreng => 25k", amount: -25000 };
const row2 = { date: null, item: "Biaya Pengiriman => 8k", amount: -8000 };

describe("parseAiJsonRows", () => {
  it("accepts a plain JSON array", () => {
    expect(parseAiJsonRows(JSON.stringify([row]))).toEqual([row]);
  });

  it("accepts an array wrapped in a ```json block with chat prose", () => {
    const pasted = `Berikut hasilnya:\n\`\`\`json\n[\n  ${JSON.stringify(row)},\n  ${JSON.stringify(row2)}\n]\n\`\`\`\nSemoga membantu!`;
    expect(parseAiJsonRows(pasted)).toEqual([row, row2]);
  });

  it("merges several fenced blocks from a long answer", () => {
    const pasted =
      `\`\`\`json\n[${JSON.stringify(row)}]\n\`\`\`\n` +
      `\`\`\`json\n[${JSON.stringify(row2)}]\n\`\`\``;
    expect(parseAiJsonRows(pasted)).toEqual([row, row2]);
  });

  it("extracts an unfenced array that sits between sentences", () => {
    const pasted = `Item yang terbaca: ${JSON.stringify([row])} — ada 1 item.`;
    expect(parseAiJsonRows(pasted)).toEqual([row]);
  });

  it("keeps the readable blocks when the last one is truncated", () => {
    const pasted =
      `\`\`\`json\n[${JSON.stringify(row)}]\n\`\`\`\n` +
      `\`\`\`json\n[{"date": "2024-05-20", "item": "Potong"`;
    expect(parseAiJsonRows(pasted)).toEqual([row]);
  });

  it("throws when nothing parseable is present", () => {
    expect(() => parseAiJsonRows("Maaf, nota tidak bisa dibaca.")).toThrow(
      "JSON harus berupa array []",
    );
    expect(() => parseAiJsonRows(JSON.stringify({ item: "Bukan array" }))).toThrow(
      "JSON harus berupa array []",
    );
  });
});
