"use client";

import { useState, useCallback } from "react";
import { Play, FileJson, X, CheckCircle, Eye, ArrowLeft, ClipboardCopy, ClipboardCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import Swal from "sweetalert2";
import { toast } from "sonner";
import { ChatParseBatch } from "@/types";
import PROMPTS from "@/data/ai-prompts.json";

const RECEIPT_TRANSLATE_PROMPT_ID = "receipt_translate";

const getPromptText = (id: string): string | null => {
  const prompt = PROMPTS.find((p) => p.id === id);
  return prompt?.text ?? null;
};

interface ManualJsonInputProps {
  value?: string;
  onChange?: (value: string) => void;
  onParse?: (rows: { date: string | null; item: string; amount: number }[], batchName: string) => void;
  onClearOutput?: () => void;
  onRemoveBatch?: (batchName: string) => void;
  parseBatches?: ChatParseBatch[];
  onParseBatchesChange?: (batches: ChatParseBatch[]) => void;
}

export function ManualJsonInput({ value, onChange, onParse, onClearOutput, onRemoveBatch, parseBatches: externalBatches, onParseBatchesChange }: ManualJsonInputProps) {
  const [internalJsonText, setInternalJsonText] = useState("");
  const [internalBatches, setInternalBatches] = useState<ChatParseBatch[]>([]);
  const [reviewingBatchId, setReviewingBatchId] = useState<string | null>(null);
  const [promptCopied, setPromptCopied] = useState(false);

  const jsonText = value !== undefined ? value : internalJsonText;
  const batches = externalBatches ?? internalBatches;
  const reviewingBatch = reviewingBatchId ? batches.find(b => b.id === reviewingBatchId) : null;

  const setBatches = useCallback((updater: ChatParseBatch[] | ((prev: ChatParseBatch[]) => ChatParseBatch[])) => {
    if (onParseBatchesChange) {
      const newVal = typeof updater === "function" ? updater(externalBatches ?? []) : updater;
      onParseBatchesChange(newVal);
    } else {
      setInternalBatches(updater as ChatParseBatch[] | ((prev: ChatParseBatch[]) => ChatParseBatch[]));
    }
  }, [externalBatches, onParseBatchesChange]);

  const setJsonText = (text: string) => {
    setInternalJsonText(text);
    if (onChange) onChange(text);
  };

  const handleParse = () => {
    if (!onParse || !jsonText.trim()) return;

    try {
      let cleanJson = jsonText.trim();
      if (cleanJson.startsWith("```json")) {
        cleanJson = cleanJson.replace(/^```json/, "").replace(/```$/, "").trim();
      } else if (cleanJson.startsWith("```")) {
        cleanJson = cleanJson.replace(/^```/, "").replace(/```$/, "").trim();
      }

      const parsed = JSON.parse(cleanJson);
      if (!Array.isArray(parsed)) {
        throw new Error("JSON harus berupa array []");
      }

      const currentHighest = batches.reduce((max, b) => {
        const match = b.name.match(/^JSON (\d+)$/);
        return match?.[1] ? Math.max(max, parseInt(match[1])) : max;
      }, 0);

      const batchName = `JSON ${currentHighest + 1}`;
      const lines = jsonText.split("\n").filter(l => l.trim());

      const newBatch: ChatParseBatch = {
        id: crypto.randomUUID(),
        name: batchName,
        textPreview: lines.slice(0, 3).join("\n"),
        fullText: jsonText,
        lineCount: parsed.length,
        isParsed: true,
      };

      setBatches(prev => [...prev, newBatch]);
      onParse(parsed, batchName);
      setJsonText("");
    } catch (e: unknown) {
      alert("Invalid JSON: " + (e instanceof Error ? e.message : String(e)));
    }
  };

  const handleRemoveBatch = async (batch: ChatParseBatch) => {
    const result = await Swal.fire({
      title: "Hapus JSON Input?",
      text: `"${batch.name}" akan dihapus beserta hasil parsingnya dari tabel.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "var(--destructive)",
      cancelButtonColor: "var(--muted-foreground)",
      confirmButtonText: "Ya, Hapus!",
      cancelButtonText: "Batal",
      background: "var(--background)",
      color: "var(--foreground)",
      customClass: { popup: "border border-border rounded-lg" },
    });
    if (!result.isConfirmed) return;
    if (reviewingBatchId === batch.id) setReviewingBatchId(null);
    setBatches(prev => prev.filter(b => b.id !== batch.id));
    if (onRemoveBatch) onRemoveBatch(batch.name);
  };

  const handleCopyPrompt = async () => {
    const promptText = getPromptText(RECEIPT_TRANSLATE_PROMPT_ID);
    if (!promptText) {
      toast.error(`Prompt "${RECEIPT_TRANSLATE_PROMPT_ID}" tidak ditemukan.`);
      return;
    }

    try {
      await navigator.clipboard.writeText(promptText);
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 1500);
      toast.success("Prompt nota disalin ke clipboard.");
    } catch {
      toast.error("Gagal menyalin prompt ke clipboard.");
    }
  };

  const handleClearAll = () => {
    setBatches([]);
    if (onClearOutput) onClearOutput();
  };

  return (
    <div className="flex h-full flex-col bg-card">
      <div className="flex shrink-0 flex-col gap-3 border-b px-4 py-3">
        <div className="flex items-center gap-2 font-semibold">
          <FileJson className="h-4 w-4 text-primary" />
          <span>JSON Input</span>
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopyPrompt}
            className="ml-auto h-7 text-xs px-2 font-normal"
            title="Salin prompt AI untuk translate singkatan nota"
          >
            {promptCopied ? (
              <ClipboardCheck className="mr-1 h-3.5 w-3.5 text-primary" />
            ) : (
              <ClipboardCopy className="mr-1 h-3.5 w-3.5" />
            )}
            Prompt
          </Button>
        </div>

        {reviewingBatch ? (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setReviewingBatchId(null)}
              className="h-8 text-xs px-2.5"
            >
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
              Kembali
            </Button>
            <span className="text-sm font-medium text-muted-foreground">
              {reviewingBatch.name} — Review
            </span>
            <span className="text-[10px] text-muted-foreground">
              ({reviewingBatch.lineCount} items)
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              onClick={handleParse}
              disabled={!jsonText.trim()}
              className="h-8"
            >
              <Play className="mr-2 h-3.5 w-3.5" />
              Parse JSON
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setJsonText("")}
              disabled={!jsonText}
              className="h-8 text-xs px-2.5"
              title="Hapus teks JSON"
            >
              Clear Input
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleClearAll}
              disabled={batches.length === 0}
              className="h-8 text-xs px-2.5 text-destructive hover:text-destructive border-destructive/20"
              title="Hapus semua hasil parsing dari tabel"
            >
              Clear Output
            </Button>
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 p-4 overflow-y-auto flex flex-col gap-6">
        {reviewingBatch ? (
          <Textarea
            readOnly
            value={reviewingBatch.fullText || reviewingBatch.textPreview || ""}
            className="flex-1 min-h-[200px] resize-none border-0 bg-muted/30 p-3 shadow-none focus-visible:ring-0 font-mono text-xs"
          />
        ) : (
          <>
            <div className="flex-1 min-h-[200px] flex flex-col">
              <span className="text-sm font-medium mb-2 block">Paste JSON:</span>
              <Textarea
                placeholder='[&#10;  { "date": "2024-05-20", "item": "Makan Siang", "amount": -25000 }&#10;]'
                className="flex-1 font-mono text-xs resize-none"
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
              />
            </div>

            {batches.length > 0 && (
              <div className="flex flex-col gap-2 border-t pt-4">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Riwayat JSON</span>
                <div className="flex flex-col gap-2">
                  {batches.map((batch) => (
                    <div
                      key={batch.id}
                      className="group relative flex items-start gap-3 rounded-lg border bg-muted/30 p-3 hover:bg-muted/50 transition-colors"
                    >
                      <div className="mt-0.5 shrink-0">
                        <FileJson className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{batch.name}</span>
                          {batch.isParsed && (
                            <CheckCircle className="h-3.5 w-3.5 text-primary shrink-0" />
                          )}
                          <span className="text-[10px] text-muted-foreground">
                            {batch.lineCount} items
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2 whitespace-pre-line font-mono">
                          {batch.textPreview}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => setReviewingBatchId(batch.id)}
                          className="text-muted-foreground hover:text-foreground p-1 rounded transition-colors opacity-0 group-hover:opacity-100"
                          title="Lihat detail JSON"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleRemoveBatch(batch)}
                          className="bg-black/60 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                          title="Hapus batch ini dan datanya dari tabel"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
