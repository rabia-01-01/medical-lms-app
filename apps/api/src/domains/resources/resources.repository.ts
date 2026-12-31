import crypto from "crypto";
import {
  ContentScope,
  Database,
  ExamTrackCode,
  PublicationStatus,
  ResourceType,
  createSupabaseAdminClient,
  SupabaseClient,
} from "@MedPrep/database";
import { env, formatSupabaseErrorMessage, isSupabaseConfigured } from "../../config/env";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ResourceFileRecord {
  id: string;
  resource_id: string;
  bucket_id: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  content_base64?: string | null;
}

export interface ResourceRecord {
  id: string;
  content_scope: ContentScope;
  institution_id: string | null;
  exam_version_id: string | null;
  exam_track_code: ExamTrackCode;
  syllabus_node_id: string | null;
  syllabus_node_title: string | null;
  title: string;
  description: string | null;
  resource_type: ResourceType;
  reading_content: string | null;
  language_code: string;
  status: PublicationStatus;
  created_by: string;
  reviewed_by: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  file: ResourceFileRecord | null;
  eligible_batch_ids: string[];
}

export interface ResourcesRepository {
  listResources(): Promise<ResourceRecord[]>;
  getResourceById(resourceId: string): Promise<ResourceRecord | null>;
  createResource(
    input: Omit<ResourceRecord, "id" | "created_at" | "updated_at">,
  ): Promise<ResourceRecord>;
  publishResource(
    resourceId: string,
    reviewerId: string,
    batchIds?: string[],
  ): Promise<ResourceRecord>;
  deleteResource(resourceId: string): Promise<boolean>;
  getStudentActiveBatchIds(profileId: string): Promise<string[]>;
  enrollStudentInBatch(profileId: string, batchId: string): Promise<void>;
}

export class InMemoryResourcesRepository implements ResourcesRepository {
  private resources = new Map<string, ResourceRecord>();
  private studentBatches = new Map<string, Set<string>>();

  constructor() {
    this.seedDefaults();
  }

