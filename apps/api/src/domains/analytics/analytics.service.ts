import type {
  AssessmentResultDto,
  AttemptTrendPointDto,
  CohortAnalyticsSummaryDto,
  ExamTrackCode,
  MasteryLevel,
  RevisionPriority,
  SectionPerformanceDto,
  StudentAnalyticsReportDto,
  TopicMasteryDto,
} from "@MedPrep/api-contracts";
import { AssessmentsRepository, getAssessmentsRepository } from "../assessments";

const SECTION_LABELS: Record<string, string> = {
  NEET_PHYSICS: "Physics",
  NEET_CHEMISTRY: "Chemistry",
  NEET_BIOLOGY: "Biology (Botany & Zoology)",
  IMAT_READING: "Reading & Knowledge",
  IMAT_LOGIC: "Logical Reasoning",
  IMAT_BIO: "Biology",
  IMAT_CHEM: "Chemistry",
  IMAT_MATH_PHYS: "Physics & Mathematics",
};

const TRACK_SECTIONS: Record<ExamTrackCode, string[]> = {
  NEET_UG: ["NEET_PHYSICS", "NEET_CHEMISTRY", "NEET_BIOLOGY"],
  IMAT: ["IMAT_READING", "IMAT_LOGIC", "IMAT_BIO", "IMAT_CHEM", "IMAT_MATH_PHYS"],
};

function round1(val: number): number {
  return Number(val.toFixed(1));
}

function getSectionLabel(sectionCode: string): string {
  return (
    SECTION_LABELS[sectionCode] || sectionCode.replace(/^(NEET_|IMAT_)/, "").replace(/_/g, " ")
  );
}

