import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AnnouncementPriority,
  CalendarEventType,
  CommunicationTrackScope,
  CommunityCategory,
} from "@MedPrep/api-contracts";
import { useAuth } from "../../shared/context/AuthContext";
import { apiClient } from "../../shared/api/client";
import {
  Megaphone,
  MessageSquare,
  Send,
  Trash2,
  CheckCircle2,
  ShieldCheck,
  PlusCircle,
  AlertCircle,
  CalendarDays,
  BarChart2,
} from "lucide-react";

export const CommunityPage: React.FC = () => {
  const { user, userRole, canUploadResources, isAdmin, activeTrack } = useAuth();
  const queryClient = useQueryClient();

  const [trackFilter, setTrackFilter] = useState<CommunicationTrackScope>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<CommunityCategory | "ALL">("ALL");

  // Announcement composer state (Admin & Faculty)
  const [showAnnForm, setShowAnnForm] = useState(false);
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [annTrack, setAnnTrack] = useState<CommunicationTrackScope>("ALL");
  const [annPriority, setAnnPriority] = useState<AnnouncementPriority>("NORMAL");
  const [isPostingAnn, setIsPostingAnn] = useState(false);

  // Calendar event composer state (Admin & Faculty)
  const [showCalForm, setShowCalForm] = useState(false);
  const [calTitle, setCalTitle] = useState("");
  const [calType, setCalType] = useState<CalendarEventType>("EXAM");
  const [calTrack, setCalTrack] = useState<CommunicationTrackScope>("ALL");
  const [calStartsAt, setCalStartsAt] = useState("2026-12-25T10:00");
  const [calEndsAt, setCalEndsAt] = useState("2026-12-25T13:00");
  const [calDesc, setCalDesc] = useState("");
  const [isPostingCal, setIsPostingCal] = useState(false);

  // Community / Reach Administration form state
  const [postTitle, setPostTitle] = useState("");
  const [postBody, setPostBody] = useState("");
  const [postCategory, setPostCategory] = useState<CommunityCategory>("ADMINISTRATION");
  const [postTrack, setPostTrack] = useState<CommunicationTrackScope>(activeTrack || "ALL");
  const [isPostingThread, setIsPostingThread] = useState(false);

  // Polls composer state (Admin only)
  const [showPollForm, setShowPollForm] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptionsText, setPollOptionsText] = useState(
    "09:00 AM Morning Slot\n02:00 PM Afternoon Slot\n07:00 PM Evening Slot",
  );
  const [pollTrack, setPollTrack] = useState<CommunicationTrackScope>("ALL");
  const [isCreatingPoll, setIsCreatingPoll] = useState(false);

  // Reply state per thread
  const [replyTexts, setReplyTexts] = useState<Record<string, string>>({});
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const { data: announcements = [], isLoading: loadingAnn } = useQuery({
    queryKey: ["announcements", trackFilter],
    queryFn: () => apiClient.listAnnouncements(trackFilter),
  });

  const { data: posts = [], isLoading: loadingPosts } = useQuery({
    queryKey: ["community-posts", trackFilter],
    queryFn: () => apiClient.listCommunityPosts(trackFilter),
  });

  const { data: calendarEvents = [], isLoading: loadingCalendar } = useQuery({
    queryKey: ["calendar-events", trackFilter],
    queryFn: () => apiClient.listCalendarEvents(trackFilter),
  });

  const { data: polls = [] } = useQuery({
    queryKey: ["community-polls", trackFilter],
    queryFn: () => apiClient.listPolls(trackFilter),
  });

  const filteredPosts =
    categoryFilter === "ALL" ? posts : posts.filter((p) => p.category === categoryFilter);

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsPostingAnn(true);
    try {
      await apiClient.createAnnouncement({
        title: annTitle.trim(),
        body: annBody.trim(),
        examTrack: annTrack,
        priority: annPriority,
      });
      setAnnTitle("");
      setAnnBody("");
      setShowAnnForm(false);
      setSuccessMsg("Announcement published.");
      queryClient.invalidateQueries({ queryKey: ["announcements"] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to post announcement.");
    } finally {
      setIsPostingAnn(false);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    setErrorMsg(null);
    try {
      await apiClient.deleteAnnouncement(id);
      queryClient.invalidateQueries({ queryKey: ["announcements"] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete announcement.");
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsPostingThread(true);
    try {
      await apiClient.createCommunityPost({
        title: postTitle.trim(),
        body: postBody.trim(),
        category: postCategory,
        examTrack: postTrack,
      });
      setPostTitle("");
      setPostBody("");
      setSuccessMsg(
        postCategory === "ADMINISTRATION"
          ? "Your inquiry has been submitted to Administration."
          : "Your post has been shared with the community.",
      );
      queryClient.invalidateQueries({ queryKey: ["community-posts"] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to submit message.");
    } finally {
      setIsPostingThread(false);
    }
  };

  const handleSendReply = async (postId: string) => {
    const text = (replyTexts[postId] || "").trim();
    if (text.length < 2) return;
    setErrorMsg(null);
    setReplyingId(postId);
    try {
      await apiClient.addCommunityReply(postId, { body: text });
      setReplyTexts((prev) => ({ ...prev, [postId]: "" }));
      queryClient.invalidateQueries({ queryKey: ["community-posts"] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to send reply.");
    } finally {
      setReplyingId(null);
    }
  };

  const handleToggleStatus = async (postId: string, current: "OPEN" | "RESOLVED") => {
    setErrorMsg(null);
    try {
      await apiClient.updateCommunityPostStatus(postId, current === "OPEN" ? "RESOLVED" : "OPEN");
      queryClient.invalidateQueries({ queryKey: ["community-posts"] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update thread status.");
    }
  };

  const handleDeletePost = async (postId: string) => {
    setErrorMsg(null);
    try {
      await apiClient.deleteCommunityPost(postId);
      queryClient.invalidateQueries({ queryKey: ["community-posts"] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete post.");
    }
  };

  const handleDeleteReply = async (postId: string, replyId: string) => {
    setErrorMsg(null);
    try {
      await apiClient.deleteCommunityReply(postId, replyId);
      queryClient.invalidateQueries({ queryKey: ["community-posts"] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete reply.");
    }
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const options = pollOptionsText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    if (options.length < 2) {
      setErrorMsg("Provide at least 2 poll options (one per line).");
      return;
    }
    setIsCreatingPoll(true);
    try {
      await apiClient.createPoll({
        question: pollQuestion.trim(),
        examTrack: pollTrack,
        options,
      });
      setPollQuestion("");
      setShowPollForm(false);
      setSuccessMsg("Community poll created.");
      queryClient.invalidateQueries({ queryKey: ["community-polls"] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to create poll.");
    } finally {
      setIsCreatingPoll(false);
    }
  };

  const handleVotePoll = async (pollId: string, optionId: string) => {
    setErrorMsg(null);
    try {
      await apiClient.votePoll(pollId, optionId);
      queryClient.invalidateQueries({ queryKey: ["community-polls"] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to submit vote.");
    }
  };

  const handleDeletePoll = async (pollId: string) => {
    setErrorMsg(null);
    try {
      await apiClient.deletePoll(pollId);
      queryClient.invalidateQueries({ queryKey: ["community-polls"] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete poll.");
    }
  };

  const handleCreateCalendarEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsPostingCal(true);
    try {
      await apiClient.createCalendarEvent({
        title: calTitle.trim(),
        description: calDesc.trim() || null,
        eventType: calType,
        examTrack: calTrack,
        startsAt: new Date(calStartsAt).toISOString(),
        endsAt: new Date(calEndsAt).toISOString(),
      });
      setCalTitle("");
      setCalDesc("");
      setShowCalForm(false);
      setSuccessMsg("Academic calendar event scheduled.");
      queryClient.invalidateQueries({ queryKey: ["calendar-events"] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to schedule event.");
    } finally {
      setIsPostingCal(false);
    }
  };

  const handleDeleteCalendarEvent = async (id: string) => {
    setErrorMsg(null);
    try {
      await apiClient.deleteCalendarEvent(id);
      queryClient.invalidateQueries({ queryKey: ["calendar-events"] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete event.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-700 mb-2">
            <Megaphone className="h-4 w-4" />
            Official Notices &amp; Administration Help Desk
          </div>
          <h1 className="text-2xl font-black text-slate-900">Announcements &amp; Community</h1>
          <p className="text-sm text-slate-600 mt-1">
            View official exam announcements and message Administration or Faculty directly.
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
                {t === "ALL" ? "All Tracks" : t}
              </button>
            ))}
          </div>

          {canUploadResources && (
            <button
              type="button"
              onClick={() => setShowAnnForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800"
            >
              <PlusCircle className="h-4 w-4 text-emerald-400" />
              Post Announcement
            </button>
          )}
        </div>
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

      {/* Admin / Faculty Announcement Composer */}
      {canUploadResources && showAnnForm && (
        <form
          onSubmit={handleCreateAnnouncement}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4"
        >
          <h2 className="text-base font-black text-slate-900">Publish New Announcement</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1">
              <label className="block text-xs font-bold text-slate-700 mb-1">Audience Track</label>
              <select
                value={annTrack}
                onChange={(e) => setAnnTrack(e.target.value as CommunicationTrackScope)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
              >
                <option value="ALL">All Users</option>
                <option value="NEET_UG">NEET-UG Only</option>
                <option value="IMAT">IMAT Only</option>
              </select>
            </div>
            <div className="sm:col-span-1">
              <label className="block text-xs font-bold text-slate-700 mb-1">Priority</label>
              <select
                value={annPriority}
                onChange={(e) => setAnnPriority(e.target.value as AnnouncementPriority)}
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
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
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
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              placeholder="Write official notice for aspirants..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAnnForm(false)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPostingAnn}
              className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
            >
              {isPostingAnn ? "Publishing..." : "Publish Announcement"}
            </button>
          </div>
        </form>
      )}

      {/* Official Announcements Feed */}
      <div className="space-y-3">
        <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
          <Megaphone className="h-4 w-4 text-emerald-600" />
          Official Announcements ({announcements.length})
        </h2>

        {loadingAnn ? (
          <div className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        ) : announcements.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-500">
            No announcements for the selected track.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {announcements.map((ann) => (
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
                      {ann.examTrack}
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
                <p className="text-xs text-slate-600 leading-relaxed">{ann.body}</p>
                <div className="text-[11px] text-slate-400 pt-1">
                  Posted by <strong className="text-slate-600">{ann.createdByName}</strong> &bull;{" "}
                  {new Date(ann.createdAt).toLocaleDateString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Academic Calendar Feed */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-purple-600" />
            Academic Calendar ({calendarEvents.length})
          </h2>
          {canUploadResources && (
            <button
              type="button"
              onClick={() => setShowCalForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800"
            >
              <PlusCircle className="h-3.5 w-3.5 text-purple-600" />
              {showCalForm ? "Hide Event Form" : "Schedule Event"}
            </button>
          )}
        </div>

        {canUploadResources && showCalForm && (
          <form
            onSubmit={handleCreateCalendarEvent}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Event Type</label>
                <select
                  value={calType}
                  onChange={(e) => setCalType(e.target.value as CalendarEventType)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                >
                  <option value="EXAM">EXAM</option>
                  <option value="LECTURE">LECTURE</option>
                  <option value="DOUBT_SESSION">DOUBT SESSION</option>
                  <option value="DEADLINE">DEADLINE</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Track</label>
                <select
                  value={calTrack}
                  onChange={(e) => setCalTrack(e.target.value as CommunicationTrackScope)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                >
                  <option value="ALL">All Tracks</option>
                  <option value="NEET_UG">NEET-UG</option>
                  <option value="IMAT">IMAT</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Starts At</label>
                <input
                  type="datetime-local"
                  required
                  value={calStartsAt}
                  onChange={(e) => setCalStartsAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Ends At</label>
                <input
                  type="datetime-local"
                  required
                  value={calEndsAt}
                  onChange={(e) => setCalEndsAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
            </div>
            <input
              type="text"
              required
              minLength={3}
              value={calTitle}
              onChange={(e) => setCalTitle(e.target.value)}
              placeholder="Event title (e.g., NEET-UG Full Physics Mock Window)"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                value={calDesc}
                onChange={(e) => setCalDesc(e.target.value)}
                placeholder="Optional instructions or join details..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <button
                type="submit"
                disabled={isPostingCal}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-purple-700 hover:bg-purple-800 disabled:opacity-50"
              >
                {isPostingCal ? "Saving..." : "Save Event"}
              </button>
            </div>
          </form>
        )}

        {loadingCalendar ? (
          <div className="h-24 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        ) : calendarEvents.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 text-center text-xs text-slate-500">
            No upcoming academic events for this track.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {calendarEvents.map((evt) => (
              <div
                key={evt.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded text-[10px] font-black bg-purple-50 text-purple-800 border border-purple-200">
                      {evt.eventType}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                      {evt.examTrack}
                    </span>
                  </div>
                  <div className="text-sm font-black text-slate-900">{evt.title}</div>
                  {evt.description && <p className="text-xs text-slate-600">{evt.description}</p>}
                  <div className="text-[11px] font-semibold text-slate-500 pt-0.5">
                    {new Date(evt.startsAt).toLocaleString()} &rarr;{" "}
                    {new Date(evt.endsAt).toLocaleTimeString()}
                  </div>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleDeleteCalendarEvent(evt.id)}
                    title="Delete event"
                    className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Community Polls */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
            <BarChart2 className="h-4 w-4 text-blue-600" />
            Community Polls ({polls.length})
          </h2>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowPollForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
            >
              <PlusCircle className="h-3.5 w-3.5 text-emerald-400" /> New Poll
            </button>
          )}
        </div>

        {isAdmin && showPollForm && (
          <form
            onSubmit={handleCreatePoll}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Poll Question *
                </label>
                <input
                  type="text"
                  required
                  minLength={5}
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value)}
                  placeholder="e.g., Preferred extra mock drill day?"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Exam Track</label>
                <select
                  value={pollTrack}
                  onChange={(e) => setPollTrack(e.target.value as CommunicationTrackScope)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                >
                  <option value="ALL">All Tracks</option>
                  <option value="NEET_UG">NEET-UG Only</option>
                  <option value="IMAT">IMAT Only</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Options (one per line, 2-6 options) *
              </label>
              <textarea
                rows={3}
                value={pollOptionsText}
                onChange={(e) => setPollOptionsText(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPollForm(false)}
                className="px-4 py-1.5 rounded-xl bg-slate-100 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreatingPoll}
                className="px-4 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
              >
                {isCreatingPoll ? "Publishing..." : "Publish Poll"}
              </button>
            </div>
          </form>
        )}

        {polls.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {polls.map((poll) => (
              <div
                key={poll.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-black bg-blue-50 text-blue-800 border border-blue-200">
                      {poll.examTrack}
                    </span>
                    <h3 className="text-sm font-black text-slate-900 mt-1">{poll.question}</h3>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDeletePoll(poll.id)}
                      title="Delete poll"
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {poll.options.map((opt) => {
                    const pct =
                      poll.totalVotes > 0 ? Math.round((opt.voteCount / poll.totalVotes) * 100) : 0;
                    const isSelected = poll.votedOptionId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleVotePoll(poll.id, opt.id)}
                        className={`w-full text-left p-2.5 rounded-xl border text-xs transition-colors ${
                          isSelected
                            ? "border-emerald-500 bg-emerald-50 font-bold text-emerald-900"
                            : "border-slate-200 hover:bg-slate-50 text-slate-800"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span>{opt.label}</span>
                          <span className="font-mono text-[11px]">
                            {opt.voteCount} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              isSelected ? "bg-emerald-600" : "bg-blue-500"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="text-[11px] text-slate-500">
                  Total Votes: {poll.totalVotes} &bull; Created by {poll.createdByName}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Reach Administration & Community Threads */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Message Administration / Start Discussion Form */}
        <form
          onSubmit={handleCreatePost}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4 h-fit"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            <div>
              <h2 className="text-base font-black text-slate-900">
                Contact Administration / Ask Community
              </h2>
              <p className="text-[11px] text-slate-500">
                Reach academic administrators &amp; faculty directly or discuss syllabus topics.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
              <select
                value={postCategory}
                onChange={(e) => setPostCategory(e.target.value as CommunityCategory)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
              >
                <option value="ADMINISTRATION">Reach Administration</option>
                <option value="ACADEMIC">Academic / Syllabus</option>
                <option value="TECHNICAL">Resource / Tech Support</option>
                <option value="GENERAL">Community Discussion</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Track</label>
              <select
                value={postTrack}
                onChange={(e) => setPostTrack(e.target.value as CommunicationTrackScope)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
              >
                <option value="ALL">All Tracks</option>
                <option value="NEET_UG">NEET-UG</option>
                <option value="IMAT">IMAT</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Subject *</label>
            <input
              type="text"
              required
              minLength={3}
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              placeholder="e.g., Requesting enrollment in Alpha Batch or Exam Query"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Message *</label>
            <textarea
              rows={4}
              required
              minLength={5}
              value={postBody}
              onChange={(e) => setPostBody(e.target.value)}
              placeholder="Write your question or request for the administration team..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={isPostingThread}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {isPostingThread ? "Submitting..." : "Send to Administration / Community"}
          </button>
        </form>

        {/* Right: Threads List */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-slate-700" />
              Community &amp; Admin Desk ({filteredPosts.length})
            </h2>

            <div className="flex flex-wrap items-center gap-1.5">
              {(["ALL", "ADMINISTRATION", "ACADEMIC", "TECHNICAL", "GENERAL"] as const).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                      categoryFilter === cat
                        ? "bg-slate-900 text-white"
                        : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {cat === "ALL" ? "All" : cat}
                  </button>
                ),
              )}
            </div>
          </div>

          {loadingPosts ? (
            <div className="h-40 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ) : filteredPosts.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
              No messages in this category yet.
            </div>
          ) : (
            filteredPosts.map((post) => {
              const canDelete = isAdmin || (userRole === "STUDENT" && post.authorId === user?.id);
              return (
                <div
                  key={post.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-black bg-purple-50 text-purple-800 border border-purple-200">
                        {post.category}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-black border ${
                          post.status === "RESOLVED"
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : "bg-amber-50 text-amber-800 border-amber-200"
                        }`}
                      >
                        {post.status}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {post.authorName} ({post.authorRole})
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {canUploadResources && (
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(post.id, post.status)}
                          className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800"
                        >
                          {post.status === "OPEN" ? "Mark Resolved" : "Reopen"}
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDeletePost(post.id)}
                          title="Delete post"
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-black text-slate-900">{post.title}</h3>
                    <p className="text-xs text-slate-700 mt-1 leading-relaxed">{post.body}</p>
                  </div>

                  {post.replies.length > 0 && (
                    <div className="space-y-2 pl-4 border-l-2 border-slate-200">
                      {post.replies.map((rep) => {
                        const canDeleteReply =
                          isAdmin || (userRole === "STUDENT" && rep.authorId === user?.id);
                        return (
                          <div key={rep.id} className="p-3 rounded-xl bg-slate-50 text-xs">
                            <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 mb-1">
                              <span>
                                {rep.authorName}{" "}
                                <span className="text-emerald-700">({rep.authorRole})</span>
                              </span>
                              <div className="flex items-center gap-2">
                                <span className="text-slate-400 font-normal">
                                  {new Date(rep.createdAt).toLocaleString()}
                                </span>
                                {canDeleteReply && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteReply(post.id, rep.id)}
                                    title="Delete reply"
                                    className="p-1 rounded text-red-600 hover:bg-red-50"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                            <p className="text-slate-700">{rep.body}</p>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={replyTexts[post.id] || ""}
                      onChange={(e) =>
                        setReplyTexts((prev) => ({ ...prev, [post.id]: e.target.value }))
                      }
                      placeholder={
                        canUploadResources
                          ? "Reply as Administration / Faculty..."
                          : "Add follow-up comment..."
                      }
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                    <button
                      type="button"
                      disabled={replyingId === post.id || !(replyTexts[post.id] || "").trim()}
                      onClick={() => handleSendReply(post.id)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40"
                    >
                      {replyingId === post.id ? "..." : "Reply"}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
