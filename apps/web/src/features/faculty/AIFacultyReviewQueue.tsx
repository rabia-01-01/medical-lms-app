import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AIDraftReviewItemDto } from "@MedPrep/api-contracts";
import { apiClient } from "../../shared/api/client";
import { CheckCircle2, XCircle, Edit3, Sparkles, AlertCircle, KeyRound } from "lucide-react";

interface AIFacultyReviewQueueProps {
  onOpenGenerator: () => void;
}

export const AIFacultyReviewQueue: React.FC<AIFacultyReviewQueueProps> = ({ onOpenGenerator }) => {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editedText, setEditedText] = useState("");
  const [editedExplanation, setEditedExplanation] = useState("");
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: reviews = [], isLoading } = useQuery({
    queryKey: ["ai-pending-reviews"],
    queryFn: () => apiClient.getPendingAIReviews(),
  });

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
      queryClient.invalidateQueries({ queryKey: ["ai-pending-reviews"] });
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
          {reviews.map((rev) => {
            const isNeet = rev.examCode === "NEET_UG";
            const isEditing = editingId === rev.id;
            const isBusy = processingId === rev.id;

            return (
              <div
                key={rev.id}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex flex-wrap items-center gap-2">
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
