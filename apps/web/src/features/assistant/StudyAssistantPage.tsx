import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../shared/context/AuthContext";
import { apiClient } from "../../shared/api/client";
import { NEET_SYLLABUS_PACKAGE, IMAT_SYLLABUS_PACKAGE } from "../curriculum/syllabusData";
import { Send, Sparkles, AlertCircle, Compass, Trash2 } from "lucide-react";

const NEET_SUGGESTIONS = [
  "Explain DNA replication and Central Dogma simply",
  "Why does Bohr model fail for multi-electron atoms?",
  "How do I quickly remember SN1 vs SN2 reactions?",
  "Give me a 5-minute revision trick for Newton's laws",
];

const IMAT_SUGGESTIONS = [
  "How do I avoid traps in IMAT Logical Reasoning?",
  "Summarize cellular respiration ATP yield for IMAT",
  "Key equilibrium formulas for IMAT Chemistry",
  "How should I pace 100 minutes for 60 IMAT questions?",
];

export const StudyAssistantPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { user, activeTrack, availableTracks, setActiveTrack, canUploadResources } = useAuth();
  const track = activeTrack || "NEET_UG";
  const isNeet = track === "NEET_UG";
  const showTrackSwitcher = canUploadResources || availableTracks.length > 1;
  const queryClient = useQueryClient();

  const syllabusPkg = isNeet ? NEET_SYLLABUS_PACKAGE : IMAT_SYLLABUS_PACKAGE;
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [selectedTopic, setSelectedTopic] = useState<string>(searchParams.get("topic") || "");
  const [question, setQuestion] = useState("");
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [sentPromptsById, setSentPromptsById] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem("medprep_tutor_prompts_v1");
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });
  const [isAsking, setIsAsking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [clearedBeforeId, setClearedBeforeId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const currentSubjectObj =
    syllabusPkg.subjects.find((s) => s.name === selectedSubject) || syllabusPkg.subjects[0];
  const subject = currentSubjectObj?.name || "";
  const topicOptions = currentSubjectObj?.units.map((u) => u.title) || [];
  const topic =
    selectedTopic && topicOptions.includes(selectedTopic)
      ? selectedTopic
      : topicOptions[0] || "";

  const { data: history = [], isLoading } = useQuery({
    queryKey: ["study-assistant-history", track],
    queryFn: () => apiClient.getStudyAssistantHistory(track),
  });

  // Reverse so conversation flows chronologically top -> bottom like a real chat
  const messages = useMemo(() => {
    const ordered = [...history].reverse();
    if (!clearedBeforeId) return ordered;
    const idx = ordered.findIndex((m) => m.id === clearedBeforeId);
    return idx >= 0 ? ordered.slice(idx + 1) : ordered;
  }, [history, clearedBeforeId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, pendingQuestion, isAsking]);

  const suggestions = isNeet ? NEET_SUGGESTIONS : IMAT_SUGGESTIONS;

  const submitQuestion = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (trimmed.length < 3 || isAsking) return;
    setErrorMsg(null);
    setPendingQuestion(trimmed);
    setQuestion("");
    setIsAsking(true);
    try {
      const response = await apiClient.askStudyAssistant({
        examTrack: track,
        subject: subject || undefined,
        topic: topic || undefined,
        question: trimmed,
      });
      if (response?.id) {
        setSentPromptsById((prev) => {
          const next = { ...prev, [response.id]: trimmed };
          try {
            localStorage.setItem("medprep_tutor_prompts_v1", JSON.stringify(next));
          } catch {
            // ignore storage quota errors
          }
          return next;
        });
      }
      await queryClient.invalidateQueries({ queryKey: ["study-assistant-history", track] });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to reach AI Study Tutor.");
    } finally {
      setPendingQuestion(null);
      setIsAsking(false);
    }
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitQuestion(question);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitQuestion(question);
    }
  };

  const userInitial = (user?.fullName || user?.email || "S")[0].toUpperCase();

  return (
    <div className="flex flex-col h-[calc(100vh-8.5rem)] min-h-[560px] max-w-5xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Chat Header with AI Tutor Avatar */}
      <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative shrink-0">
            <img
              src="/ai-tutor-avatar.svg"
              alt="MedTutor AI"
              className="h-11 w-11 rounded-full object-cover border-2 border-emerald-300 bg-white shadow-xs"
            />
            <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-500 border-2 border-white" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-base font-black text-slate-900 truncate">MedTutor AI</h1>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                  isNeet
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-blue-50 text-blue-700 border-blue-200"
                }`}
              >
                {isNeet ? "NEET-UG" : "IMAT"}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate">
              Online &bull; Grounded in {isNeet ? "NTA/NMC 2026 NCERT" : "MUR IMAT 2026/27"} syllabus
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {showTrackSwitcher && (
            <div className="inline-flex items-center rounded-xl bg-white p-0.5 border border-slate-200">
              <button
                type="button"
                onClick={() => setActiveTrack("NEET_UG")}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                  isNeet ? "bg-emerald-600 text-white" : "text-slate-600"
                }`}
              >
                NEET-UG
              </button>
              <button
                type="button"
                onClick={() => setActiveTrack("IMAT")}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                  !isNeet ? "bg-blue-600 text-white" : "text-slate-600"
                }`}
              >
                IMAT
              </button>
            </div>
          )}

          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => setClearedBeforeId(messages[messages.length - 1]?.id || null)}
              title="Clear visible chat"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              New Chat
            </button>
          )}
        </div>
      </div>

      {/* Compact Context Selector Bar */}
      <div className="px-5 py-2.5 border-b border-slate-100 bg-white flex flex-wrap items-center gap-2 shrink-0 text-xs">
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 mr-1">
          <Sparkles className="h-3.5 w-3.5 text-emerald-500" /> Context:
        </span>
        <select
          value={subject}
          onChange={(e) => {
            const nextSub = e.target.value;
            setSelectedSubject(nextSub);
            const found = syllabusPkg.subjects.find((s) => s.name === nextSub);
            setSelectedTopic(found?.units[0]?.title || "");
          }}
          aria-label="Select subject context"
          className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700"
        >
          {syllabusPkg.subjects.map((s) => (
            <option key={s.id} value={s.name}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          value={topic}
          onChange={(e) => setSelectedTopic(e.target.value)}
          aria-label="Select topic context"
          className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700 max-w-[240px] truncate"
        >
          {topicOptions.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>
      </div>

      {/* Error Toast */}
      {errorMsg && (
        <div className="mx-5 mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2 shrink-0">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      {/* Scrollable Chat Thread */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5 bg-slate-50/40">
        {isLoading ? (
          <div className="space-y-3">
            <div className="h-16 w-2/3 rounded-2xl bg-slate-200/70 animate-pulse" />
            <div className="h-24 w-3/4 rounded-2xl bg-slate-200/70 animate-pulse ml-auto" />
          </div>
        ) : (
          <>
            {/* Welcome Greeting Bubble */}
            <div className="flex items-start gap-3 max-w-2xl">
              <img
                src="/ai-tutor-avatar.svg"
                alt="MedTutor AI"
                className="h-9 w-9 rounded-full object-cover border border-emerald-200 bg-white shrink-0 mt-0.5"
              />
              <div className="rounded-2xl rounded-tl-xs bg-white border border-slate-200 px-4 py-3 shadow-2xs space-y-2.5">
                <p className="text-xs text-slate-800 leading-relaxed">
                  Hi <strong>{user?.fullName || "Aspirant"}</strong>! I&apos;m{" "}
                  <strong>MedTutor AI</strong>, your {isNeet ? "NEET-UG" : "IMAT"} study assistant.
                  Ask me any concept doubt, formula derivation, or revision strategy—I&apos;ll keep
                  answers grounded in your syllabus.
                </p>
                {messages.length === 0 && !pendingQuestion && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {suggestions.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => submitQuestion(prompt)}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                          isNeet
                            ? "bg-emerald-50/80 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                            : "bg-blue-50/80 text-blue-800 border-blue-200 hover:bg-blue-100"
                        }`}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Conversation Messages */}
            {messages.map((item) => (
              <div key={item.id} className="space-y-4">
                {/* User Message Bubble */}
                <div className="flex items-start justify-end gap-2.5">
                  <div
                    className={`max-w-[78%] rounded-2xl rounded-tr-xs px-4 py-2.5 text-xs text-white shadow-2xs ${
                      isNeet ? "bg-emerald-600" : "bg-blue-600"
                    }`}
                  >
                    <p className="leading-relaxed whitespace-pre-line">
                      {sentPromptsById[item.id] || `Asked about ${item.topic}`}
                    </p>
                    <div className="text-[10px] text-white/75 mt-1 text-right">
                      {item.subject} &bull; {item.topic}
                    </div>
                  </div>
                  <div
                    className={`h-8 w-8 rounded-full flex items-center justify-center font-black text-xs shrink-0 mt-0.5 ${
                      isNeet ? "bg-emerald-100 text-emerald-800" : "bg-blue-100 text-blue-800"
                    }`}
                  >
                    {userInitial}
                  </div>
                </div>

                {/* Bot Reply Bubble */}
                <div className="flex items-start gap-3 max-w-[85%]">
                  <img
                    src="/ai-tutor-avatar.svg"
                    alt="MedTutor AI"
                    className="h-9 w-9 rounded-full object-cover border border-emerald-200 bg-white shrink-0 mt-0.5"
                  />
                  <div className="rounded-2xl rounded-tl-xs bg-white border border-slate-200 px-4 py-3.5 shadow-2xs space-y-2.5">
                    <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-line">
                      {item.answer}
                    </p>

                    {item.studyTips.length > 0 && (
                      <ul className="space-y-1 bg-slate-50 px-3 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-700 list-disc list-inside">
                        {item.studyTips.map((tip) => (
                          <li key={tip}>{tip}</li>
                        ))}
                      </ul>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 text-[11px] text-slate-500">
                      <span
                        className={`flex items-center gap-1 font-semibold ${
                          isNeet ? "text-emerald-700" : "text-blue-700"
                        }`}
                      >
                        <Compass className="h-3.5 w-3.5 shrink-0" />
                        {item.recommendedAction}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">{item.provider}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {/* Optimistic Pending User Message + Typing Indicator */}
            {pendingQuestion && (
              <div className="space-y-4">
                <div className="flex items-start justify-end gap-2.5">
                  <div
                    className={`max-w-[78%] rounded-2xl rounded-tr-xs px-4 py-2.5 text-xs text-white shadow-2xs ${
                      isNeet ? "bg-emerald-600" : "bg-blue-600"
                    }`}
                  >
                    <p className="leading-relaxed whitespace-pre-line">{pendingQuestion}</p>
                  </div>
                  <div
                    className={`h-8 w-8 rounded-full flex items-center justify-center font-black text-xs shrink-0 mt-0.5 ${
                      isNeet ? "bg-emerald-100 text-emerald-800" : "bg-blue-100 text-blue-800"
                    }`}
                  >
                    {userInitial}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <img
                    src="/ai-tutor-avatar.svg"
                    alt="MedTutor AI"
                    className="h-9 w-9 rounded-full object-cover border border-emerald-200 bg-white shrink-0"
                  />
                  <div className="rounded-2xl rounded-tl-xs bg-white border border-slate-200 px-4 py-3 shadow-2xs flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-bounce" />
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-bounce [animation-delay:120ms]" />
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-bounce [animation-delay:240ms]" />
                    <span className="text-[11px] font-semibold text-slate-500 ml-1">
                      MedTutor AI is thinking...
                    </span>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Bottom Chat Composer */}
      <form
        onSubmit={handleAsk}
        className="px-4 py-3 border-t border-slate-200 bg-white shrink-0 space-y-2"
      >
        {messages.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {suggestions.slice(0, 3).map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={isAsking}
                onClick={() => submitQuestion(prompt)}
                className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-600 whitespace-nowrap transition-colors disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-end gap-2">
          <textarea
            rows={1}
            required
            minLength={3}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Message MedTutor AI about ${subject || track}... (Enter to send)`}
            className="flex-1 resize-none px-4 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500 max-h-28"
          />
          <button
            type="submit"
            disabled={isAsking || question.trim().length < 3}
            aria-label="Send message"
            className={`inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl text-xs font-bold text-white transition-colors disabled:opacity-50 shrink-0 ${
              isNeet ? "bg-emerald-600 hover:bg-emerald-700" : "bg-blue-600 hover:bg-blue-700"
            }`}
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </div>
      </form>
    </div>
  );
};
