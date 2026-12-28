import React, { useState } from "react";
import type { AssessmentSummaryDto } from "@MedPrep/api-contracts";
import { Clock, ShieldCheck, Layers, CheckCircle2, Play, X, Keyboard } from "lucide-react";

interface AssessmentLobbyProps {
  assessment: AssessmentSummaryDto;
  isStarting: boolean;
  onConfirmStart: () => void;
  onCancel: () => void;
}

export const AssessmentLobby: React.FC<AssessmentLobbyProps> = ({
  assessment,
  isStarting,
  onConfirmStart,
  onCancel,
}) => {
  const isNeet = assessment.examTrack === "NEET_UG";
  const [acknowledged, setAcknowledged] = useState(false);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="assessment-lobby-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-black uppercase tracking-wider text-emerald-400">
              {assessment.examTrack} Official Simulation Lobby &bull; {assessment.examYear}
            </div>
            <h2 id="assessment-lobby-title" className="text-base font-black text-white">
              {assessment.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close assessment lobby"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <p className="text-xs text-slate-600 leading-relaxed">{assessment.description}</p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
              <div className="text-[10px] font-bold uppercase text-slate-400">Questions</div>
              <div className="text-lg font-black text-slate-900 mt-0.5">
                {assessment.questionCount}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
              <div className="text-[10px] font-bold uppercase text-slate-400">Duration</div>
              <div className="text-lg font-black text-slate-900 mt-0.5">
                {assessment.durationMinutes} mins
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
              <div className="text-[10px] font-bold uppercase text-slate-400">Max Marks</div>
              <div className="text-lg font-black text-slate-900 mt-0.5">{assessment.maxMarks}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
              <div className="text-[10px] font-bold uppercase text-slate-400">Options / MCQ</div>
              <div className="text-lg font-black text-slate-900 mt-0.5">
                {assessment.optionCount}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs text-slate-700">
            <div className="font-black text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Authoritative Rules &amp; Recovery Guarantees
            </div>
            <ul className="space-y-1.5 list-disc pl-5">
              <li>
                <strong>Marking Scheme:</strong> {assessment.markingSummary}.
              </li>
              <li>
                <strong>Server Timer &amp; Autosave:</strong> Every option selection autosaves
                immediately. If you refresh or briefly lose connection, queued answers sync
                automatically and your session recovers from the server deadline.
              </li>
              <li>
                <strong>Answer Key Security:</strong> Confidential keys and explanations remain
                withheld on the server until submission is finalized.
              </li>
            </ul>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-slate-500">
              <Layers className="h-3.5 w-3.5" />
              <span>Sections:</span>
              {assessment.sections.map((sec) => (
                <span
                  key={sec}
                  className="px-2 py-0.5 rounded bg-white border border-slate-200 font-bold text-slate-700"
                >
                  {sec}
                </span>
              ))}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 pt-1">
              <Keyboard className="h-3.5 w-3.5" />
              <span>Shortcuts: Arrow Left/Right to navigate &bull; Keys A–E / 1–5 to select</span>
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 cursor-pointer text-xs text-emerald-950">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(e) => setAcknowledged(e.target.checked)}
              className="mt-0.5 h-4 w-4 text-emerald-600 rounded"
            />
            <span>
              I have read the <strong>{assessment.examTrack}</strong> marking scheme and
              server-timed submission rules and am ready to begin.
            </span>
          </label>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={isStarting}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!acknowledged || isStarting}
            onClick={onConfirmStart}
            className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white transition-colors disabled:opacity-50 ${
              isNeet ? "bg-emerald-600 hover:bg-emerald-700" : "bg-blue-600 hover:bg-blue-700"
            }`}
          >
            {isStarting ? (
              <>
                <Clock className="h-4 w-4 animate-spin" />
                Initializing Attempt...
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                Begin Timed Assessment
                <CheckCircle2 className="h-3.5 w-3.5 ml-0.5" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