  private seedDefaults(): void {
    const now = new Date().toISOString();

    // Seed student batch memberships for integration/security tests
    this.studentBatches.set("usr-batch-a-student", new Set(["batch-neet-alpha"]));
    this.studentBatches.set("usr-batch-b-student", new Set(["batch-neet-beta"]));

    const seedItems: ResourceRecord[] = [
      {
        id: "res-neet-bio-notes-01",
        content_scope: "PLATFORM",
        institution_id: null,
        exam_version_id: "ver-neet-2026",
        exam_track_code: "NEET_UG",
        syllabus_node_id: "neet-biology-u3",
        syllabus_node_title: "Cell Structure and Function",
        title: "NCERT Cell Cycle & Mitosis Master Notes",
        description:
          "Comprehensive visual revision guide covering G1/S/G2 phases, mitotic spindle checkpoints, and meiotic crossing over.",
        resource_type: "PDF",
        reading_content:
          "Key Regulatory Checkpoints: G1 restriction point, G2/M DNA damage checkpoint, and Metaphase-Anaphase transition (APC/C). NCERT highlights: Synaptonemal complex forms in Zygotene; crossing over catalyzed by recombinase occurs in Pachytene.",
        language_code: "en",
        status: "PUBLISHED",
        created_by: "fac-platform-01",
        reviewed_by: "rev-platform-01",
        published_at: now,
        created_at: now,
        updated_at: now,
        eligible_batch_ids: [],
        file: {
          id: "rf-neet-01",
          resource_id: "res-neet-bio-notes-01",
          bucket_id: "resources",
          storage_path: "neet-ug/biology/cell-cycle-master-notes.pdf",
          file_name: "cell-cycle-master-notes.pdf",
          mime_type: "application/pdf",
          file_size_bytes: 2457600,
        },
      },
      {
        id: "res-neet-chem-dpp-01",
        content_scope: "PLATFORM",
        institution_id: null,
        exam_version_id: "ver-neet-2026",
        exam_track_code: "NEET_UG",
        syllabus_node_id: "neet-chemistry-u4",
        syllabus_node_title: "Chemical Bonding and Molecular Structure",
        title: "DPP-04: VSEPR Theory & Hybridization (30 MCQs)",
        description:
          "Daily Practice Problem sheet with 4-option NEET-pattern MCQs on sp3d2 geometries, bond angles, and dipole moments.",
        resource_type: "DPP",
        reading_content:
          "Practice Set Focus: Lone pair-lone pair repulsion > lone pair-bond pair > bond pair-bond pair. Includes SF4 (see-saw), ClF3 (T-shaped), and XeF4 (square planar).",
        language_code: "en",
        status: "PUBLISHED",
        created_by: "fac-platform-01",
        reviewed_by: "rev-platform-01",
        published_at: now,
        created_at: now,
        updated_at: now,
        eligible_batch_ids: [],
        file: {
          id: "rf-neet-02",
          resource_id: "res-neet-chem-dpp-01",
          bucket_id: "resources",
          storage_path: "neet-ug/chemistry/dpp-04-vsepr.pdf",
          file_name: "dpp-04-vsepr.pdf",
          mime_type: "application/pdf",
          file_size_bytes: 1120400,
        },
      },
      {
        id: "res-neet-phys-video-01",
        content_scope: "PLATFORM",
        institution_id: null,
        exam_version_id: "ver-neet-2026",
        exam_track_code: "NEET_UG",
        syllabus_node_id: "neet-physics-u11",
        syllabus_node_title: "Electrostatics",
        title: "Gauss's Law & Spherical Shell Field Derivations",
        description:
          "18-minute conceptual lecture breaking down electric flux, symmetry surfaces, and NCERT graph applications.",
        resource_type: "VIDEO",
        reading_content: null,
        language_code: "en",
        status: "PUBLISHED",
        created_by: "fac-platform-01",
        reviewed_by: "rev-platform-01",
        published_at: now,
        created_at: now,
        updated_at: now,
        eligible_batch_ids: [],
        file: {
          id: "rf-neet-03",
          resource_id: "res-neet-phys-video-01",
          bucket_id: "resources",
          storage_path: "neet-ug/physics/gauss-law-lecture.mp4",
          file_name: "gauss-law-lecture.mp4",
          mime_type: "video/mp4",
          file_size_bytes: 48200000,
        },
      },
      {
        id: "res-neet-batch-b-only",
        content_scope: "INSTITUTION",
        institution_id: "inst-apex-medical",
        exam_version_id: "ver-neet-2026",
        exam_track_code: "NEET_UG",
        syllabus_node_id: "neet-biology-u6",
        syllabus_node_title: "Genetics and Evolution",
        title: "Apex Batch-B Exclusive: Lac Operon & Molecular Genetics Workbook",
        description: "Cohort-restricted institutional material for Batch B only.",
        resource_type: "NOTE",
        reading_content:
          "Exclusive Batch B Workbook notes on transcriptional regulation, polycistronic mRNA, and negative inducible operons.",
        language_code: "en",
        status: "PUBLISHED",
        created_by: "fac-apex-01",
        reviewed_by: "fac-apex-01",
        published_at: now,
        created_at: now,
        updated_at: now,
        eligible_batch_ids: ["batch-neet-beta"],
        file: {
          id: "rf-neet-04",
          resource_id: "res-neet-batch-b-only",
          bucket_id: "resources",
          storage_path: "inst-apex/batch-b/lac-operon-workbook.pdf",
          file_name: "lac-operon-workbook.pdf",
          mime_type: "application/pdf",
          file_size_bytes: 1850000,
        },
      },
      {
        id: "res-imat-bio-notes-01",
        content_scope: "PLATFORM",
        institution_id: null,
        exam_version_id: "ver-imat-2026",
        exam_track_code: "IMAT",
        syllabus_node_id: "imat-biology-bioenergetics",
        syllabus_node_title: "Bioenergetics",
        title: "MUR Decree 1005: Bioenergetics, ATP & Oxidative Phosphorylation",
        description:
          "High-yield summary tailored for IMAT 5-option MCQs: Glycolysis substrate-level phosphorylation, Krebs cycle stoichiometry, and chemiosmotic proton gradient.",
        resource_type: "PDF",
        reading_content:
          "IMAT Exam Focus: Net ATP yield per glucose molecule (30-32 ATP in eukaryotes), NAD+/FAD electron carriers, and Complex I-IV proton pumping in the inner mitochondrial membrane.",
        language_code: "en",
        status: "PUBLISHED",
        created_by: "fac-platform-02",
        reviewed_by: "rev-platform-01",
        published_at: now,
        created_at: now,
        updated_at: now,
        eligible_batch_ids: [],
        file: {
          id: "rf-imat-01",
          resource_id: "res-imat-bio-notes-01",
          bucket_id: "resources",
          storage_path: "imat/biology/bioenergetics-mur-guide.pdf",
          file_name: "bioenergetics-mur-guide.pdf",
          mime_type: "application/pdf",
          file_size_bytes: 1945000,
        },
      },
      {
        id: "res-imat-logic-pyq-01",
        content_scope: "PLATFORM",
        institution_id: null,
        exam_version_id: "ver-imat-2026",
        exam_track_code: "IMAT",
        syllabus_node_id: "imat-logical_reasoning-logical_argument_completion",
        syllabus_node_title: "Logical completion of arguments",
        title: "IMAT Logical Reasoning & Critical Thinking Past Paper Compendium",
        description:
          "Annotated walkthroughs of official CINECA/MUR 5-option logical deduction and assumption-finding questions.",
        resource_type: "PYQ",
        reading_content:
          "Analytical Technique: Identify the main conclusion first using 'therefore/consequently' indicators, then isolate unstated bridging assumptions between premises.",
        language_code: "en",
        status: "PUBLISHED",
        created_by: "fac-platform-02",
        reviewed_by: "rev-platform-01",
        published_at: now,
        created_at: now,
        updated_at: now,
        eligible_batch_ids: [],
        file: {
          id: "rf-imat-02",
          resource_id: "res-imat-logic-pyq-01",
          bucket_id: "resources",
          storage_path: "imat/logic/mur-logical-reasoning-pyqs.pdf",
          file_name: "mur-logical-reasoning-pyqs.pdf",
          mime_type: "application/pdf",
          file_size_bytes: 2890000,
        },
      },
      {
        id: "res-imat-chem-video-01",
        content_scope: "PLATFORM",
        institution_id: null,
        exam_version_id: "ver-imat-2026",
        exam_track_code: "IMAT",
        syllabus_node_id: "imat-chemistry-acids_bases",
        syllabus_node_title: "Acids and bases",
        title: "Brønsted-Lowry Equilibria & Buffer Solutions Walkthrough",
        description:
          "Step-by-step calculations without a calculator for IMAT stoichiometry and pH questions.",
        resource_type: "VIDEO",
        reading_content: null,
        language_code: "en",
        status: "PUBLISHED",
        created_by: "fac-platform-02",
        reviewed_by: "rev-platform-01",
        published_at: now,
        created_at: now,
        updated_at: now,
        eligible_batch_ids: [],
        file: {
          id: "rf-imat-03",
          resource_id: "res-imat-chem-video-01",
          bucket_id: "resources",
          storage_path: "imat/chemistry/acids-bases-buffers.mp4",
          file_name: "acids-bases-buffers.mp4",
          mime_type: "video/mp4",
          file_size_bytes: 36500000,
        },
      },
    ];

    for (const item of seedItems) {
      this.resources.set(item.id, item);
    }
  }

