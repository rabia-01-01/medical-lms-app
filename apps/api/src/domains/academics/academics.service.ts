import {
  ExamTrackCode,
  ExamTrackDto,
  ExamVersionDto,
  SyllabusTreeDto,
  SyllabusTreeNodeDto,
  SyllabusNodeDto,
} from "@MedPrep/api-contracts";
import {
  AcademicsRepository,
  getAcademicsRepository,
  SyllabusNodeRecord,
} from "./academics.repository";

export class AcademicsService {
  constructor(private readonly repository: AcademicsRepository = getAcademicsRepository()) {}

  async getExamTracks(): Promise<ExamTrackDto[]> {
    const tracks = await this.repository.listExamTracks();
    return tracks.map((t) => ({
      id: t.id,
      code: t.code,
      displayName: t.display_name,
      authorityName: t.authority_name,
      officialWebsite: t.official_website,
      status: t.status,
    }));
  }

  async getExamVersions(examCode: ExamTrackCode): Promise<ExamVersionDto[]> {
    const versions = await this.repository.listExamVersionsByTrackCode(examCode);
    return versions.map((v) => ({
      id: v.id,
      examTrackId: v.exam_track_id,
      examTrackCode: v.exam_track_code,
      examYear: v.exam_year,
      academicCycle: v.academic_cycle,
      versionNumber: v.version_number,
      status: v.status,
      officialSourceUrl: v.official_source_url,
    }));
  }

  async getCurriculumTree(versionId: string): Promise<SyllabusTreeDto> {
    const examVersion = await this.repository.getExamVersionById(versionId);
    if (!examVersion) {
      throw new Error(`Exam version not found: ${versionId}`);
    }

    const syllabusVersion = await this.repository.getSyllabusVersionByExamVersion(versionId);
    if (!syllabusVersion) {
      throw new Error(`No published syllabus found for exam version: ${versionId}`);
    }

    const flatNodes = await this.repository.listSyllabusNodesByVersion(syllabusVersion.id);
    const tree = this.buildTree(flatNodes);

    return {
      examVersionId: examVersion.id,
      syllabusVersionId: syllabusVersion.id,
      examTrackCode: examVersion.exam_track_code,
      examYear: examVersion.exam_year,
      totalNodes: flatNodes.length,
      nodes: tree,
    };
  }

  async getSyllabusNodeDetail(nodeId: string): Promise<{
    node: SyllabusNodeDto;
    ancestors: SyllabusNodeDto[];
    subtree: SyllabusTreeNodeDto[];
  }> {
    const node = await this.repository.getSyllabusNodeById(nodeId);
    if (!node) {
      throw new Error(`Syllabus node not found: ${nodeId}`);
    }

    const [ancestorRows, subtreeRows] = await Promise.all([
      this.repository.getAncestorPath(nodeId),
      this.repository.getSubtreeNodes(nodeId),
    ]);

    const toDto = (r: SyllabusNodeRecord): SyllabusNodeDto => ({
      id: r.id,
      syllabusVersionId: r.syllabus_version_id,
      parentId: r.parent_node_id,
      examTrack: r.exam_track_code,
      nodeType: r.node_type,
      code: r.code,
      title: r.name,
      description: r.description,
      displayOrder: r.display_order,
      sourceReference: r.source_reference,
    });

    const flatSubtree = subtreeRows.map((row) => row.node);
    const rootTree = this.buildTree(flatSubtree, node.parent_node_id);

    return {
      node: toDto(node),
      ancestors: ancestorRows.map((row) => toDto(row.node)),
      subtree: rootTree,
    };
  }

  private buildTree(
    nodes: SyllabusNodeRecord[],
    rootParentId: string | null = null,
  ): SyllabusTreeNodeDto[] {
    const nodeMap = new Map<string, SyllabusTreeNodeDto>();

    for (const r of nodes) {
      nodeMap.set(r.id, {
        id: r.id,
        syllabusVersionId: r.syllabus_version_id,
        parentId: r.parent_node_id,
        examTrack: r.exam_track_code,
        nodeType: r.node_type,
        code: r.code,
        title: r.name,
        description: r.description,
        displayOrder: r.display_order,
        sourceReference: r.source_reference,
        depth: 0,
        children: [],
      });
    }

    const roots: SyllabusTreeNodeDto[] = [];

    for (const node of nodeMap.values()) {
      if (node.parentId === rootParentId) {
        roots.push(node);
      } else if (node.parentId && nodeMap.has(node.parentId)) {
        const parent = nodeMap.get(node.parentId)!;
        parent.children.push(node);
      }
    }

    const assignDepthAndSort = (items: SyllabusTreeNodeDto[], depth: number) => {
      items.sort((a, b) => a.displayOrder - b.displayOrder);
      for (const item of items) {
        item.depth = depth;
        assignDepthAndSort(item.children, depth + 1);
      }
    };

    assignDepthAndSort(roots, 0);
    return roots;
  }
}
