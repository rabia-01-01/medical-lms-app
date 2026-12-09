import fs from "fs";
import path from "path";
import {
  ExamTrackCode,
  SyllabusNodeType,
  createSupabaseAdminClient,
  SupabaseClient,
  Database,
} from "@MedPrep/database";
import { env } from "../../config/env";

export interface ExamTrackRecord {
  id: string;
  code: ExamTrackCode;
  display_name: string;
  authority_name: string;
  official_website: string | null;
  status: string;
}

export interface ExamVersionRecord {
  id: string;
  exam_track_id: string;
  exam_track_code: ExamTrackCode;
  exam_year: number;
  academic_cycle: string;
  version_number: string;
  status: string;
  official_source_url: string;
}

export interface SyllabusVersionRecord {
  id: string;
  exam_version_id: string;
  version_number: number;
  status: string;
  source_url: string | null;
}

export interface SyllabusNodeRecord {
  id: string;
  syllabus_version_id: string;
  parent_node_id: string | null;
  exam_track_code: ExamTrackCode;
  node_type: SyllabusNodeType;
  code: string;
  name: string;
  description: string | null;
  display_order: number;
  source_reference: string | null;
  is_active: boolean;
}

export interface SyllabusClosureRecord {
  ancestor_id: string;
  descendant_id: string;
  depth: number;
}

export interface AcademicsRepository {
  listExamTracks(): Promise<ExamTrackRecord[]>;
  listExamVersionsByTrackCode(examCode: ExamTrackCode): Promise<ExamVersionRecord[]>;
  getExamVersionById(versionId: string): Promise<ExamVersionRecord | null>;
  getSyllabusVersionByExamVersion(examVersionId: string): Promise<SyllabusVersionRecord | null>;
  listSyllabusNodesByVersion(syllabusVersionId: string): Promise<SyllabusNodeRecord[]>;
  getSyllabusNodeById(nodeId: string): Promise<SyllabusNodeRecord | null>;
  getSubtreeNodes(nodeId: string): Promise<Array<{ node: SyllabusNodeRecord; depth: number }>>;
  getAncestorPath(nodeId: string): Promise<Array<{ node: SyllabusNodeRecord; depth: number }>>;
}