  async listResources(): Promise<ResourceRecord[]> {
    return Array.from(this.resources.values())
      .reverse()
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  async getResourceById(resourceId: string): Promise<ResourceRecord | null> {
    return this.resources.get(resourceId) || null;
  }

  async createResource(
    input: Omit<ResourceRecord, "id" | "created_at" | "updated_at">,
  ): Promise<ResourceRecord> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const record: ResourceRecord = {
      ...input,
      id,
      file: input.file ? { ...input.file, resource_id: id } : null,
      created_at: now,
      updated_at: now,
    };
    this.resources.set(id, record);
    return record;
  }

  async publishResource(
    resourceId: string,
    reviewerId: string,
    batchIds?: string[],
  ): Promise<ResourceRecord> {
    const existing = this.resources.get(resourceId);
    if (!existing) {
      throw new Error(`Resource not found: ${resourceId}`);
    }

    const now = new Date().toISOString();
    const updated: ResourceRecord = {
      ...existing,
      status: "PUBLISHED",
      reviewed_by: reviewerId,
      published_at: now,
      updated_at: now,
      eligible_batch_ids: batchIds ?? existing.eligible_batch_ids,
    };
    this.resources.set(resourceId, updated);
    return updated;
  }

  async deleteResource(resourceId: string): Promise<boolean> {
    return this.resources.delete(resourceId);
  }

