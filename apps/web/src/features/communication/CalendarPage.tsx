import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  CalendarEventType,
  CommunicationTrackScope,
} from "@MedPrep/api-contracts";
import { useAuth } from "../../shared/context/AuthContext";
import { apiClient } from "../../shared/api/client";
import {
  CalendarDays,
  PlusCircle,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Clock,
} from "lucide-react";

const EVENT_TYPE_BADGES: Record<CalendarEventType, string> = {
  EXAM: "bg-purple-50 text-purple-800 border-purple-200",
  LECTURE: "bg-blue-50 text-blue-800 border-blue-200",
  DOUBT_SESSION: "bg-emerald-50 text-emerald-800 border-emerald-200",
  DEADLINE: "bg-amber-50 text-amber-800 border-amber-200",
};

export const CalendarPage: React.FC = () => {
  const { canUploadResources, isAdmin, activeTrack } = useAuth();
  const queryClient = useQueryClient();

  const [trackFilter, setTrackFilter] = useState<CommunicationTrackScope>("ALL");
  const [typeFilter, setTypeFilter] = useState<CalendarEventType | "ALL">("ALL");

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState<CalendarEventType>("EXAM");
  const [examTrack, setExamTrack] = useState<CommunicationTrackScope>(activeTrack || "ALL");
  const [startsAt, setStartsAt] = useState("2026-12-25T10:00");
  const [endsAt, setEndsAt] = useState("2026-12-25T13:00");
  const [description, setDescription] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const { data: events = [], isLoading } = useQuery({
    queryKey: ["calendar-events", trackFilter],
    queryFn: () => apiClient.listCalendarEvents(trackFilter),
  });

  const filteredEvents =
    typeFilter === "ALL" ? events : events.filter((e) => e.eventType === typeFilter);

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
      setErrorMsg("End time must be after start time.");
      return;
    }

    setIsSaving(true);
    try {
      await apiClient.createCalendarEvent({
        title: title.trim(),
        description: description.trim() || null,
        eventType,
        examTrack,
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(endsAt).toISOString(),
      });
      setTitle("");
      setDescription("");
      setShowForm(false);
      setSuccessMsg("Academic calendar event scheduled.");
      queryClient.invalidateQueries({ queryKey: ["calendar-events"] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to schedule event.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteEvent = async (id: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiClient.deleteCalendarEvent(id);
      setSuccessMsg("Calendar event removed.");
      queryClient.invalidateQueries({ queryKey: ["calendar-events"] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete event.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-purple-700 mb-2">
            <CalendarDays className="h-4 w-4" />
            Schedules, Exams &amp; Deadlines
          </div>
          <h1 className="text-2xl font-black text-slate-900">Academic Calendar</h1>
          <p className="text-sm text-slate-600 mt-1">
            Track upcoming mock examinations, live lectures, doubt sessions, and deadlines across NEET-UG &amp; IMAT.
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-purple-700 hover:bg-purple-800 transition-colors"
            >
              <PlusCircle className="h-4 w-4" />
              {showForm ? "Hide Form" : "Schedule Event"}
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(["ALL", "EXAM", "LECTURE", "DOUBT_SESSION", "DEADLINE"] as const).map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setTypeFilter(type)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
              typeFilter === type
                ? "bg-purple-700 text-white border-purple-700"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {type === "ALL" ? "All Events" : type.replace("_", " ")}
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
          onSubmit={handleCreateEvent}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4"
        >
          <h2 className="text-base font-black text-slate-900">Schedule New Calendar Event</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Event Type</label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value as CalendarEventType)}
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
                value={examTrack}
                onChange={(e) => setExamTrack(e.target.value as CommunicationTrackScope)}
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
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Ends At</label>
              <input
                type="datetime-local"
                required
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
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
              placeholder="e.g., IMAT Full Mock Exam Window"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Details (optional)</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Instructions, room link, or syllabus coverage..."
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
              disabled={isSaving}
              className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-purple-700 hover:bg-purple-800 disabled:opacity-50"
            >
              {isSaving ? "Saving..." : "Save Event"}
            </button>
          </div>
        </form>
      )}

      {/* Event List */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-32 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          <div className="h-32 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <CalendarDays className="h-8 w-8 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-700">No scheduled events found</p>
          <p className="text-xs text-slate-500">
            Events posted by Faculty or Administrators will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredEvents.map((evt) => (
            <div
              key={evt.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex items-start justify-between gap-3"
            >
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-black border ${EVENT_TYPE_BADGES[evt.eventType]}`}
                  >
                    {evt.eventType.replace("_", " ")}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                    {evt.examTrack === "NEET_UG" ? "NEET-UG" : evt.examTrack}
                  </span>
                </div>

                <h3 className="text-sm font-black text-slate-900">{evt.title}</h3>
                {evt.description && (
                  <p className="text-xs text-slate-600 leading-relaxed">{evt.description}</p>
                )}

                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 pt-1">
                  <Clock className="h-3.5 w-3.5 text-purple-600 shrink-0" />
                  <span>
                    {new Date(evt.startsAt).toLocaleString()} &rarr;{" "}
                    {new Date(evt.endsAt).toLocaleTimeString()}
                  </span>
                </div>
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => handleDeleteEvent(evt.id)}
                  title="Delete event"
                  className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 shrink-0"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
