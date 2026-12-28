import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AnnouncementPriority,
  CommunicationTrackScope,
} from "@MedPrep/api-contracts";
import { useAuth } from "../../shared/context/AuthContext";
import { apiClient } from "../../shared/api/client";
import {
  Megaphone,
  PlusCircle,
  Trash2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

export const AnnouncementsPage: React.FC = () => {
  const { canUploadResources, isAdmin, activeTrack } = useAuth();
  const queryClient = useQueryClient();

  const [trackFilter, setTrackFilter] = useState<CommunicationTrackScope>("ALL");
  const [priorityFilter, setPriorityFilter] = useState<AnnouncementPriority | "ALL">("ALL");

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [examTrack, setExamTrack] = useState<CommunicationTrackScope>(activeTrack || "ALL");
  const [priority, setPriority] = useState<AnnouncementPriority>("NORMAL");
  const [isPosting, setIsPosting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const { data: announcements = [], isLoading } = useQuery({
    queryKey: ["announcements", trackFilter],
    queryFn: () => apiClient.listAnnouncements(trackFilter),
  });

  const filteredAnnouncements =
    priorityFilter === "ALL"
      ? announcements
      : announcements.filter((a) => a.priority === priorityFilter);

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsPosting(true);
    try {
      await apiClient.createAnnouncement({
        title: title.trim(),
        body: body.trim(),
        examTrack,
        priority,
      });
      setTitle("");
      setBody("");
      setShowForm(false);
      setSuccessMsg("Announcement published.");
      queryClient.invalidateQueries({ queryKey: ["announcements"] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to post announcement.");
    } finally {
      setIsPosting(false);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.deleteAnnouncement(id);
      setSuccessMsg("Announcement deleted.");
      queryClient.invalidateQueries({ queryKey: ["announcements"] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete announcement.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-700 mb-2">
            <Megaphone className="h-4 w-4" />
            Official Notices &amp; Updates
          </div>
          <h1 className="text-2xl font-black text-slate-900">Announcements</h1>
          <p className="text-sm text-slate-600 mt-1">
            Stay up to date with official notices, exam alerts, schedule changes, and academy updates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 border border-slate-200">
            {(["ALL", "NEET_UG", "IMAT"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTrackFilter(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  trackFilter === t
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {t === "ALL" ? "All Tracks" : t === "NEET_UG" ? "NEET-UG" : "IMAT"}
              </button>
            ))}
          </div>

          {canUploadResources && (
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition-colors"
            >
              <PlusCircle className="h-4 w-4 text-emerald-400" />
              {showForm ? "Hide Form" : "Post Announcement"}
            </button>
          )}
        </div>
      </div>

      {/* Priority Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(["ALL", "URGENT", "HIGH", "NORMAL"] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPriorityFilter(p)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
              priorityFilter === p
                ? "bg-emerald-700 text-white border-emerald-700"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {p === "ALL" ? "All Priorities" : p}
          </button>
        ))}
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          {successMsg}
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      {/* Composer (Admin & Faculty) */}
      {canUploadResources && showForm && (
        <form
          onSubmit={handleCreateAnnouncement}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4"
        >
          <h2 className="text-base font-black text-slate-900">Publish New Announcement</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Audience Track</label>
              <select
                value={examTrack}
                onChange={(e) => setExamTrack(e.target.value as CommunicationTrackScope)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
              >
                <option value="ALL">All Users</option>
                <option value="NEET_UG">NEET-UG Only</option>
                <option value="IMAT">IMAT Only</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as AnnouncementPriority)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
              >
                <option value="NORMAL">NORMAL</option>
                <option value="HIGH">HIGH</option>
                <option value="URGENT">URGENT</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Title *</label>
            <input
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., NEET-UG Full Mock Scheduled for Sunday"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Announcement *</label>
            <textarea
              rows={3}
              required
              minLength={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write official notice for aspirants..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPosting}
              className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
            >
              {isPosting ? "Publishing..." : "Publish Announcement"}
            </button>
          </div>
        </form>
      )}

      {/* Announcements List */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-32 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          <div className="h-32 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        </div>
      ) : filteredAnnouncements.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <Megaphone className="h-8 w-8 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-700">No announcements yet</p>
          <p className="text-xs text-slate-500">
            Official notices published by Administrators or Faculty will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredAnnouncements.map((ann) => (
            <div
              key={ann.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-black border ${
                      ann.priority === "URGENT"
                        ? "bg-red-50 text-red-700 border-red-200"
                        : ann.priority === "HIGH"
                          ? "bg-amber-50 text-amber-800 border-amber-200"
                          : "bg-slate-100 text-slate-700 border-slate-200"
                    }`}
                  >
                    {ann.priority}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                    {ann.examTrack === "NEET_UG" ? "NEET-UG" : ann.examTrack}
                  </span>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleDeleteAnnouncement(ann.id)}
                    title="Delete announcement"
                    className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <h3 className="text-sm font-black text-slate-900">{ann.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                {ann.body}
              </p>
              <div className="text-[11px] text-slate-400 pt-1">
                Posted by <strong className="text-slate-600">{ann.createdByName}</strong> &bull;{" "}
                {new Date(ann.createdAt).toLocaleDateString()}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
