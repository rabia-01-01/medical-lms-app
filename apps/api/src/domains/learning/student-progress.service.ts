import { TopicProgressDto, UpdateTopicProgressInput } from "@MedPrep/api-contracts";
import {
  StudentProgressRepository,
  StudentTopicProgressRecord,
  getStudentProgressRepository,
} from "./student-progress.repository";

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
  ): Promise<TopicProgressDto> {
    if (!syllabusNodeId || !syllabusNodeId.trim()) {
      throw new Error("syllabusNodeId is required.");
    }

    const updated = await this.repository.upsertProgress(
      profileId,
      syllabusNodeId,
      input.status,
      input.masteryScore,
    );

    return this.toDto(updated);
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
