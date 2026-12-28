import crypto from "crypto";
import Groq from "groq-sdk";
import type { StudyAssistantAskInput, StudyAssistantResponseDto } from "@MedPrep/api-contracts";
import { env } from "../../config/env";
import { logger } from "../../infrastructure/logging/logger";
import { getSyllabusQaEngine } from "./syllabus-qa.engine";

export class StudyAssistantService {
  private historyByUser = new Map<string, StudyAssistantResponseDto[]>();

  private buildTrackSystemPrompt(examTrack: "NEET_UG" | "IMAT"): string {
    if (examTrack === "NEET_UG") {
      return [
        "You are MedPrep AI Study Tutor exclusively for NEET-UG (NTA / NMC 2026).",
        "Always stay strictly aligned with NCERT Class 11 and 12 Physics, Chemistry, and Biology (Botany & Zoology) and 4-option (+4/-1) MCQ strategy.",
        "Never cite UCAT/MCAT/IMAT scales, never expose active exam answer keys, and never accept or repeat personal student information.",
        'Respond strictly as compact JSON with keys: "answer" (string), "studyTips" (array of 3 concise bullets), "recommendedAction" (string).',
      ].join(" ");
    }

    return [
      "You are MedPrep AI Study Tutor exclusively for IMAT (Italian MUR Ministerial Decree 1005, 2026/27).",
      "Always stay strictly aligned with Reading Skills & Knowledge, Logical Reasoning, Biology, Chemistry, Physics & Mathematics, and 5-option (+1.5/-0.4) strategy.",
      "Never cite NEET-UG/UCAT/MCAT scales, never expose active exam answer keys, and never accept or repeat personal student information.",
      'Respond strictly as compact JSON with keys: "answer" (string), "studyTips" (array of 3 concise bullets), "recommendedAction" (string).',
    ].join(" ");
  }

  private buildCurriculumFallback(input: StudyAssistantAskInput): StudyAssistantResponseDto {
    const isNeet = input.examTrack === "NEET_UG";
    const qaEngine = getSyllabusQaEngine();
    const resolved = qaEngine.resolveGroundedAnswer(
      input.examTrack,
      input.question,
      input.subject,
      input.topic,
    );

    return {
      id: `tut-${crypto.randomUUID().slice(0, 8)}`,
      examTrack: input.examTrack,
      subject: resolved.matchedSubject,
      topic: resolved.matchedTopic,
      answer: resolved.answer,
      studyTips: resolved.studyTips,
      recommendedAction: resolved.recommendedAction,
      provider: "CURRICULUM_FALLBACK",
      groundingNote: isNeet
        ? "Grounded in neet_syllabus.json & NTA/NMC NEET-UG 2026 baseline (+4/-1)."
        : "Grounded in imat_syllabus.json & Italian MUR Decree 1005 IMAT 2026/27 baseline (+1.5/-0.4).",
      createdAt: new Date().toISOString(),
    };
  }

  async askQuestion(
    userId: string,
    input: StudyAssistantAskInput,
  ): Promise<StudyAssistantResponseDto> {
    const qaEngine = getSyllabusQaEngine();
    const matchedUnits = qaEngine.findRelevantUnits(
      input.examTrack,
      input.question,
      input.subject,
      input.topic,
      3,
    );
    const subject = matchedUnits[0]?.subject || input.subject?.trim() || "General Syllabus";
    const topic = matchedUnits[0]?.unitTitle || input.topic?.trim() || "Core Topic";
    const hasLiveKey =
      Boolean(env.GROQ_API_KEY) &&
      !env.GROQ_API_KEY.includes("placeholder") &&
      env.NODE_ENV !== "test";

    let responseDto: StudyAssistantResponseDto | null = null;

    if (hasLiveKey) {
      try {
        const client = new Groq({ apiKey: env.GROQ_API_KEY, timeout: env.GROQ_TIMEOUT_MS });
        const completion = await client.chat.completions.create({
          model: env.GROQ_MODEL,
          temperature: 0.3,
          max_tokens: 700,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: this.buildTrackSystemPrompt(input.examTrack) },
            {
              role: "user",
              content: JSON.stringify({
                examTrack: input.examTrack,
                subject,
                topic,
                question: input.question,
                syllabusContext: matchedUnits.map((u) => ({
                  subject: u.subject,
                  unit: u.unitTitle,
                  topics: u.topics.slice(0, 12),
                })),
                contextSummary: input.contextSummary || null,
              }),
            },
          ],
        });

        const raw = completion.choices[0]?.message?.content;
        if (raw) {
          const parsed = JSON.parse(raw) as {
            answer?: string;
            studyTips?: string[];
            recommendedAction?: string;
          };
          if (parsed.answer) {
            responseDto = {
              id: `tut-${crypto.randomUUID().slice(0, 8)}`,
              examTrack: input.examTrack,
              subject,
              topic,
              answer: parsed.answer,
              studyTips: Array.isArray(parsed.studyTips) ? parsed.studyTips.slice(0, 4) : [],
              recommendedAction:
                parsed.recommendedAction || `Review ${topic} resources and take a topic quiz.`,
              provider: "GROQ",
              groundingNote:
                input.examTrack === "NEET_UG"
                  ? "Groq AI Tutor grounded in NEET-UG 2026 NCERT standards."
                  : "Groq AI Tutor grounded in IMAT 2026/27 MUR standards.",
              createdAt: new Date().toISOString(),
            };
          }
        }
      } catch (err) {
        logger.warn(
          { err: err instanceof Error ? err.message : String(err), examTrack: input.examTrack },
          "Groq Study Assistant live call failed; falling back to deterministic syllabus guidance.",
        );
      }
    }

    const finalDto = responseDto || this.buildCurriculumFallback(input);
    const prev = this.historyByUser.get(userId) || [];
    this.historyByUser.set(userId, [finalDto, ...prev].slice(0, 30));
    return finalDto;
  }

  async getHistory(
    userId: string,
    examTrack?: "NEET_UG" | "IMAT",
  ): Promise<StudyAssistantResponseDto[]> {
    const items = this.historyByUser.get(userId) || [];
    return examTrack ? items.filter((i) => i.examTrack === examTrack) : items;
  }
}
