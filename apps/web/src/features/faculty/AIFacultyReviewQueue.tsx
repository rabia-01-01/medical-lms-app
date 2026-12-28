import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AIDraftReviewItemDto } from "@MedPrep/api-contracts";
import { apiClient } from "../../shared/api/client";
import {
  CheckCircle2,
  XCircle,
  Edit3,
  Sparkles,
  AlertCircle,
  KeyRound,
  FileCheck,
} from "lucide-react";

interface AIFacultyReviewQueueProps {
  onOpenGenerator: () => void;
}

export const AIFacultyReviewQueue: React.FC<AIFacultyReviewQueueProps> = ({ onOpenGenerator }) => {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editedText, setEditedText] = useState("");
  const [editedExplanation, setEditedExplanation] = useState("");
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [publishCountInput, setPublishCountInput] = useState<number>(10);
  const [isBulkBusy, setIsBulkBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const { data: reviews = [], isLoading } = useQuery({
    queryKey: ["ai-pending-reviews"],
    queryFn: () => apiClient.getPendingAIReviews(),
  });

  const handleBulkAction = async (decision: "APPROVE" | "REJECT", publishApproved = false) => {
    const targetIds = selectedIds.slice(0, 50);
    if (targetIds.length === 0) return;
    setActionError(null);
    setActionSuccess(null);
    setIsBulkBusy(true);
    try {
      const res = await apiClient.bulkDecideAIReviews({
        reviewIds: targetIds,
        decision,
        publishApproved,
      });
      setSelectedIds([]);
      queryClient.invalidateQueries({ queryKey: ["ai-pending-reviews"] });
      queryClient.invalidateQueries({ queryKey: ["faculty-questions"] });
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      setActionSuccess(
        decision === "REJECT"
          ? `Rejected ${res.processed} AI draft(s).`
          : publishApproved
            ? `Approved and published ${res.publishedCount} question(s) directly to Question Bank & Assessments.`
            : `Approved ${res.processed} draft(s) into Question Bank.`,
      );
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "Bulk review operation failed.");
    } finally {
      setIsBulkBusy(false);
    }
  };

  const handleDecision = async (
    review: AIDraftReviewItemDto,
    decision: "APPROVE" | "REJECT",
    withEdits = false,
  ) => {
    setActionError(null);
    setProcessingId(review.id);
    try {
      await apiClient.decideAIReview(review.id, {
        decision,
        comments: decision === "REJECT" ? "Rejected by faculty reviewer" : "Verified & approved",
        edits: withEdits
          ? {
              questionText: editedText.trim() || undefined,
              explanation: editedExplanation.trim() || undefined,
            }
          : undefined,
      });
      setEditingId(null);
      setSelectedIds((prev) => prev.filter((id) => id !== review.id));
      queryClient.invalidateQueries({ queryKey: ["ai-pending-reviews"] });
      queryClient.invalidateQueries({ queryKey: ["faculty-questions"] });
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "Failed to submit review decision.");
    } finally {
      setProcessingId(null);
    }
  };

  if (isLoading) {
    return <div className="h-48 bg-white rounded-2xl border border-slate-200 animate-pulse" />;
  }

  return (
    <div className="space-y-4">
      {actionSuccess && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          {actionSuccess}
        </div>
      )}

      {actionError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {actionError}
        </div>
      )}

      {reviews.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3 shadow-xs">
          <div className="h-12 w-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <Sparkles className="h-6 w-6" />
          </div>
          <h3 className="text-base font-black text-slate-900">AI Review Queue is Empty</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            No pending AI-generated drafts require academic review. Generate a new NEET-UG or IMAT
            draft batch via Groq to review questions here.
          </p>
          <button
            type="button"
            onClick={onOpenGenerator}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700"
          >
            <Sparkles className="h-4 w-4" /> Generate AI Drafts
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-black text-slate-800">
                Pending: {reviews.length} &bull; Selected: {selectedIds.length}
              </span>
              <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-xl border border-slate-200">
                <label
                  htmlFor="ai-bulk-select-count"
                  className="text-[11px] font-bold text-slate-700"
                >
                  Publish How Many:
                </label>
                <input
                  id="ai-bulk-select-count"
                  type="number"
                  min={1}
                  max={Math.min(50, reviews.length)}
                  value={Math.min(publishCountInput, reviews.length)}
                  onChange={(e) =>
                    setPublishCountInput(Math.max(1, Math.min(50, Number(e.target.value) || 1)))
                  }
                  className="w-16 px-2 py-0.5 rounded-lg border border-slate-300 text-xs font-black text-center"
                />
                <button
                  type="button"
                  onClick={() => {
                    const n = Math.min(50, reviews.length, Math.max(1, publishCountInput));
                    setSelectedIds(reviews.slice(0, n).map((r) => r.id));
                  }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-900 text-white hover:bg-slate-800"
                >
                  Select First {Math.min(50, reviews.length, Math.max(1, publishCountInput))}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds(reviews.slice(0, 50).map((r) => r.id))}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-200 text-slate-800 hover:bg-slate-300"
                >
                  Select All ({Math.min(50, reviews.length)})
                </button>
                {selectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="text-[11px] font-bold text-slate-500 hover:text-slate-900 px-1"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenGenerator}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-800 hover:bg-slate-200"
              >
                <Sparkles className="h-3.5 w-3.5 text-emerald-600" /> + Generate Up to 50
              </button>
              <button
                type="button"
                disabled={isBulkBusy || selectedIds.length === 0}
                onClick={() => handleBulkAction("REJECT", false)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-40"
              >
                <XCircle className="h-3.5 w-3.5" /> Reject ({selectedIds.length})
              </button>
              <button
                type="button"
                disabled={isBulkBusy || selectedIds.length === 0}
                onClick={() => handleBulkAction("APPROVE", false)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 disabled:opacity-40"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-blue-700" /> Approve ({selectedIds.length}
                )
              </button>
              <button
                type="button"
                disabled={isBulkBusy || selectedIds.length === 0}
                onClick={() => handleBulkAction("APPROVE", true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40"
              >
                <FileCheck className="h-3.5 w-3.5" /> Approve &amp; Publish ({selectedIds.length})
              </button>
            </div>
          </div>

          {reviews.map((rev) => {
            const isNeet = rev.examCode === "NEET_UG";
            const isEditing = editingId === rev.id;
            const isBusy = processingId === rev.id || isBulkBusy;
            const isChecked = selectedIds.includes(rev.id);

            return (
              <div
                key={rev.id}
                className={`bg-white rounded-2xl border p-6 shadow-xs space-y-4 ${
                  isChecked ? "border-emerald-400 ring-1 ring-emerald-200" : "border-slate-200"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={(e) => {
                        setSelectedIds((prev) =>
                          e.target.checked
                            ? prev.length < 50
                              ? [...prev, rev.id]
                              : prev
                            : prev.filter((id) => id !== rev.id),
                        );
                      }}
                      aria-label={`Select draft ${rev.id}`}
                      className="h-4 w-4 text-emerald-600 rounded cursor-pointer"
                    />
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-xs font-black border ${
                        isNeet
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-blue-50 text-blue-800 border-blue-200"
                      }`}
                    >
                      {rev.examCode} ({rev.draftPayload.options.length} Options)
                    </span>
                    <span className="px-2 py-0.5 rounded text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                      {rev.reviewStatus}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      {rev.subject} &bull; {rev.topic} &bull; {rev.draftPayload.difficulty}
                    </span>
                  </div>

                  <span className="inline-flex items-center gap-1 text-xs font-bold text-purple-800 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-200">
                    <KeyRound className="h-3.5 w-3.5" />
                    Key: {rev.draftPayload.correctOptionKey}
                  </span>
                </div>

                {isEditing ? (
                  <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Edit Question Stem
                      </label>
                      <textarea
                        rows={3}
                        value={editedText}
                        onChange={(e) => setEditedText(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Edit Academic Rationale
                      </label>
                      <textarea
                        rows={2}
                        value={editedExplanation}
                        onChange={(e) => setEditedExplanation(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                      />
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 bg-white border border-slate-300"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDecision(rev, "APPROVE", true)}
                        className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700"
                      >
                        Save Edits &amp; Approve
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="text-sm font-bold text-slate-900 leading-relaxed">
                      {rev.draftPayload.questionText}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {rev.draftPayload.options.map((opt) => (
                        <div
                          key={opt.optionKey}
                          className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                            opt.isCorrect
                              ? "bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold"
                              : "bg-slate-50 border-slate-200 text-slate-700"
                          }`}
                        >
                          <span>
                            <strong className="mr-1.5">{opt.optionKey}.</strong>
                            {opt.optionText}
                          </span>
                          {opt.isCorrect && (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200 text-xs text-slate-800">
                      <strong className="text-blue-900">Rationale: </strong>
                      {rev.draftPayload.explanation}
                    </div>
                  </>
                )}

                {!isEditing && (
                  <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setEditingId(rev.id);
                        setEditedText(rev.draftPayload.questionText);
                        setEditedExplanation(rev.draftPayload.explanation);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDecision(rev, "REJECT")}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDecision(rev, "APPROVE")}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve Draft
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