  async getStudentActiveBatchIds(profileId: string): Promise<string[]> {
    return Array.from(this.studentBatches.get(profileId) || []);
  }

  async enrollStudentInBatch(profileId: string, batchId: string): Promise<void> {
    const existing = this.studentBatches.get(profileId) || new Set<string>();
    existing.add(batchId);
    this.studentBatches.set(profileId, existing);
  }
}

export class SupabaseResourcesRepository implements ResourcesRepository {
  private client: SupabaseClient<Database>;

  constructor() {
    this.client = createSupabaseAdminClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  }

  async listResources(): Promise<ResourceRecord[]> {
    const { data, error } = await (this.client.from("resources") as any)
      .select(
        "*, resource_files(*), resource_eligibility(batch_id), exam_versions(exam_tracks(code))",
      )
      .order("created_at", { ascending: false });

    if (error) throw new Error(formatSupabaseErrorMessage(error.message));
    return ((data || []) as Array<Record<string, unknown>>).map((row) => this.mapRow(row));
  }

  async getResourceById(resourceId: string): Promise<ResourceRecord | null> {
    const { data, error } = await (this.client.from("resources") as any)
      .select(
        "*, resource_files(*), resource_eligibility(batch_id), exam_versions(exam_tracks(code))",
      )
      .eq("id", resourceId)
      .maybeSingle();

    if (error) {
      // Surface configuration/auth errors instead of swallowing them as 404
      if (/invalid api key/i.test(error.message) || /jwt/i.test(error.message)) {
        throw new Error(formatSupabaseErrorMessage(error.message));
      }
      return null;
    }
    if (!data) return null;
    return this.mapRow(data as Record<string, unknown>);
  }

  private async resolveExamVersionUuid(examVersionId: string | null): Promise<string | null> {
    if (!examVersionId) return null;
    if (UUID_REGEX.test(examVersionId)) return examVersionId;
    // Gracefully map track slugs (e.g. "ver-neet-2026" / "ver-imat-2026") to NULL
    // when no UUID row matches, preventing PostgreSQL invalid UUID syntax errors.
    return null;
  }

