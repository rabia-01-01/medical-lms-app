import { describe, it, expect, beforeEach } from "vitest";
import { StudentProgressService } from "../student-progress.service";
import { InMemoryStudentProgressRepository } from "../student-progress.repository";

describe("StudentProgressService — Topic Completion & Student Isolation", () => {
  let service: StudentProgressService;

  beforeEach(() => {
    service = new StudentProgressService(new InMemoryStudentProgressRepository());
  });

  it("transitions topic status through NOT_STARTED -> IN_PROGRESS -> COMPLETED", async () => {
    const inProgress = await service.updateTopicProgress("usr-stu-01", "neet-physics-u1-t1", {
      status: "IN_PROGRESS",
    });
    expect(inProgress.status).toBe("IN_PROGRESS");
    expect(inProgress.completedAt).toBeNull();

    const completed = await service.updateTopicProgress("usr-stu-01", "neet-physics-u1-t1", {
      status: "COMPLETED",
      masteryScore: 95,
    });
    expect(completed.status).toBe("COMPLETED");
    expect(completed.completedAt).not.toBeNull();
    expect(completed.masteryScore).toBe(95);

    const reset = await service.updateTopicProgress("usr-stu-01", "neet-physics-u1-t1", {
      status: "NOT_STARTED",
    });
    expect(reset.status).toBe("NOT_STARTED");
    expect(reset.completedAt).toBeNull();
  });

  it("isolates topic progress strictly per student profile", async () => {
    await service.updateTopicProgress("usr-stu-a", "neet-biology-u1-t1", { status: "COMPLETED" });
    await service.updateTopicProgress("usr-stu-b", "imat-t-water-s1", { status: "IN_PROGRESS" });

    const progressA = await service.getStudentProgress("usr-stu-a");
    const progressB = await service.getStudentProgress("usr-stu-b");

    expect(progressA).toHaveLength(1);
    expect(progressA[0].syllabusNodeId).toBe("neet-biology-u1-t1");
    expect(progressB).toHaveLength(1);
    expect(progressB[0].syllabusNodeId).toBe("imat-t-water-s1");
  });
});
