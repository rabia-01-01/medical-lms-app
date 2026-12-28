import React, { useState } from "react";
import type { DifficultyLevel, ExamTrackCode } from "@MedPrep/api-contracts";
import { NEET_SYLLABUS_PACKAGE, IMAT_SYLLABUS_PACKAGE } from "../curriculum/syllabusData";
import { apiClient } from "../../shared/api/client";
import { X, Sparkles, AlertCircle, CheckCircle2 } from "lucide-react";

interface AIQuestionGeneratorModalProps {
  defaultTrack: ExamTrackCode;
  onGenerated: () => void;
  onClose: () => void;
}

export const AIQuestionGeneratorModal: React.FC<AIQuestionGeneratorModalProps> = ({
  defaultTrack,
  onGenerated,
  onClose,
}) => {
  const [examCode, setExamCode] = useState<ExamTrackCode>(defaultTrack);
  const [subject, setSubject] = useState<string>(
    defaultTrack === "NEET_UG" ? "Biology (Botany & Zoology)" : "Biology",
  );
  const [topic, setTopic] = useState<string>(
    defaultTrack === "NEET_UG" ? "Genetics and Evolution" : "Bioenergetics",
  );
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("MEDIUM");
  const [count, setCount] = useState<number>(2);
  const [referenceMaterial, setReferenceMaterial] = useState<string>("");

  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const syllabusPkg = examCode === "NEET_UG" ? NEET_SYLLABUS_PACKAGE : IMAT_SYLLABUS_PACKAGE;
  const currentSubjectObj =
    syllabusPkg.subjects.find((s) => s.name === subject) || syllabusPkg.subjects[0];
  const topicOptions = currentSubjectObj?.units.map((u) => u.title) || [];

  const handleTrackChange = (nextTrack: ExamTrackCode) => {
    setExamCode(nextTrack);
    const nextPkg = nextTrack === "NEET_UG" ? NEET_SYLLABUS_PACKAGE : IMAT_SYLLABUS_PACKAGE;
    const firstSubj = nextPkg.subjects[0];
    setSubject(firstSubj.name);
    setTopic(firstSubj.units[0]?.title || "");
  };

  const handleSubjectChange = (nextSubjName: string) => {
    setSubject(nextSubjName);
    const found = syllabusPkg.subjects.find((s) => s.name === nextSubjName);
    setTopic(found?.units[0]?.title || "");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsGenerating(true);

    try {
      await apiClient.generateAIDrafts({
        examCode,
        examVersionId: examCode === "IMAT" ? "ver-imat-2026" : "ver-neet-2026",
        sectionId: currentSubjectObj?.code || "GEN",
        syllabusNodeId: currentSubjectObj?.units.find((u) => u.title === topic)?.id || "node-gen",
        subject,
        topic: topic.trim() || "Core Concepts",
        difficulty,
        count,
        languageCode: "en",
        referenceMaterial: referenceMaterial.trim() || undefined,
        examYear: 2026,
      });
      onGenerated();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to generate AI drafts.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-gen-modal-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 id="ai-gen-modal-title" className="text-base font-black">
                AI Question Draft Generator (Groq)
              </h2>
              <p className="text-[11px] text-slate-300">
                All generated questions enter DRAFT status for human faculty review.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Examination Track
              </label>
              <select
                value={examCode}
                onChange={(e) => handleTrackChange(e.target.value as ExamTrackCode)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
              >
                <option value="NEET_UG">NEET-UG (4 Options • A–D)</option>
                <option value="IMAT">IMAT (5 Options • A–E)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Difficulty</label>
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
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Subject / Section</label>
            <select
              value={subject}
              onChange={(e) => handleSubjectChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
            >
              {syllabusPkg.subjects.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Syllabus Unit / Topic
            </label>
            <select
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
            >
              {topicOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-1.5">
              <span>No. of Questions Needed (1–50)</span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={count}
                  onChange={(e) => {
                    const n = Math.max(1, Math.min(50, Number(e.target.value) || 1));
                    setCount(n);
                  }}
                  aria-label="Number of questions needed"
                  className="w-16 px-2 py-1 rounded-lg border border-slate-300 text-xs font-black text-center text-emerald-700"
                />
                <span className="text-emerald-700 font-black">Questions</span>
              </div>
            </div>
            <input
              type="range"
              min={1}
              max={50}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
            <div className="flex items-center justify-between mt-1.5">
              <div className="flex items-center gap-1.5">
                {[5, 10, 25, 50].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCount(preset)}
                    className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                      count === preset
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {preset} Qs
                  </button>
                ))}
              </div>
              <span className="text-[10px] text-slate-400">Up to 50 per batch</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Reference Material / Curriculum Excerpt (Optional)
            </label>
            <textarea
              rows={3}
              value={referenceMaterial}
              onChange={(e) => setReferenceMaterial(e.target.value)}
              placeholder="Paste NCERT lines or MUR syllabus focus points to ground the generated drafts..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={isGenerating}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isGenerating}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {isGenerating ? "Generating Drafts..." : `Generate ${count} Draft(s)`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
