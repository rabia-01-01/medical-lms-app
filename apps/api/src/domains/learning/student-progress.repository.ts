import crypto from "crypto";
import {
  Database,
  ProgressStatus,
  createSupabaseAdminClient,
  SupabaseClient,
} from "@MedPrep/database";
import { env } from "../../config/env";

export interface StudentTopicProgressRecord {
  id: string;
  profile_id: string;
  syllabus_node_id: string;
  status: ProgressStatus;
  mastery_score: number | null;
  completed_at: string | null;
  updated_at: string;
  student_name?: string;
  student_email?: string;
  exam_track?: "NEET_UG" | "IMAT";
  subject_name?: string;
  chapter_id?: string;
  chapter_title?: string;
  topic_title?: string;
}

export interface ProgressMetadataInput {
  studentName?: string;
  studentEmail?: string;
  examTrack?: "NEET_UG" | "IMAT";
  subjectName?: string;
  chapterId?: string;
  chapterTitle?: string;
  topicTitle?: string;
}

export interface StudentProgressRepository {
  listByProfile(profileId: string): Promise<StudentTopicProgressRecord[]>;
  listAllRecords(): Promise<StudentTopicProgressRecord[]>;
  upsertProgress(
    profileId: string,
    syllabusNodeId: string,
    status: ProgressStatus,
    masteryScore?: number | null,
    meta?: ProgressMetadataInput,
  ): Promise<StudentTopicProgressRecord>;
}

export class InMemoryStudentProgressRepository implements StudentProgressRepository {
  // key: `${profileId}:${syllabusNodeId}`
  private store = new Map<string, StudentTopicProgressRecord>();

  constructor() {}

  async listByProfile(profileId: string): Promise<StudentTopicProgressRecord[]> {
    const results: StudentTopicProgressRecord[] = [];
    for (const record of this.store.values()) {
      if (record.profile_id === profileId) {
        results.push(record);
      }
    }
    return results;
  }

  async listAllRecords(): Promise<StudentTopicProgressRecord[]> {
    return Array.from(this.store.values());
  }

  async upsertProgress(
    profileId: string,
    syllabusNodeId: string,
    status: ProgressStatus,
    masteryScore?: number | null,
    meta?: ProgressMetadataInput,
  ): Promise<StudentTopicProgressRecord> {
    const key = `${profileId}:${syllabusNodeId}`;
    const existing = this.store.get(key);
    const now = new Date().toISOString();

    const record: StudentTopicProgressRecord = {
      id: existing?.id || crypto.randomUUID(),
      profile_id: profileId,
      syllabus_node_id: syllabusNodeId,
      status,
      mastery_score: masteryScore !== undefined ? masteryScore : (existing?.mastery_score ?? null),
      completed_at: status === "COMPLETED" ? (existing?.completed_at ?? now) : null,
      updated_at: now,
      student_name: meta?.studentName ?? existing?.student_name,
      student_email: meta?.studentEmail ?? existing?.student_email,
      exam_track: meta?.examTrack ?? existing?.exam_track,
      subject_name: meta?.subjectName ?? existing?.subject_name,
      chapter_id: meta?.chapterId ?? existing?.chapter_id,
      chapter_title: meta?.chapterTitle ?? existing?.chapter_title,
      topic_title: meta?.topicTitle ?? existing?.topic_title,
    };

    this.store.set(key, record);
    return record;
  }
}

export class SupabaseStudentProgressRepository implements StudentProgressRepository {
  private client: SupabaseClient<Database>;

  constructor() {
    this.client = createSupabaseAdminClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  }

  async listByProfile(profileId: string): Promise<StudentTopicProgressRecord[]> {
    const { data, error } = await (this.client.from("student_topic_progress") as any)
      .select("*")
      .eq("profile_id", profileId);

    if (error) throw new Error(error.message);
    return (data || []) as StudentTopicProgressRecord[];
  }

  async listAllRecords(): Promise<StudentTopicProgressRecord[]> {
    const { data, error } = await (this.client.from("student_topic_progress") as any)
      .select("*")
      .order("updated_at", { ascending: false });

    if (error) throw new Error(error.message);
    return (data || []) as StudentTopicProgressRecord[];
  }

  async upsertProgress(
    profileId: string,
    syllabusNodeId: string,
    status: ProgressStatus,
    masteryScore?: number | null,
    _meta?: ProgressMetadataInput,
  ): Promise<StudentTopicProgressRecord> {
    const now = new Date().toISOString();
    const payload = {
      profile_id: profileId,
      syllabus_node_id: syllabusNodeId,
      status,
      mastery_score: masteryScore ?? null,
      completed_at: status === "COMPLETED" ? now : null,
      updated_at: now,
    };

    const { data, error } = await (this.client.from("student_topic_progress") as any)
      .upsert(payload, { onConflict: "profile_id,syllabus_node_id" })
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return data as StudentTopicProgressRecord;
  }
}

let sharedInMemoryProgressRepo: InMemoryStudentProgressRepository | null = null;

export function getStudentProgressRepository(): StudentProgressRepository {
  const isConfigured =
    Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY) &&
    process.env.SUPABASE_SERVICE_ROLE_KEY !== "dummy-service-role-key" &&
    process.env.NODE_ENV !== "test";

  if (isConfigured) {
    return new SupabaseStudentProgressRepository();
  }

  if (!sharedInMemoryProgressRepo) {
    sharedInMemoryProgressRepo = new InMemoryStudentProgressRepository();
  }
  return sharedInMemoryProgressRepo;
}
