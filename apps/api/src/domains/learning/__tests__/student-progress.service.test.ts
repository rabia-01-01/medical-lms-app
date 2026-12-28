import { describe, it, expect, beforeEach } from "vitest";
import { StudentProgressService } from "../student-progress.service";
import { InMemoryStudentProgressRepository } from "../student-progress.repository";
import { StudentProgressController } from "../student-progress.controller";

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

  it("aggregates student completed chapters and topics for faculty and admin tracking and blocks students", async () => {
    await service.updateTopicProgress(
      "usr-tracker-stu",
      "neet-bio-u1-t2",
      { status: "COMPLETED", examTrack: "NEET_UG" },
      { email: "anita.neet@medprep.app", fullName: "Anita Singh" },
    );

    const summaries = await service.getAllStudentSummaries("NEET_UG");
    const anita = summaries.find((s) => s.profileId === "usr-tracker-stu");
    expect(anita).toBeDefined();
    expect(anita?.topicsCompletedCount).toBe(1);
    expect(anita?.chaptersInProgressCount).toBe(1);
    expect(anita?.completedTopics[0]?.syllabusNodeId).toBe("neet-bio-u1-t2");
    expect(anita?.completedTopics[0]?.chapterTitle).toBe("Diversity in Living World");

    const controller = new StudentProgressController(service);
    const makeRes = () => {
      const r: Record<string, unknown> = { statusCode: 200, body: null };
      r.status = (c: number) => {
        r.statusCode = c;
        return r;
      };
      r.json = (d: unknown) => {
        r.body = d;
        return r;
      };
      return r as {
        statusCode: number;
        body: Record<string, unknown>;
        status: (c: number) => unknown;
        json: (d: unknown) => unknown;
      };
    };

    // Student blocked (403)
    const stuRes = makeRes();
    await controller.getStudentSummaries(
      {
        query: { examTrack: "NEET_UG" },
        user: { id: "usr-tracker-stu", role: "STUDENT" },
      } as never,
      stuRes as never,
    );
    expect(stuRes.statusCode).toBe(403);

    // Faculty & Admin allowed (200)
    const facRes = makeRes();
    await controller.getStudentSummaries(
      { query: { examTrack: "NEET_UG" }, user: { id: "usr-fac", role: "FACULTY" } } as never,
      facRes as never,
    );
    expect(facRes.statusCode).toBe(200);
    expect((facRes.body.data as unknown[]).length).toBeGreaterThanOrEqual(1);
  });
});