  async createResource(
    input: Omit<ResourceRecord, "id" | "created_at" | "updated_at">,
  ): Promise<ResourceRecord> {
    const resolvedExamVersionId = await this.resolveExamVersionUuid(input.exam_version_id);

    const { data, error } = await (this.client.from("resources") as any)
      .insert({
        content_scope: input.content_scope,
        institution_id: input.institution_id,
        exam_version_id: resolvedExamVersionId,
        syllabus_node_id:
          input.syllabus_node_id && UUID_REGEX.test(input.syllabus_node_id)
            ? input.syllabus_node_id
            : null,
        title: input.title,
        description: input.description,
        resource_type: input.resource_type,
        reading_content: input.reading_content,
        language_code: input.language_code,
        status: input.status,
        created_by: input.created_by,
        reviewed_by: input.reviewed_by,
        published_at: input.published_at,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(formatSupabaseErrorMessage(error?.message || "Failed to create resource"));
    }
    const created = data as Record<string, unknown>;
    const resourceId = created.id as string;

    if (input.file) {
      const { error: fileError } = await (this.client.from("resource_files") as any).insert({
        resource_id: resourceId,
        bucket_id: input.file.bucket_id,
        storage_path: input.file.storage_path,
        file_name: input.file.file_name,
        mime_type: input.file.mime_type,
        file_size_bytes: input.file.file_size_bytes,
      });
      if (fileError) {
        // Roll back parent resource row so no orphaned DB record remains
        await (this.client.from("resources") as any).delete().eq("id", resourceId);
        throw new Error(formatSupabaseErrorMessage(fileError.message));
      }
    }

    if (input.eligible_batch_ids.length > 0) {
      const { error: eligError } = await (this.client.from("resource_eligibility") as any).insert(
        input.eligible_batch_ids.map((batchId) => ({
          resource_id: resourceId,
          batch_id: batchId,
        })),
      );
      if (eligError) {
        await (this.client.from("resources") as any).delete().eq("id", resourceId);
        throw new Error(formatSupabaseErrorMessage(eligError.message));
      }
    }

    return (await this.getResourceById(resourceId))!;
  }

  async publishResource(
    resourceId: string,
    reviewerId: string,
    batchIds?: string[],
  ): Promise<ResourceRecord> {
    const now = new Date().toISOString();
    const { error } = await (this.client.from("resources") as any)
      .update({
        status: "PUBLISHED",
        reviewed_by: reviewerId,
        published_at: now,
        updated_at: now,
      })
      .eq("id", resourceId);

    if (error) throw new Error(error.message);

    if (batchIds) {
      await (this.client.from("resource_eligibility") as any)
        .delete()
        .eq("resource_id", resourceId);
      if (batchIds.length > 0) {
        await (this.client.from("resource_eligibility") as any).insert(
          batchIds.map((batchId) => ({
            resource_id: resourceId,
            batch_id: batchId,
          })),
        );
      }
    }

    return (await this.getResourceById(resourceId))!;
  }

  async deleteResource(resourceId: string): Promise<boolean> {
    const { error } = await (this.client.from("resources") as any).delete().eq("id", resourceId);
    if (error) throw new Error(error.message);
    return true;
  }

  async getStudentActiveBatchIds(profileId: string): Promise<string[]> {
    const { data, error } = await (this.client.from("student_enrollments") as any)
      .select("batch_id")
      .eq("profile_id", profileId)
      .eq("status", "ACTIVE");

    if (error) throw new Error(error.message);
    return ((data || []) as Array<{ batch_id: string }>).map((r) => r.batch_id);
  }

  async enrollStudentInBatch(profileId: string, batchId: string): Promise<void> {
    const { error } = await (this.client.from("student_enrollments") as any).insert({
      profile_id: profileId,
      batch_id: batchId,
      status: "ACTIVE",
    });
    if (error) throw new Error(error.message);
  }

  private mapRow(row: Record<string, unknown>): ResourceRecord {
    const files = (row.resource_files as ResourceFileRecord[] | undefined) || [];
    const eligibility = (row.resource_eligibility as Array<{ batch_id: string }> | undefined) || [];
    const versionId = (row.exam_version_id as string | null) || "";
    const joinedTrackCode = (
      row.exam_versions as { exam_tracks?: { code?: ExamTrackCode } | null } | null | undefined
    )?.exam_tracks?.code;
    const storagePath = files[0]?.storage_path || "";
    const examTrackCode: ExamTrackCode =
      joinedTrackCode ||
      (versionId.toLowerCase().includes("imat") || storagePath.toLowerCase().startsWith("imat/")
        ? "IMAT"
        : "NEET_UG");

    return {
      id: row.id as string,
      content_scope: row.content_scope as ContentScope,
      institution_id: (row.institution_id as string | null) ?? null,
      exam_version_id: (row.exam_version_id as string | null) ?? null,
      exam_track_code: examTrackCode,
      syllabus_node_id: (row.syllabus_node_id as string | null) ?? null,
      syllabus_node_title: null,
      title: row.title as string,
      description: (row.description as string | null) ?? null,
      resource_type: row.resource_type as ResourceType,
      reading_content: (row.reading_content as string | null) ?? null,
      language_code: (row.language_code as string) || "en",
      status: row.status as PublicationStatus,
      created_by: row.created_by as string,
      reviewed_by: (row.reviewed_by as string | null) ?? null,
      published_at: (row.published_at as string | null) ?? null,
      created_at: row.created_at as string,
      updated_at: row.updated_at as string,
      file: files[0] || null,
      eligible_batch_ids: eligibility.map((e) => e.batch_id),
    };
  }
}

let sharedInMemoryResourcesRepo: InMemoryResourcesRepository | null = null;

export function getResourcesRepository(): ResourcesRepository {
  if (isSupabaseConfigured()) {
    return new SupabaseResourcesRepository();
  }

  if (!sharedInMemoryResourcesRepo) {
    sharedInMemoryResourcesRepo = new InMemoryResourcesRepository();
  }
  return sharedInMemoryResourcesRepo;
}
