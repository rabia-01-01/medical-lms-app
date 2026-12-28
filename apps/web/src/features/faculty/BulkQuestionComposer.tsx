import React, { useState } from "react";
import type {
  BulkQuestionAuthoringResultDto,
  DifficultyLevel,
  ExamTrackCode,
  OptionKey,
  QuestionAuthoringInput,
} from "@MedPrep/api-contracts";
import { apiClient } from "../../shared/api/client";
import { AlertCircle, CheckCircle2, FileUp, Plus, Trash2 } from "lucide-react";

const NEET_SECTIONS = ["NEET_PHYSICS", "NEET_CHEMISTRY", "NEET_BIOLOGY"];
const IMAT_SECTIONS = ["IMAT_READING", "IMAT_LOGIC", "IMAT_BIO", "IMAT_CHEM", "IMAT_MATH_PHYS"];

interface BulkRow {
  id: string;
  questionText: string;
  options: Record<OptionKey, string>;
  correctOptionKey: OptionKey;
  explanation: string;
  sourceReference: string;
}

function createEmptyRow(index: number): BulkRow {
  return {
    id: `row-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    questionText: "",
    options: { A: "", B: "", C: "", D: "", E: "" },
    correctOptionKey: "A",
    explanation: "",
    sourceReference: "",
  };
}

interface BulkQuestionComposerProps {
  defaultTrack: ExamTrackCode;
  onSaved: (result: BulkQuestionAuthoringResultDto) => void;
  onCancel?: () => void;
}

export const BulkQuestionComposer: React.FC<BulkQuestionComposerProps> = ({
  defaultTrack,
  onSaved,
  onCancel,
}) => {
  const [examTrack, setExamTrack] = useState<ExamTrackCode>(defaultTrack);
  const [sectionCode, setSectionCode] = useState<string>(
    defaultTrack === "IMAT" ? "IMAT_BIO" : "NEET_BIOLOGY",
  );
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("MEDIUM");
  const [rows, setRows] = useState<BulkRow[]>(() =>
    Array.from({ length: 3 }, (_, idx) => createEmptyRow(idx)),
  );
  const [publishCount, setPublishCount] = useState<number>(3);
  const [pasteInput, setPasteInput] = useState("");
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const optionKeys: OptionKey[] =
    examTrack === "NEET_UG" ? ["A", "B", "C", "D"] : ["A", "B", "C", "D", "E"];
  const sectionOptions = examTrack === "NEET_UG" ? NEET_SECTIONS : IMAT_SECTIONS;

  const handleTrackChange = (next: ExamTrackCode) => {
    setExamTrack(next);
    setSectionCode(next === "IMAT" ? "IMAT_BIO" : "NEET_BIOLOGY");
    if (next === "NEET_UG") {
      setRows((prev) =>
        prev.map((r) => (r.correctOptionKey === "E" ? { ...r, correctOptionKey: "A" } : r)),
      );
    }
  };

  const addRows = (countToAdd: number) => {
    setErrorMsg(null);
    setRows((prev) => {
      const remaining = Math.max(0, 50 - prev.length);
      const actual = Math.min(countToAdd, remaining);
      if (actual === 0) return prev;
      return [
        ...prev,
        ...Array.from({ length: actual }, (_, i) => createEmptyRow(prev.length + i)),
      ];
    });
  };

  const removeRow = (id: string) => {
    setRows((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((r) => r.id !== id);
    });
  };

  const effectivePublishCount = Math.min(publishCount, rows.length);

  const handleParseBulkText = () => {
    setErrorMsg(null);
    const trimmed = pasteInput.trim();
    if (!trimmed) return;

    try {
      const parsedRows: BulkRow[] = [];

      if (trimmed.startsWith("[")) {
        const arr = JSON.parse(trimmed) as Array<Record<string, unknown>>;
        if (!Array.isArray(arr)) throw new Error("JSON must be an array of question objects.");
        for (const item of arr.slice(0, 50)) {
          const rawOpts = item.options as
            | Record<string, string>
            | Array<{ optionKey?: string; optionText?: string; text?: string }>
            | undefined;
          const optsMap: Record<OptionKey, string> = { A: "", B: "", C: "", D: "", E: "" };
          if (Array.isArray(rawOpts)) {
            rawOpts.forEach((o, i) => {
              const k = (o.optionKey || optionKeys[i] || "A") as OptionKey;
              optsMap[k] = String(o.optionText ?? o.text ?? "");
            });
          } else if (rawOpts && typeof rawOpts === "object") {
            (["A", "B", "C", "D", "E"] as OptionKey[]).forEach((k) => {
              if (rawOpts[k]) optsMap[k] = String(rawOpts[k]);
            });
          }
          parsedRows.push({
            id: createEmptyRow(parsedRows.length).id,
            questionText: String(item.questionText || item.stem || ""),
            options: optsMap,
            correctOptionKey:
              (String(item.correctOptionKey || "A").toUpperCase() as OptionKey) || "A",
            explanation: String(item.explanation || ""),
            sourceReference: String(item.sourceReference || ""),
          });
        }
      } else {
        // Pipe-separated format per line:
        // Question Stem | Opt A | Opt B | Opt C | Opt D [| Opt E] | Key(A-E) | Explanation
        const lines = trimmed
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
          .slice(0, 50);

        for (const line of lines) {
          const parts = line.split("|").map((p) => p.trim());
          if (parts.length < 6) {
            throw new Error(
              `Line "${line.slice(0, 40)}..." needs at least: Stem | OptA | OptB | OptC | OptD | Key | Explanation`,
            );
          }
          const isImat = examTrack === "IMAT";
          const optsMap: Record<OptionKey, string> = {
            A: parts[1] || "",
            B: parts[2] || "",
            C: parts[3] || "",
            D: parts[4] || "",
            E: isImat ? parts[5] || "" : "",
          };
          const keyIdx = isImat ? 6 : 5;
          const explIdx = isImat ? 7 : 6;
          const rawKey = (parts[keyIdx] || "A").toUpperCase();
          const validKey: OptionKey = optionKeys.includes(rawKey as OptionKey)
            ? (rawKey as OptionKey)
            : "A";
          parsedRows.push({
            id: createEmptyRow(parsedRows.length).id,
            questionText: parts[0] || "",
            options: optsMap,
            correctOptionKey: validKey,
            explanation: parts.slice(explIdx).join(" | "),
            sourceReference: "",
          });
        }
      }

      if (parsedRows.length === 0) {
        throw new Error("No valid questions found in pasted input.");
      }

      setRows(parsedRows);
      setPublishCount(parsedRows.length);
      setShowPasteBox(false);
      setPasteInput("");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to parse bulk questions.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (rows.length < 1 || rows.length > 50) {
      setErrorMsg("Enter between 1 and 50 questions at once.");
      return;
    }

    const payloadQuestions: QuestionAuthoringInput[] = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (r.questionText.trim().length < 10) {
        setErrorMsg(`Question #${i + 1}: Stem must be at least 10 characters.`);
        return;
      }
      for (const k of optionKeys) {
        if (!r.options[k].trim()) {
          setErrorMsg(`Question #${i + 1}: Option ${k} cannot be empty.`);
          return;
        }
      }
      if (r.explanation.trim().length < 15) {
        setErrorMsg(`Question #${i + 1}: Explanation must be at least 15 characters.`);
        return;
      }

      payloadQuestions.push({
        examTrack,
        examVersionId: examTrack === "IMAT" ? "ver-imat-2026" : "ver-neet-2026",
        sectionCode,
        syllabusNodeId: null,
        syllabusNodeTitle: null,
        questionType: "SINGLE_SELECT_MCQ",
        questionText: r.questionText.trim(),
        difficulty,
        options: optionKeys.map((k) => ({
          optionKey: k,
          optionText: r.options[k].trim(),
        })),
        correctOptionKey: r.correctOptionKey,
        explanation: r.explanation.trim(),
        sourceReference: r.sourceReference.trim() || null,
        diagramDataUrl: null,
        diagramAltText: null,
        contentScope: "INSTITUTION",
      });
    }

    setIsSaving(true);
    try {
      const result = await apiClient.createQuestionsBulk({
        questions: payloadQuestions,
        publishCount: Math.max(0, Math.min(payloadQuestions.length, publishCount)),
      });
      onSaved(result);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save bulk questions.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-black text-slate-900">
            Bulk Question Authoring (Up to 50 Questions at Once)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Add up to 50 questions in one batch and choose exactly how many to publish immediately.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowPasteBox((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200"
        >
          <FileUp className="h-3.5 w-3.5" />
          {showPasteBox ? "Hide Quick Import" : "Paste / Import Up to 50 Qs"}
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      {showPasteBox && (
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="text-xs text-slate-700">
            <strong>Paste JSON array or pipe-separated lines (max 50 lines):</strong>
            <div className="text-[11px] text-slate-500 font-mono mt-1">
              {examTrack === "NEET_UG"
                ? "Question stem | Opt A | Opt B | Opt C | Opt D | B | Rationale at least 15 chars"
                : "Question stem | Opt A | Opt B | Opt C | Opt D | Opt E | B | Rationale at least 15 chars"}
            </div>
          </div>
          <textarea
            rows={5}
            value={pasteInput}
            onChange={(e) => setPasteInput(e.target.value)}
            placeholder="Paste up to 50 lines or a JSON array of questions..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white font-mono"
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleParseBulkText}
              className="px-4 py-1.5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800"
            >
              Parse &amp; Load into Rows
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Exam Track</label>
          <select
            value={examTrack}
            onChange={(e) => handleTrackChange(e.target.value as ExamTrackCode)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
          >
            <option value="NEET_UG">NEET-UG (4 Options)</option>
            <option value="IMAT">IMAT (5 Options)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Default Section</label>
          <select
            value={sectionCode}
            onChange={(e) => setSectionCode(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
          >
            {sectionOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Default Difficulty</label>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
          >
            <option value="EASY">EASY</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HARD">HARD</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="bulk-publish-count-input"
            className="block text-xs font-bold text-emerald-900 mb-1"
          >
            No. of Qs to Publish (0–50)
          </label>
          <input
            id="bulk-publish-count-input"
            type="number"
            min={0}
            max={50}
            value={publishCount}
            onChange={(e) =>
              setPublishCount(Math.max(0, Math.min(50, Number(e.target.value) || 0)))
            }
            className="w-full px-3 py-2 rounded-xl border border-emerald-300 text-xs font-black text-emerald-800 bg-white"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-black text-slate-700">
          Batch Rows: {rows.length} / 50 ({effectivePublishCount} Published,{" "}
          {rows.length - effectivePublishCount} Draft)
        </span>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={rows.length >= 50}
            onClick={() => addRows(1)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" /> +1 Row
          </button>
          <button
            type="button"
            disabled={rows.length >= 50}
            onClick={() => addRows(5)}
            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 disabled:opacity-40"
          >
            +5 Rows
          </button>
          <button
            type="button"
            disabled={rows.length >= 50}
            onClick={() => addRows(10)}
            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 disabled:opacity-40"
          >
            +10 Rows
          </button>
          <button
            type="button"
            disabled={rows.length >= 50}
            onClick={() => addRows(50 - rows.length)}
            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 disabled:opacity-40"
          >
            Expand to 50 Rows
          </button>
        </div>
      </div>

      <div className="space-y-4 max-h-[55vh] overflow-y-auto pr-1">
        {rows.map((row, idx) => (
          <div
            key={row.id}
            className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] font-black">
                  Q{idx + 1}
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                    idx < publishCount
                      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                      : "bg-amber-50 text-amber-800 border-amber-200"
                  }`}
                >
                  {idx < publishCount ? "Will Publish" : "Save as Draft"}
                </span>
              </div>
              {rows.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeRow(row.id)}
                  className="p-1 rounded text-red-600 hover:bg-red-50"
                  title="Remove row"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <textarea
              rows={2}
              required
              value={row.questionText}
              onChange={(e) =>
                setRows((prev) =>
                  prev.map((item) =>
                    item.id === row.id ? { ...item, questionText: e.target.value } : item,
                  ),
                )
              }
              placeholder={`Question #${idx + 1} stem (min 10 chars)...`}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {optionKeys.map((k) => (
                <div key={k} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name={`correct-${row.id}`}
                    checked={row.correctOptionKey === k}
                    onChange={() =>
                      setRows((prev) =>
                        prev.map((item) =>
                          item.id === row.id ? { ...item, correctOptionKey: k } : item,
                        ),
                      )
                    }
                    className="h-3.5 w-3.5 text-emerald-600"
                  />
                  <span className="text-xs font-black text-slate-700 w-4">{k}.</span>
                  <input
                    type="text"
                    required
                    value={row.options[k]}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((item) =>
                          item.id === row.id
                            ? { ...item, options: { ...item.options, [k]: e.target.value } }
                            : item,
                        ),
                      )
                    }
                    placeholder={`Option ${k}`}
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                  />
                </div>
              ))}
            </div>

            <input
              type="text"
              required
              value={row.explanation}
              onChange={(e) =>
                setRows((prev) =>
                  prev.map((item) =>
                    item.id === row.id ? { ...item, explanation: e.target.value } : item,
                  ),
                )
              }
              placeholder="Explanation / rationale (min 15 chars)..."
              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
            />
          </div>
        ))}
      </div>

      <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPublishCount(rows.length)}
            className="text-xs font-bold text-emerald-700 hover:underline"
          >
            Publish All ({rows.length})
          </button>
          <span className="text-slate-300">&bull;</span>
          <button
            type="button"
            onClick={() => setPublishCount(0)}
            className="text-xs font-bold text-slate-600 hover:underline"
          >
            Save All as Draft
          </button>
        </div>

        <div className="flex items-center gap-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            {isSaving
              ? "Saving Batch..."
              : `Save ${rows.length} Qs (Publish ${effectivePublishCount})`}
          </button>
        </div>
      </div>
    </form>
  );
};