export function computeStudentAnalyticsReport(
  profileId: string,
  examTrack: ExamTrackCode,
  userResults: AssessmentResultDto[],
  peerResults: AssessmentResultDto[] = [],
  nowIso = new Date().toISOString(),
): StudentAnalyticsReportDto {
  // Strictly enforce exam track segregation
  const trackUserResults = userResults
    .filter((r) => r.examTrack === examTrack)
    .sort((a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime());

  const trackPeerResults = peerResults.filter((r) => r.examTrack === examTrack);

  const maxScaleScore = examTrack === "IMAT" ? 90 : 720;
  const targetCompetitiveThreshold = examTrack === "IMAT" ? 60 : 600;
  const correctMarkPerQ = examTrack === "IMAT" ? 1.5 : 4;

  if (trackUserResults.length === 0) {
    return {
      profileId,
      examTrack,
      generatedAt: nowIso,
      totalAttempts: 0,
      totalQuestionsSolved: 0,
      totalCorrect: 0,
      totalIncorrect: 0,
      totalUnanswered: 0,
      overallAccuracyPercentage: 0,
      overallScorePercentage: 0,
      benchmark: {
        studentAveragePercentage: 0,
        studentBestPercentage: 0,
        studentBestRawScore: 0,
        studentLatestRawScore: 0,
        maxScaleScore,
        projectedExamScore: 0,
        targetCompetitiveThreshold,
        cohortAveragePercentage:
          trackPeerResults.length > 0
            ? round1(
                trackPeerResults.reduce((sum, r) => sum + r.percentage, 0) /
                  trackPeerResults.length,
              )
            : null,
        cohortAttemptCount: trackPeerResults.length,
      },
      sectionBreakdown: [],
      scoreHistory: [],
      revisionIntelligence: [],
      strengths: [],
      focusAreas: [],
    };
  }

  let totalCorrect = 0;
  let totalIncorrect = 0;
  let totalUnanswered = 0;
  let sumRawScore = 0;
  let sumMaxScore = 0;

  const sectionAcc = new Map<
    string,
    {
      correctCount: number;
      incorrectCount: number;
      unansweredCount: number;
      rawScore: number;
      maxScore: number;
    }
  >();

  // Initialize official track sections so section-wise layout remains consistent
  for (const code of TRACK_SECTIONS[examTrack]) {
    sectionAcc.set(code, {
      correctCount: 0,
      incorrectCount: 0,
      unansweredCount: 0,
      rawScore: 0,
      maxScore: 0,
    });
  }

  const topicAcc = new Map<
    string,
    {
      topicKey: string;
      topicTitle: string;
      sectionCode: string;
      questionsSeen: number;
      correctCount: number;
      incorrectCount: number;
      unansweredCount: number;
    }
  >();

  const scoreHistory: AttemptTrendPointDto[] = [];

  for (const res of trackUserResults) {
    totalCorrect += res.correctCount;
    totalIncorrect += res.incorrectCount;
    totalUnanswered += res.unansweredCount;
    sumRawScore += res.rawScore;
    sumMaxScore += res.maxPossibleScore;

    scoreHistory.push({
      attemptId: res.attemptId,
      assessmentId: res.assessmentId,
      assessmentTitle: res.title,
      assessmentType:
        res.maxPossibleScore >= (examTrack === "IMAT" ? 60 : 120)
          ? "FULL_MOCK"
          : Object.keys(res.sectionBreakdown).length > 1
            ? "FULL_MOCK"
            : "TOPIC_PRACTICE",
      submittedAt: res.submittedAt,
      rawScore: res.rawScore,
      maxPossibleScore: res.maxPossibleScore,
      percentage: res.percentage,
      accuracyPercentage: res.accuracyPercentage,
      correctCount: res.correctCount,
      incorrectCount: res.incorrectCount,
      unansweredCount: res.unansweredCount,
    });

    for (const [secKey, breakdown] of Object.entries(res.sectionBreakdown)) {
      const existing = sectionAcc.get(secKey) || {
        correctCount: 0,
        incorrectCount: 0,
        unansweredCount: 0,
        rawScore: 0,
        maxScore: 0,
      };
      existing.correctCount += breakdown.correctCount;
      existing.incorrectCount += breakdown.incorrectCount;
      existing.unansweredCount += breakdown.unansweredCount;
      existing.rawScore = Number((existing.rawScore + breakdown.score).toFixed(2));
      const secTotalQ =
        breakdown.correctCount + breakdown.incorrectCount + breakdown.unansweredCount;
      const computedMax =
        breakdown.maxScore > 0
          ? breakdown.maxScore
          : Number((secTotalQ * correctMarkPerQ).toFixed(2));
      existing.maxScore = Number((existing.maxScore + computedMax).toFixed(2));
      sectionAcc.set(secKey, existing);
    }

    for (const sol of res.solutions || []) {
      const topicTitle = sol.syllabusNodeTitle || getSectionLabel(sol.sectionCode);
      const topicKey = sol.syllabusNodeId || `${sol.sectionCode}:${topicTitle}`;
      const existingTopic = topicAcc.get(topicKey) || {
        topicKey,
        topicTitle,
        sectionCode: sol.sectionCode,
        questionsSeen: 0,
        correctCount: 0,
        incorrectCount: 0,
        unansweredCount: 0,
      };
      existingTopic.questionsSeen += 1;
      if (sol.isUnanswered) {
        existingTopic.unansweredCount += 1;
      } else if (sol.isCorrect) {
        existingTopic.correctCount += 1;
      } else {
        existingTopic.incorrectCount += 1;
      }
      topicAcc.set(topicKey, existingTopic);
    }
  }

  const totalQuestionsSolved = totalCorrect + totalIncorrect + totalUnanswered;
  const attemptedTotal = totalCorrect + totalIncorrect;
  const overallAccuracyPercentage =
    attemptedTotal > 0 ? round1((totalCorrect / attemptedTotal) * 100) : 0;
  const overallScorePercentage = sumMaxScore > 0 ? round1((sumRawScore / sumMaxScore) * 100) : 0;

  const studentAveragePercentage = round1(
    trackUserResults.reduce((sum, r) => sum + r.percentage, 0) / trackUserResults.length,
  );
  const bestAttempt = trackUserResults.reduce((best, r) =>
    r.percentage > best.percentage ? r : best,
  );
  const latestAttempt = trackUserResults[trackUserResults.length - 1];
  const projectedExamScore = Math.max(
    0,
    Math.min(maxScaleScore, Math.round((overallScorePercentage / 100) * maxScaleScore)),
  );

  const cohortAveragePercentage =
    trackPeerResults.length > 0
      ? round1(trackPeerResults.reduce((sum, r) => sum + r.percentage, 0) / trackPeerResults.length)
      : null;

  const sectionBreakdown: SectionPerformanceDto[] = Array.from(sectionAcc.entries())
    .filter(([, s]) => s.correctCount + s.incorrectCount + s.unansweredCount > 0)
    .map(([sectionCode, s]) => {
      const totalQ = s.correctCount + s.incorrectCount + s.unansweredCount;
      const attempted = s.correctCount + s.incorrectCount;
      const accuracyPercentage = attempted > 0 ? round1((s.correctCount / attempted) * 100) : 0;
      const coveragePercentage = totalQ > 0 ? round1((attempted / totalQ) * 100) : 0;

      let masteryLevel: MasteryLevel = "MODERATE";
      if (attempted === 0 || accuracyPercentage < 50) {
        masteryLevel = "NEEDS_FOCUS";
      } else if (accuracyPercentage >= 75) {
        masteryLevel = "STRONG";
      }

      return {
        sectionCode,
        sectionLabel: getSectionLabel(sectionCode),
        questionsAttempted: attempted,
        totalQuestions: totalQ,
        correctCount: s.correctCount,
        incorrectCount: s.incorrectCount,
        unansweredCount: s.unansweredCount,
        rawScore: s.rawScore,
        maxScore: s.maxScore,
        accuracyPercentage,
        coveragePercentage,
        masteryLevel,
      };
    });

  const priorityRank: Record<RevisionPriority, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };

  const revisionIntelligence: TopicMasteryDto[] = Array.from(topicAcc.values())
    .map((t) => {
      const attempted = t.correctCount + t.incorrectCount;
      const accuracyPercentage = attempted > 0 ? round1((t.correctCount / attempted) * 100) : 0;

      let priority: RevisionPriority = "LOW";
      if ((attempted > 0 && accuracyPercentage < 50) || t.incorrectCount >= 2 || attempted === 0) {
        priority = "HIGH";
      } else if (accuracyPercentage < 75 || t.unansweredCount >= 2) {
        priority = "MEDIUM";
      }

      const sectionName = getSectionLabel(t.sectionCode);
      let recommendation: string;
      if (attempted === 0) {
        recommendation = `All ${t.questionsSeen} question(s) in ${t.topicTitle} (${sectionName}) were skipped. Review core concepts and attempt untimed practice.`;
      } else if (priority === "HIGH") {
        recommendation = `${accuracyPercentage}% accuracy across ${attempted} attempted question(s) in ${sectionName} (${t.incorrectCount} incorrect). Re-study ${t.topicTitle} notes and solve targeted DPPs.`;
      } else if (priority === "MEDIUM") {
        recommendation = `${accuracyPercentage}% accuracy across ${attempted} attempted question(s). Reinforce edge-case concepts and revisit ${t.incorrectCount} missed item(s).`;
      } else {
        recommendation = `Strong mastery (${accuracyPercentage}% accuracy across ${attempted} attempted question(s)). Maintain retention with periodic timed drills.`;
      }

      return {
        topicKey: t.topicKey,
        topicTitle: t.topicTitle,
        sectionCode: t.sectionCode,
        questionsSeen: t.questionsSeen,
        questionsAttempted: attempted,
        correctCount: t.correctCount,
        incorrectCount: t.incorrectCount,
        unansweredCount: t.unansweredCount,
        accuracyPercentage,
        priority,
        recommendation,
      };
    })
    .sort((a, b) => {
      const rankDiff = priorityRank[a.priority] - priorityRank[b.priority];
      if (rankDiff !== 0) return rankDiff;
      return a.accuracyPercentage - b.accuracyPercentage;
    });

  const strengths = sectionBreakdown
    .filter((s) => s.masteryLevel === "STRONG")
    .map((s) => `${s.sectionLabel} (${s.accuracyPercentage}% accuracy)`);

  const focusAreas = sectionBreakdown
    .filter((s) => s.masteryLevel !== "STRONG")
    .map((s) => `${s.sectionLabel} (${s.accuracyPercentage}% accuracy)`);

  return {
    profileId,
    examTrack,
    generatedAt: nowIso,
    totalAttempts: trackUserResults.length,
    totalQuestionsSolved,
    totalCorrect,
    totalIncorrect,
    totalUnanswered,
    overallAccuracyPercentage,
    overallScorePercentage,
    benchmark: {
      studentAveragePercentage,
      studentBestPercentage: bestAttempt.percentage,
      studentBestRawScore: bestAttempt.rawScore,
      studentLatestRawScore: latestAttempt.rawScore,
      maxScaleScore,
      projectedExamScore,
      targetCompetitiveThreshold,
      cohortAveragePercentage,
      cohortAttemptCount: trackPeerResults.length,
    },
    sectionBreakdown,
    scoreHistory,
    revisionIntelligence,
    strengths,
    focusAreas,
  };
}

