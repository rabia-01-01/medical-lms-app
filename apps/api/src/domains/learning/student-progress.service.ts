import type {
  ExamTrackCode,
  StudentLearningSummaryDto,
  StudentTopicDetailDto,
  TopicProgressDto,
  UpdateTopicProgressInput,
} from "@MedPrep/api-contracts";
import {
  StudentProgressRepository,
  StudentTopicProgressRecord,
  getStudentProgressRepository,
} from "./student-progress.repository";
import { getSyllabusCatalogIndex } from "./syllabus-catalog";

export class StudentProgressService {
  constructor(
    private readonly repository: StudentProgressRepository = getStudentProgressRepository(),
  ) {}

  async getStudentProgress(profileId: string, prefixFilter?: string): Promise<TopicProgressDto[]> {
    const records = await this.repository.listByProfile(profileId);
    const filtered = prefixFilter
      ? records.filter((r) => r.syllabus_node_id.startsWith(prefixFilter))
      : records;
    return filtered.map((r) => this.toDto(r));
  }

  async updateTopicProgress(
    profileId: string,
    syllabusNodeId: string,
    input: UpdateTopicProgressInput,
    studentIdentity?: { email?: string; fullName?: string },
  ): Promise<TopicProgressDto> {
    if (!syllabusNodeId || !syllabusNodeId.trim()) {
      throw new Error("syllabusNodeId is required.");
    }

    const catalog = getSyllabusCatalogIndex().lookupTopic(syllabusNodeId);
    const inferredTrack: ExamTrackCode =
      input.examTrack ||
      catalog?.examTrack ||
      (syllabusNodeId.startsWith("imat") ? "IMAT" : "NEET_UG");

    const updated = await this.repository.upsertProgress(
      profileId,
      syllabusNodeId,
      input.status,
      input.masteryScore,
      {
        studentName: studentIdentity?.fullName || studentIdentity?.email || profileId,
        studentEmail: studentIdentity?.email,
        examTrack: inferredTrack,
        subjectName: input.subjectName || catalog?.subjectName,
        chapterId: input.chapterId || catalog?.chapterId,
        chapterTitle: input.chapterTitle || catalog?.chapterTitle,
        topicTitle: input.topicTitle || catalog?.topicTitle,
      },
    );

    return this.toDto(updated);
  }

  async getAllStudentSummaries(examTrack?: ExamTrackCode): Promise<StudentLearningSummaryDto[]> {
    const allRecords = await this.repository.listAllRecords();
    const catalog = getSyllabusCatalogIndex();

    const byStudentTrack = new Map<
      string,
      {
        profileId: string;
        fullName: string;
        email: string;
        examTrack: ExamTrackCode;
        records: StudentTopicProgressRecord[];
      }
    >();

    for (const r of allRecords) {
      const meta = catalog.lookupTopic(r.syllabus_node_id);
      const track: ExamTrackCode =
        r.exam_track ||
        meta?.examTrack ||
        (r.syllabus_node_id.startsWith("imat") ? "IMAT" : "NEET_UG");
      if (examTrack && track !== examTrack) continue;

      const key = `${r.profile_id}::${track}`;
      const existing = byStudentTrack.get(key) || {
        profileId: r.profile_id,
        fullName: r.student_name || r.student_email || r.profile_id,
        email: r.student_email || "",
        examTrack: track,
        records: [],
      };
      existing.records.push(r);
      byStudentTrack.set(key, existing);
    }

    const summaries: StudentLearningSummaryDto[] = [];
    for (const group of byStudentTrack.values()) {
      const stats = catalog.getTrackStats(group.examTrack);
      const completedTopics: StudentTopicDetailDto[] = [];
      const completedByChapter = new Map<string, number>();
      const touchedChapters = new Set<string>();
      const chapterTitles = new Map<string, string>();
      let topicsInProgressCount = 0;
      let lastActivityAt: string | null = null;

      for (const r of group.records) {
        if (!lastActivityAt || r.updated_at > lastActivityAt) {
          lastActivityAt = r.updated_at;
        }
        const meta = catalog.lookupTopic(r.syllabus_node_id);
        const chapterId = r.chapter_id || meta?.chapterId || r.syllabus_node_id;
        const chapterTitle = r.chapter_title || meta?.chapterTitle || chapterId;
        const subjectName = r.subject_name || meta?.subjectName || group.examTrack;
        const topicTitle = r.topic_title || meta?.topicTitle || r.syllabus_node_id;
        chapterTitles.set(chapterId, chapterTitle);

        if (r.status === "COMPLETED") {
          touchedChapters.add(chapterId);
          completedByChapter.set(chapterId, (completedByChapter.get(chapterId) || 0) + 1);
          completedTopics.push({
            syllabusNodeId: r.syllabus_node_id,
            subjectName,
            chapterId,
            chapterTitle,
            topicTitle,
            status: r.status,
            completedAt: r.completed_at,
            updatedAt: r.updated_at,
          });
        } else if (r.status === "IN_PROGRESS") {
          touchedChapters.add(chapterId);
          topicsInProgressCount += 1;
        }
      }

      const completedChapters: string[] = [];
      for (const [chapId, count] of completedByChapter.entries()) {
        const totalInChap = stats.topicsPerChapter.get(chapId) || 1;
        if (count >= totalInChap) {
          completedChapters.push(chapterTitles.get(chapId) || chapId);
        }
      }

      const totalTopics = stats.totalTopics || Math.max(completedTopics.length, 1);
      const completionPercent = Math.min(
        100,
        Math.round((completedTopics.length / totalTopics) * 100),
      );

      summaries.push({
        profileId: group.profileId,
        fullName: group.fullName,
        email: group.email,
        examTrack: group.examTrack,
        totalChaptersInTrack: stats.totalChapters,
        totalTopicsInTrack: stats.totalTopics,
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

    return summaries.sort((a, b) => b.topicsCompletedCount - a.topicsCompletedCount);
  }

  private toDto(record: StudentTopicProgressRecord): TopicProgressDto {
    return {
      id: record.id,
      profileId: record.profile_id,
      syllabusNodeId: record.syllabus_node_id,
      status: record.status,
      masteryScore: record.mastery_score,
      completedAt: record.completed_at,
      updatedAt: record.updated_at,
    };
  }
}
