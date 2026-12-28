import type {
  ExamTrackCode,
  ProgressStatus,
  StudentLearningSummaryDto,
  StudentTopicDetailDto,
} from "@MedPrep/api-contracts";
import { IMAT_SYLLABUS_PACKAGE, NEET_SYLLABUS_PACKAGE } from "./syllabusData";

export interface FrontendTopicMeta {
  topicId: string;
  examTrack: ExamTrackCode;
  subjectName: string;
  chapterId: string;
  chapterTitle: string;
  topicTitle: string;
}

const topicIndex = new Map<string, FrontendTopicMeta>();
const topicsPerChapter = new Map<string, number>();

function registerPackage(pkg: typeof NEET_SYLLABUS_PACKAGE): {
  totalChapters: number;
  totalTopics: number;
} {
  let chapters = 0;
  let topics = 0;
  for (const subj of pkg.subjects) {
    for (const unit of subj.units) {
      chapters += 1;
      topicsPerChapter.set(unit.id, unit.topics.length);
      for (const topic of unit.topics) {
        topics += 1;
        topicIndex.set(topic.id, {
          topicId: topic.id,
          examTrack: pkg.examTrack,
          subjectName: subj.name,
          chapterId: unit.id,
          chapterTitle: unit.title,
          topicTitle: topic.name,
        });
      }
    }
  }
  return { totalChapters: chapters, totalTopics: topics };
}

const neetTotals = registerPackage(NEET_SYLLABUS_PACKAGE);
const imatTotals = registerPackage(IMAT_SYLLABUS_PACKAGE);

export function lookupSyllabusTopic(topicId: string): FrontendTopicMeta | null {
  return topicIndex.get(topicId) || null;
}

export function getTrackTotals(examTrack: ExamTrackCode): {
  totalChapters: number;
  totalTopics: number;
} {
  return examTrack === "IMAT" ? imatTotals : neetTotals;
}

export interface StoredStudentProgressRecord {
  profileId: string;
  fullName: string;
  email: string;
  examTrack: ExamTrackCode;
  subjectName: string;
  chapterId: string;
  chapterTitle: string;
  topicTitle: string;
  syllabusNodeId: string;
  status: ProgressStatus;
  completedAt: string | null;
  updatedAt: string;
}

export function buildFallbackStudentSummaries(
  records: StoredStudentProgressRecord[],
  trackFilter?: ExamTrackCode,
): StudentLearningSummaryDto[] {
  const byStudent = new Map<
    string,
    {
      profileId: string;
      fullName: string;
      email: string;
      examTrack: ExamTrackCode;
      items: StoredStudentProgressRecord[];
    }
  >();

  for (const r of records) {
    const meta = lookupSyllabusTopic(r.syllabusNodeId);
    const track =
      r.examTrack || meta?.examTrack || (r.syllabusNodeId.startsWith("imat") ? "IMAT" : "NEET_UG");
    if (trackFilter && track !== trackFilter) continue;

    const key = `${r.profileId}::${track}`;
    const existing = byStudent.get(key) || {
      profileId: r.profileId,
      fullName: r.fullName || r.email || r.profileId,
      email: r.email || "",
      examTrack: track,
      items: [],
    };
    existing.items.push(r);
    byStudent.set(key, existing);
  }

  const out: StudentLearningSummaryDto[] = [];
  for (const group of byStudent.values()) {
    const totals = getTrackTotals(group.examTrack);
    const completedTopics: StudentTopicDetailDto[] = [];
    const completedByChapter = new Map<string, number>();
    const touchedChapters = new Set<string>();
    const chapterTitles = new Map<string, string>();
    let topicsInProgressCount = 0;
    let lastActivityAt: string | null = null;

    for (const r of group.items) {
      if (!lastActivityAt || r.updatedAt > lastActivityAt) lastActivityAt = r.updatedAt;
      const meta = lookupSyllabusTopic(r.syllabusNodeId);
      const chapterId = r.chapterId || meta?.chapterId || r.syllabusNodeId;
      const chapterTitle = r.chapterTitle || meta?.chapterTitle || chapterId;
      const subjectName = r.subjectName || meta?.subjectName || group.examTrack;
      const topicTitle = r.topicTitle || meta?.topicTitle || r.syllabusNodeId;
      chapterTitles.set(chapterId, chapterTitle);

      if (r.status === "COMPLETED") {
        touchedChapters.add(chapterId);
        completedByChapter.set(chapterId, (completedByChapter.get(chapterId) || 0) + 1);
        completedTopics.push({
          syllabusNodeId: r.syllabusNodeId,
          subjectName,
          chapterId,
          chapterTitle,
          topicTitle,
          status: r.status,
          completedAt: r.completedAt,
          updatedAt: r.updatedAt,
        });
      } else if (r.status === "IN_PROGRESS") {
        touchedChapters.add(chapterId);
        topicsInProgressCount += 1;
      }
    }

    const completedChapters: string[] = [];
    for (const [chapId, count] of completedByChapter.entries()) {
      const targetCount = topicsPerChapter.get(chapId) || 1;
      if (count >= targetCount) {
        completedChapters.push(chapterTitles.get(chapId) || chapId);
      }
    }

    const completionPercent =
      totals.totalTopics > 0
        ? Math.min(100, Math.round((completedTopics.length / totals.totalTopics) * 100))
        : 0;

    out.push({
      profileId: group.profileId,
      fullName: group.fullName,
      email: group.email,
      examTrack: group.examTrack,
      totalChaptersInTrack: totals.totalChapters,
      totalTopicsInTrack: totals.totalTopics,
      chaptersCompletedCount: completedChapters.length,
      chaptersInProgressCount: touchedChapters.size,
      topicsCompletedCount: completedTopics.length,
      topicsInProgressCount,
      completionPercent,
      completedChapters,
      completedTopics: completedTopics.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      lastActivityAt,
    });
  }

  return out.sort((a, b) => b.topicsCompletedCount - a.topicsCompletedCount);
}