function resolveSyllabusJsonPath(fileName: string): string | null {
  const candidates = [
    path.resolve(process.cwd(), "database/syllabus", fileName),
    path.resolve(process.cwd(), "../../database/syllabus", fileName),
    path.resolve(__dirname, "../../../../../database/syllabus", fileName),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

export class InMemoryAcademicsRepository implements AcademicsRepository {
  private examTracks = new Map<string, ExamTrackRecord>();
  private examVersions = new Map<string, ExamVersionRecord>();
  private syllabusVersions = new Map<string, SyllabusVersionRecord>();
  private syllabusNodes = new Map<string, SyllabusNodeRecord>();
  private closures: SyllabusClosureRecord[] = [];

  constructor() {
    this.seedDefaults();
  }

  /**
   * Simulates DB trigger trg_syllabus_nodes_closure (`fn_trg_syllabus_node_insert`)
   * ensuring 100% closure table integrity for every inserted node.
   */
  public insertNodeWithClosure(node: SyllabusNodeRecord): SyllabusNodeRecord {
    this.syllabusNodes.set(node.id, node);

    // Self-referential path at depth 0
    this.closures.push({
      ancestor_id: node.id,
      descendant_id: node.id,
      depth: 0,
    });

    // Copy all ancestor paths from parent and increment depth
    if (node.parent_node_id) {
      const parentAncestors = this.closures.filter((c) => c.descendant_id === node.parent_node_id);
      for (const anc of parentAncestors) {
        this.closures.push({
          ancestor_id: anc.ancestor_id,
          descendant_id: node.id,
          depth: anc.depth + 1,
        });
      }
    }

    return node;
  }

  public getClosuresForNode(nodeId: string): SyllabusClosureRecord[] {
    return this.closures.filter((c) => c.ancestor_id === nodeId || c.descendant_id === nodeId);
  }

  private seedDefaults(): void {
    const neetTrack: ExamTrackRecord = {
      id: "trk-neet-ug-001",
      code: "NEET_UG",
      display_name: "NEET-UG",
      authority_name: "National Testing Agency (NTA)",
      official_website: "https://neet.nta.nic.in",
      status: "ACTIVE",
    };

    const imatTrack: ExamTrackRecord = {
      id: "trk-imat-002",
      code: "IMAT",
      display_name: "IMAT",
      authority_name: "MUR (Ministero dell'Università e della Ricerca)",
      official_website: "https://www.universitaly.it",
      status: "ACTIVE",
    };

    this.examTracks.set(neetTrack.id, neetTrack);
    this.examTracks.set(imatTrack.id, imatTrack);

    const neet2026: ExamVersionRecord = {
      id: "ver-neet-2026",
      exam_track_id: neetTrack.id,
      exam_track_code: "NEET_UG",
      exam_year: 2026,
      academic_cycle: "2026",
      version_number: "1.0",
      status: "PUBLISHED",
      official_source_url: "https://neet.nta.nic.in/bulletin-2026.pdf",
    };

    const imat2026: ExamVersionRecord = {
      id: "ver-imat-2026",
      exam_track_id: imatTrack.id,
      exam_track_code: "IMAT",
      exam_year: 2026,
      academic_cycle: "2026/2027",
      version_number: "1.0",
      status: "PUBLISHED",
      official_source_url: "https://www.mur.gov.it/decreto-1005-2026.pdf",
    };

    this.examVersions.set(neet2026.id, neet2026);
    this.examVersions.set(imat2026.id, imat2026);

    const neetSylVer: SyllabusVersionRecord = {
      id: "syl-neet-2026",
      exam_version_id: neet2026.id,
      version_number: 1,
      status: "PUBLISHED",
      source_url: neet2026.official_source_url,
    };

    const imatSylVer: SyllabusVersionRecord = {
      id: "syl-imat-2026",
      exam_version_id: imat2026.id,
      version_number: 1,
      status: "PUBLISHED",
      source_url: imat2026.official_source_url,
    };

    this.syllabusVersions.set(neetSylVer.id, neetSylVer);
    this.syllabusVersions.set(imatSylVer.id, imatSylVer);

    this.seedNeetTaxonomy(neetSylVer.id);
    this.seedImatTaxonomy(imatSylVer.id);
  }

  private seedNeetTaxonomy(syllabusVersionId: string): void {
    const filePath = resolveSyllabusJsonPath("neet_syllabus.json");
    if (!filePath) {
      // Minimal deterministic fallback if JSON not found in isolated cwd
      const bioId = "neet-biology";
      this.insertNodeWithClosure({
        id: bioId,
        syllabus_version_id: syllabusVersionId,
        parent_node_id: null,
        exam_track_code: "NEET_UG",
        node_type: "SUBJECT",
        code: "NEET_BIOLOGY",
        name: "Biology",
        description: "NCERT & NMC Biology",
        display_order: 1,
        source_reference: "Pages 16-18",
        is_active: true,
      });
      return;
    }

    const raw = JSON.parse(fs.readFileSync(filePath, "utf8")) as {
      subjects: Array<{
        id: string;
        name: string;
        source_pages: string;
        units?: Array<{ unit_number: number; title: string; topics: string[] }>;
        sections?: Array<{
          section_id: string;
          section_name: string;
          units: Array<{ unit_number: number; title: string; topics: string[] }>;
        }>;
      }>;
    };

    raw.subjects.forEach((subj, subjIdx) => {
      const subjId = `neet-${subj.id}`;
      this.insertNodeWithClosure({
        id: subjId,
        syllabus_version_id: syllabusVersionId,
        parent_node_id: null,
        exam_track_code: "NEET_UG",
        node_type: "SUBJECT",
        code: `NEET_${subj.id.toUpperCase()}`,
        name: subj.name,
        description: null,
        display_order: subjIdx + 1,
        source_reference: `Pages ${subj.source_pages}`,
        is_active: true,
      });

      if (subj.sections) {
        subj.sections.forEach((sec, secIdx) => {
          const secId = `neet-${subj.id}-sec-${sec.section_id.toLowerCase()}`;
          this.insertNodeWithClosure({
            id: secId,
            syllabus_version_id: syllabusVersionId,
            parent_node_id: subjId,
            exam_track_code: "NEET_UG",
            node_type: "SECTION",
            code: `NEET_${subj.id.toUpperCase()}_${sec.section_id.toUpperCase()}`,
            name: sec.section_name,
            description: null,
            display_order: secIdx + 1,
            source_reference: null,
            is_active: true,
          });

          sec.units.forEach((unit) => {
            const unitId = `neet-${subj.id}-u${unit.unit_number}`;
            this.insertNodeWithClosure({
              id: unitId,
              syllabus_version_id: syllabusVersionId,
              parent_node_id: secId,
              exam_track_code: "NEET_UG",
              node_type: "CHAPTER",
              code: `NEET_${subj.id.toUpperCase()}_U${unit.unit_number}`,
              name: unit.title,
              description: null,
              display_order: unit.unit_number,
              source_reference: null,
              is_active: true,
            });

            unit.topics.forEach((topic, tIdx) => {
              this.insertNodeWithClosure({
                id: `${unitId}-t${tIdx + 1}`,
                syllabus_version_id: syllabusVersionId,
                parent_node_id: unitId,
                exam_track_code: "NEET_UG",
                node_type: "TOPIC",
                code: `NEET_${subj.id.toUpperCase()}_U${unit.unit_number}_T${tIdx + 1}`,
                name: topic,
                description: null,
                display_order: tIdx + 1,
                source_reference: null,
                is_active: true,
              });
            });
          });
        });
      } else if (subj.units) {
        subj.units.forEach((unit) => {
          const unitId = `neet-${subj.id}-u${unit.unit_number}`;
          this.insertNodeWithClosure({
            id: unitId,
            syllabus_version_id: syllabusVersionId,
            parent_node_id: subjId,
            exam_track_code: "NEET_UG",
            node_type: "CHAPTER",
            code: `NEET_${subj.id.toUpperCase()}_U${unit.unit_number}`,
            name: unit.title,
            description: null,
            display_order: unit.unit_number,
            source_reference: null,
            is_active: true,
          });

          unit.topics.forEach((topic, tIdx) => {
            this.insertNodeWithClosure({
              id: `${unitId}-t${tIdx + 1}`,
              syllabus_version_id: syllabusVersionId,
              parent_node_id: unitId,
              exam_track_code: "NEET_UG",
              node_type: "TOPIC",
              code: `NEET_${subj.id.toUpperCase()}_U${unit.unit_number}_T${tIdx + 1}`,
              name: topic,
              description: null,
              display_order: tIdx + 1,
              source_reference: null,
              is_active: true,
            });
          });
        });
      }
    });
  }

  private seedImatTaxonomy(syllabusVersionId: string): void {
    const filePath = resolveSyllabusJsonPath("imat_syllabus.json");
    if (!filePath) {
      this.insertNodeWithClosure({
        id: "imat-biology",
        syllabus_version_id: syllabusVersionId,
        parent_node_id: null,
        exam_track_code: "IMAT",
        node_type: "SUBJECT",
        code: "IMAT_BIO",
        name: "Biology",
        description: "MUR Decree 1005 Biology",
        display_order: 1,
        source_reference: "Pages 2-3",
        is_active: true,
      });
      return;
    }

    const raw = JSON.parse(fs.readFileSync(filePath, "utf8")) as {
      subjects: Array<{
        id: string;
        number: number;
        name: string;
        source_pages: number[];
        sections: Array<{
          id: string;
          name: string;
          topics: Array<{ id: string; name: string; details?: string[] }>;
        }>;
      }>;
    };

    raw.subjects.forEach((subj) => {
      const subjId = `imat-${subj.id}`;
      this.insertNodeWithClosure({
        id: subjId,
        syllabus_version_id: syllabusVersionId,
        parent_node_id: null,
        exam_track_code: "IMAT",
        node_type: "SUBJECT",
        code: `IMAT_${subj.id.toUpperCase()}`,
        name: subj.name,
        description: null,
        display_order: subj.number,
        source_reference: `Pages ${subj.source_pages.join(",")}`,
        is_active: true,
      });

      subj.sections.forEach((sec, secIdx) => {
        const secId = `imat-${subj.id}-${sec.id}`;
        this.insertNodeWithClosure({
          id: secId,
          syllabus_version_id: syllabusVersionId,
          parent_node_id: subjId,
          exam_track_code: "IMAT",
          node_type: "CHAPTER",
          code: `IMAT_${sec.id.toUpperCase()}`,
          name: sec.name,
          description: null,
          display_order: secIdx + 1,
          source_reference: null,
          is_active: true,
        });

        sec.topics.forEach((topic, tIdx) => {
          const topicId = `imat-t-${topic.id}`;
          this.insertNodeWithClosure({
            id: topicId,
            syllabus_version_id: syllabusVersionId,
            parent_node_id: secId,
            exam_track_code: "IMAT",
            node_type: "TOPIC",
            code: `IMAT_${topic.id.toUpperCase()}`,
            name: topic.name,
            description: topic.details?.join(" • ") || null,
            display_order: tIdx + 1,
            source_reference: null,
            is_active: true,
          });

          // Populate SKILL nodes (Level 4/5) for IMAT topic details
          topic.details?.forEach((detail, dIdx) => {
            this.insertNodeWithClosure({
              id: `${topicId}-s${dIdx + 1}`,
              syllabus_version_id: syllabusVersionId,
              parent_node_id: topicId,
              exam_track_code: "IMAT",
              node_type: "SKILL",
              code: `IMAT_${topic.id.toUpperCase()}_S${dIdx + 1}`,
              name: detail,
              description: null,
              display_order: dIdx + 1,
              source_reference: null,
              is_active: true,
            });
          });
        });
      });
    });
  }

  async listExamTracks(): Promise<ExamTrackRecord[]> {
    return Array.from(this.examTracks.values());
  }

  async listExamVersionsByTrackCode(examCode: ExamTrackCode): Promise<ExamVersionRecord[]> {
    return Array.from(this.examVersions.values()).filter((v) => v.exam_track_code === examCode);
  }

  async getExamVersionById(versionId: string): Promise<ExamVersionRecord | null> {
    return this.examVersions.get(versionId) || null;
  }

  async getSyllabusVersionByExamVersion(
    examVersionId: string,
  ): Promise<SyllabusVersionRecord | null> {
    for (const sv of this.syllabusVersions.values()) {
      if (sv.exam_version_id === examVersionId) {
        return sv;
      }
    }
    return null;
  }

  async listSyllabusNodesByVersion(syllabusVersionId: string): Promise<SyllabusNodeRecord[]> {
    return Array.from(this.syllabusNodes.values())
      .filter((n) => n.syllabus_version_id === syllabusVersionId && n.is_active)
      .sort((a, b) => a.display_order - b.display_order);
  }

  async getSyllabusNodeById(nodeId: string): Promise<SyllabusNodeRecord | null> {
    return this.syllabusNodes.get(nodeId) || null;
  }

  async getSubtreeNodes(
    nodeId: string,
  ): Promise<Array<{ node: SyllabusNodeRecord; depth: number }>> {
    const matchingClosures = this.closures.filter((c) => c.ancestor_id === nodeId);
    const results: Array<{ node: SyllabusNodeRecord; depth: number }> = [];
    for (const closure of matchingClosures) {
      const node = this.syllabusNodes.get(closure.descendant_id);
      if (node && node.is_active) {
        results.push({ node, depth: closure.depth });
      }
    }
    return results.sort((a, b) => a.depth - b.depth || a.node.display_order - b.node.display_order);
  }

  async getAncestorPath(
    nodeId: string,
  ): Promise<Array<{ node: SyllabusNodeRecord; depth: number }>> {
    const matchingClosures = this.closures.filter((c) => c.descendant_id === nodeId);
    const results: Array<{ node: SyllabusNodeRecord; depth: number }> = [];
    for (const closure of matchingClosures) {
      const node = this.syllabusNodes.get(closure.ancestor_id);
      if (node && node.is_active) {
        results.push({ node, depth: closure.depth });
      }
    }
    return results.sort((a, b) => b.depth - a.depth);
  }
}

export class SupabaseAcademicsRepository implements AcademicsRepository {
  private client: SupabaseClient<Database>;

  constructor() {
    this.client = createSupabaseAdminClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  }

  async listExamTracks(): Promise<ExamTrackRecord[]> {
    const { data, error } = await this.client
      .from("exam_tracks")
      .select("*")
      .eq("status", "ACTIVE");
    if (error) throw new Error(error.message);
    return (data || []) as ExamTrackRecord[];
  }

  async listExamVersionsByTrackCode(examCode: ExamTrackCode): Promise<ExamVersionRecord[]> {
    const { data: track } = await (this.client.from("exam_tracks") as any)
      .select("id, code")
      .eq("code", examCode)
      .single();

    if (!track) return [];

    const { data, error } = await (this.client.from("exam_versions") as any)
      .select("*")
      .eq("exam_track_id", track.id)
      .order("exam_year", { ascending: false });

    if (error) throw new Error(error.message);

    return (data || []).map((v: ExamVersionRecord) => ({
      ...v,
      exam_track_code: track.code,
    }));
  }

  async getExamVersionById(versionId: string): Promise<ExamVersionRecord | null> {
    const { data, error } = await (this.client.from("exam_versions") as any)
      .select("*, exam_tracks!inner(code)")
      .eq("id", versionId)
      .maybeSingle();

    if (error || !data) return null;
    const row = data as ExamVersionRecord & { exam_tracks: { code: ExamTrackCode } };
    return {
      id: row.id,
      exam_track_id: row.exam_track_id,
      exam_track_code: row.exam_tracks.code,
      exam_year: row.exam_year,
      academic_cycle: row.academic_cycle,
      version_number: row.version_number,
      status: row.status,
      official_source_url: row.official_source_url,
    };
  }

  async getSyllabusVersionByExamVersion(
    examVersionId: string,
  ): Promise<SyllabusVersionRecord | null> {
    const { data, error } = await (this.client.from("syllabus_versions") as any)
      .select("*")
      .eq("exam_version_id", examVersionId)
      .eq("status", "PUBLISHED")
      .order("version_number", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data) return null;
    return data as SyllabusVersionRecord;
  }

  async listSyllabusNodesByVersion(syllabusVersionId: string): Promise<SyllabusNodeRecord[]> {
    const { data, error } = await (this.client.from("syllabus_nodes") as any)
      .select("*")
      .eq("syllabus_version_id", syllabusVersionId)
      .eq("is_active", true)
      .order("display_order", { ascending: true });

    if (error) throw new Error(error.message);
    return (data || []) as SyllabusNodeRecord[];
  }

  async getSyllabusNodeById(nodeId: string): Promise<SyllabusNodeRecord | null> {
    const { data, error } = await (this.client.from("syllabus_nodes") as any)
      .select("*")
      .eq("id", nodeId)
      .maybeSingle();

    if (error || !data) return null;
    return data as SyllabusNodeRecord;
  }

  async getSubtreeNodes(
    nodeId: string,
  ): Promise<Array<{ node: SyllabusNodeRecord; depth: number }>> {
    const { data, error } = await (this.client.from("syllabus_node_relationships") as any)
      .select("depth, syllabus_nodes!syllabus_node_relationships_descendant_id_fkey(*)")
      .eq("ancestor_id", nodeId)
      .order("depth", { ascending: true });

    if (error) throw new Error(error.message);
    return ((data || []) as Array<{ depth: number; syllabus_nodes: SyllabusNodeRecord }>).map(
      (r) => ({
        node: r.syllabus_nodes,
        depth: r.depth,
      }),
    );
  }

  async getAncestorPath(
    nodeId: string,
  ): Promise<Array<{ node: SyllabusNodeRecord; depth: number }>> {
    const { data, error } = await (this.client.from("syllabus_node_relationships") as any)
      .select("depth, syllabus_nodes!syllabus_node_relationships_ancestor_id_fkey(*)")
      .eq("descendant_id", nodeId)
      .order("depth", { ascending: false });

    if (error) throw new Error(error.message);
    return ((data || []) as Array<{ depth: number; syllabus_nodes: SyllabusNodeRecord }>).map(
      (r) => ({
        node: r.syllabus_nodes,
        depth: r.depth,
      }),
    );
  }
}

let sharedInMemoryAcademicsRepo: InMemoryAcademicsRepository | null = null;

export function getAcademicsRepository(): AcademicsRepository {
  const isConfigured =
    Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY) &&
    process.env.SUPABASE_SERVICE_ROLE_KEY !== "dummy-service-role-key" &&
    process.env.NODE_ENV !== "test";

  if (isConfigured) {
    return new SupabaseAcademicsRepository();
  }

  if (!sharedInMemoryAcademicsRepo) {
    sharedInMemoryAcademicsRepo = new InMemoryAcademicsRepository();
  }
  return sharedInMemoryAcademicsRepo;
}
