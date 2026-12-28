import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ExamTrackCode } from "@MedPrep/api-contracts";
import { apiClient } from "../../shared/api/client";
import { useAuth } from "../../shared/context/AuthContext";
import {
  Users,
  PlusCircle,
  Trash2,
  Calendar,
  CheckCircle2,
  AlertCircle,
  X,
  UserPlus,
} from "lucide-react";

export const BatchesPage: React.FC = () => {
  const { userRole, isAdmin, activeTrack, availableTracks } = useAuth();
  const isStudent = userRole === "STUDENT";
  const queryClient = useQueryClient();
  const [trackFilter, setTrackFilter] = useState<ExamTrackCode | "ALL">(
    isStudent && activeTrack ? activeTrack : "ALL",
  );
  const [showModal, setShowModal] = useState(false);

  const [name, setName] = useState("");
  const [examTrack, setExamTrack] = useState<ExamTrackCode>("NEET_UG");
  const [academicCycle, setAcademicCycle] = useState("2026-2027");
  const [startsOn, setStartsOn] = useState("2026-06-01");
  const [endsOn, setEndsOn] = useState("2027-05-05");
  const [capacity, setCapacity] = useState<string>("100");
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [enrollingId, setEnrollingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isStudent && activeTrack) {
      setTrackFilter(activeTrack);
    }
  }, [isStudent, activeTrack]);

  const trackOptions: ReadonlyArray<ExamTrackCode | "ALL"> = isStudent
    ? availableTracks.length > 1
      ? ["ALL", ...availableTracks]
      : activeTrack
        ? [activeTrack]
        : availableTracks.length > 0
          ? availableTracks
          : ["ALL"]
    : ["ALL", "NEET_UG", "IMAT"];

  const effectiveQueryTrack =
    trackFilter === "ALL" ? (isStudent && activeTrack ? activeTrack : undefined) : trackFilter;

  const { data: batches = [], isLoading } = useQuery({
    queryKey: ["batches", effectiveQueryTrack ?? "ALL"],
    queryFn: () => apiClient.listBatches(effectiveQueryTrack),
  });

  const handleEnroll = async (batchId: string, batchName: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEnrollingId(batchId);
    try {
      await apiClient.enrollInBatch(batchId);
      setSuccessMsg(`Successfully enrolled in "${batchName}".`);
      queryClient.invalidateQueries({ queryKey: ["batches"] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to enroll in batch.");
    } finally {
      setEnrollingId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSaving(true);
    try {
      const created = await apiClient.createBatch({
        name: name.trim(),
        examTrack,
        academicCycle: academicCycle.trim(),
        startsOn,
        endsOn,
        capacity: capacity.trim() ? Number(capacity) : null,
      });
      setShowModal(false);
      setName("");
      setSuccessMsg(`Created batch "${created.name}" (${created.examTrack}).`);
      queryClient.invalidateQueries({ queryKey: ["batches"] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to create batch.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (batchId: string, batchName: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setDeletingId(batchId);
    try {
      await apiClient.deleteBatch(batchId);
      setSuccessMsg(`Deleted batch "${batchName}".`);
      queryClient.invalidateQueries({ queryKey: ["batches"] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete batch.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-purple-700 mb-2">
            <Users className="h-4 w-4" />
            Institute Cohort &amp; Batch Management
          </div>
          <h1 className="text-2xl font-black text-slate-900">Academic Batches</h1>
          <p className="text-sm text-slate-600 mt-1">
            {isAdmin
              ? "Add or delete NEET-UG and IMAT student cohorts for batch-gated resources and tests."
              : isStudent
                ? "Browse available cohorts for your examination track and enroll in a batch."
                : "View active NEET-UG and IMAT student cohorts (batch creation and removal are restricted to Administration)."}
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setShowModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition-colors shrink-0"
          >
            <PlusCircle className="h-4 w-4 text-emerald-400" />
            Add Batch
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 bg-white p-3 rounded-xl border border-slate-200 w-fit">
        {trackOptions.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTrackFilter(t)}
            className={`px-3 py-1 rounded-lg text-xs font-bold ${
              trackFilter === t ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {t === "ALL" ? "All Tracks" : t}
          </button>
        ))}
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          {successMsg}
        </div>
      )}

      {errorMsg && !showModal && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-44 rounded-2xl bg-white border border-slate-200 animate-pulse"
            />
          ))}
        </div>
      ) : batches.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          {isAdmin
            ? 'No batches found. Click "Add Batch" to create one.'
            : "No active batches found for the selected track."}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {batches.map((b) => {
            const isNeet = b.examTrack === "NEET_UG";
            return (
              <div
                key={b.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-xs font-black border ${
                        isNeet
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-blue-50 text-blue-800 border-blue-200"
                      }`}
                    >
                      {b.examTrack}
                    </span>
                    <span className="text-[11px] font-bold text-slate-500">
                      Cycle: {b.academicCycle}
                    </span>
                  </div>

                  <h2 className="text-base font-black text-slate-900">{b.name}</h2>
                  <p className="text-xs text-slate-500">{b.institutionName}</p>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      {b.startsOn} &rarr; {b.endsOn}
                    </span>
                    <span className="font-bold text-slate-800">
                      {b.enrolledCount}
                      {b.capacity ? ` / ${b.capacity}` : ""} learners
                    </span>
                  </div>

                  {(isAdmin || isStudent) && (
                    <div className="flex justify-end">
                      {isAdmin && (
                        <button
                          type="button"
                          disabled={deletingId === b.id}
                          onClick={() => handleDelete(b.id, b.name)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {deletingId === b.id ? "Deleting..." : "Delete Batch"}
                        </button>
                      )}

                      {isStudent &&
                        (b.isEnrolled ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Enrolled
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={
                              enrollingId === b.id ||
                              (b.capacity !== null && b.enrolledCount >= b.capacity)
                            }
                            onClick={() => handleEnroll(b.id, b.name)}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            {enrollingId === b.id
                              ? "Enrolling..."
                              : b.capacity !== null && b.enrolledCount >= b.capacity
                                ? "Batch Full"
                                : "Enroll in Batch"}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isAdmin && showModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h2 className="text-base font-black">Add New Batch</h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Batch Name *</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., NEET-UG 2026 Gamma Crash Course"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Track</label>
                  <select
                    value={examTrack}
                    onChange={(e) => setExamTrack(e.target.value as ExamTrackCode)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                  >
                    <option value="NEET_UG">NEET-UG</option>
                    <option value="IMAT">IMAT</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Academic Cycle
                  </label>
                  <input
                    type="text"
                    required
                    value={academicCycle}
                    onChange={(e) => setAcademicCycle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    required
                    value={startsOn}
                    onChange={(e) => setStartsOn(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">End Date</label>
                  <input
                    type="date"
                    required
                    value={endsOn}
                    onChange={(e) => setEndsOn(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Capacity</label>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
                >
                  {isSaving ? "Creating..." : "Create Batch"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
