import { describe, it, expect, beforeEach } from "vitest";
import { AcademicsService } from "../academics.service";
import { InMemoryAcademicsRepository } from "../academics.repository";

describe("AcademicsService — Hierarchical Syllabus & Closure Table Integrity", () => {
  let repository: InMemoryAcademicsRepository;
  let service: AcademicsService;

  beforeEach(() => {
    repository = new InMemoryAcademicsRepository();
    service = new AcademicsService(repository);
  });

  it("returns NEET-UG and IMAT exam tracks exclusively", async () => {
    const tracks = await service.getExamTracks();
    const codes = tracks.map((t) => t.code).sort();
    expect(codes).toEqual(["IMAT", "NEET_UG"]);
  });

  it("loads complete NEET-UG 2026 syllabus tree cleanly and fast (< 50ms)", async () => {
    const start = performance.now();
    const tree = await service.getCurriculumTree("ver-neet-2026");
    const elapsedMs = performance.now() - start;

    expect(tree.examTrackCode).toBe("NEET_UG");
    expect(tree.examYear).toBe(2026);
    expect(tree.nodes.length).toBe(3); // Physics, Chemistry, Biology
    expect(tree.totalNodes).toBeGreaterThan(200);
    expect(elapsedMs).toBeLessThan(50);

    const subjectTitles = tree.nodes.map((n) => n.title);
    expect(subjectTitles).toEqual(["Physics", "Chemistry", "Biology"]);
  });

  it("loads complete IMAT 2026/27 syllabus tree with discrete MUR sections", async () => {
    const start = performance.now();
    const tree = await service.getCurriculumTree("ver-imat-2026");
    const elapsedMs = performance.now() - start;

    expect(tree.examTrackCode).toBe("IMAT");
    expect(tree.nodes.length).toBe(6); // Reading/Knowledge, Logical Reasoning, Biology, Chemistry, Math, Physics
    expect(tree.totalNodes).toBeGreaterThan(100);
    expect(elapsedMs).toBeLessThan(50);
  });

  it("maintains strict closure table paths across multi-level syllabus nodes", async () => {
    // Deep node under NEET Chemistry -> Physical Chemistry (SECTION) -> Unit 1 (CHAPTER) -> Topic 1 (TOPIC)
    const detail = await service.getSyllabusNodeDetail("neet-chemistry-u1-t1");

    expect(detail.node.nodeType).toBe("TOPIC");
    expect(detail.ancestors.map((a) => a.nodeType)).toEqual([
      "SUBJECT",
      "SECTION",
      "CHAPTER",
      "TOPIC",
    ]);

    const closures = repository.getClosuresForNode("neet-chemistry-u1-t1");
    const depths = closures
      .filter((c) => c.descendant_id === "neet-chemistry-u1-t1")
      .map((c) => c.depth);
    expect(depths.sort()).toEqual([0, 1, 2, 3]);
  });

  it("maintains IMAT closure paths down to SKILL level (depth 3)", async () => {
    const detail = await service.getSyllabusNodeDetail(
      "imat-t-understand_vocabulary_in_context-s1",
    );

    expect(detail.node.nodeType).toBe("SKILL");
    expect(detail.ancestors.map((a) => a.nodeType)).toEqual([
      "SUBJECT",
      "CHAPTER",
      "TOPIC",
      "SKILL",
    ]);
  });
});