export class AnalyticsService {
  constructor(
    private readonly assessmentsRepo: AssessmentsRepository = getAssessmentsRepository(),
  ) {}

  async getOverview(
    profileId: string,
    examTrack: ExamTrackCode,
  ): Promise<StudentAnalyticsReportDto> {
    const [userAttempts, allTrackAttempts] = await Promise.all([
      this.assessmentsRepo.listFinalizedAttemptsByUser(profileId, examTrack),
      this.assessmentsRepo.listFinalizedAttemptsByTrack(examTrack),
    ]);

    const userResults = userAttempts
      .map((a) => a.result)
      .filter((r): r is AssessmentResultDto => Boolean(r));

    const peerResults = allTrackAttempts
      .filter((a) => a.profileId !== profileId && a.result)
      .map((a) => a.result as AssessmentResultDto);

    return computeStudentAnalyticsReport(profileId, examTrack, userResults, peerResults);
  }

  async getCohortSummary(examTrack: ExamTrackCode): Promise<CohortAnalyticsSummaryDto> {
    const allTrackAttempts = await this.assessmentsRepo.listFinalizedAttemptsByTrack(examTrack);
    const finalized = allTrackAttempts.filter((a) => Boolean(a.result));
    const uniqueStudents = new Set(finalized.map((a) => a.profileId));
    const results = finalized.map((a) => a.result as AssessmentResultDto);
    const aggregated = computeStudentAnalyticsReport("COHORT", examTrack, results, []);
    const highestRawScore = results.length > 0 ? Math.max(...results.map((r) => r.rawScore)) : 0;

    return {
      examTrack,
      generatedAt: aggregated.generatedAt,
      totalStudentsEvaluated: uniqueStudents.size,
      totalSubmittedAttempts: results.length,
      cohortAveragePercentage: aggregated.overallScorePercentage,
      cohortAverageAccuracyPercentage: aggregated.overallAccuracyPercentage,
      highestRawScore: Number(highestRawScore.toFixed(2)),
      maxScaleScore: aggregated.benchmark.maxScaleScore,
      sectionHealth: aggregated.sectionBreakdown,
      topWeakTopics: aggregated.revisionIntelligence
        .filter((t) => t.priority !== "LOW")
        .slice(0, 6),
    };
  }
}
