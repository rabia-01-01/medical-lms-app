import { describe, it, expect, beforeEach } from "vitest";
import { IdentityService } from "../identity.service";
import { InMemoryIdentityRepository } from "../identity.repository";

describe("IdentityService — Dual-Track Onboarding & Identity Management", () => {
  let repository: InMemoryIdentityRepository;
  let service: IdentityService;

  beforeEach(() => {
    repository = new InMemoryIdentityRepository();
    service = new IdentityService(repository);
  });

  it("automatically provisions user profile on first login", async () => {
    const user = await service.getCurrentUser("usr-fresh-01", "student@medprep.com");

    expect(user.id).toBe("usr-fresh-01");
    expect(user.email).toBe("student@medprep.com");
    expect(user.status).toBe("ACTIVE");
    expect(user.activeTracks).toEqual([]);
    expect(user.examAccesses).toHaveLength(0);
  });

  it("allows selecting NEET-UG 2026 track", async () => {
    const access = await service.selectExamTrack("usr-student-01", {
      trackCode: "NEET_UG",
      examYear: 2026,
    });

    expect(access.examTrackCode).toBe("NEET_UG");
    expect(access.examYear).toBe(2026);
    expect(access.status).toBe("ACTIVE");
    expect(access.accessSource).toBe("PERSONAL");

    const user = await service.getCurrentUser("usr-student-01");
    expect(user.activeTracks).toContain("NEET_UG");
  });

  it("allows selecting IMAT 2026/2027 track", async () => {
    const access = await service.selectExamTrack("usr-student-02", {
      trackCode: "IMAT",
      examYear: 2026,
    });

    expect(access.examTrackCode).toBe("IMAT");
    expect(access.examYear).toBe(2026);
    expect(access.status).toBe("ACTIVE");

    const user = await service.getCurrentUser("usr-student-02");
    expect(user.activeTracks).toContain("IMAT");
  });

  it("supports dual-track enrollment (both NEET-UG and IMAT simultaneously)", async () => {
    // 1. Enroll in NEET-UG
    const neetAccess = await service.selectExamTrack("usr-dual-track-01", {
      trackCode: "NEET_UG",
      examYear: 2026,
    });

    // 2. Enroll in IMAT
    const imatAccess = await service.selectExamTrack("usr-dual-track-01", {
      trackCode: "IMAT",
      examYear: 2026,
    });

    expect(neetAccess.id).not.toBe(imatAccess.id);

    // 3. User must have both tracks active
    const user = await service.getCurrentUser("usr-dual-track-01");
    expect(user.activeTracks).toHaveLength(2);
    expect(user.activeTracks).toContain("NEET_UG");
    expect(user.activeTracks).toContain("IMAT");
    expect(user.examAccesses).toHaveLength(2);
  });

  it("updates existing track when selecting different year rather than duplicating", async () => {
    const first = await service.selectExamTrack("usr-student-03", {
      trackCode: "IMAT",
      examYear: 2026,
    });

    const updated = await service.selectExamTrack("usr-student-03", {
      trackCode: "IMAT",
      examYear: 2027,
    });

    expect(updated.id).toBe(first.id);
    expect(updated.examYear).toBe(2027);

    const user = await service.getCurrentUser("usr-student-03");
    expect(user.examAccesses).toHaveLength(1);
    expect(user.examAccesses[0].examYear).toBe(2027);
  });

  it("switches target exam year via switchExamYear()", async () => {
    const access = await service.selectExamTrack("usr-student-04", {
      trackCode: "IMAT",
      examYear: 2026,
    });

    const switched = await service.switchExamYear("usr-student-04", access.id, {
      examYear: 2027,
    });

    expect(switched.examYear).toBe(2027);
  });

  it("rejects invalid exam year if no approved blueprint exists", async () => {
    await expect(
      service.selectExamTrack("usr-student-05", {
        trackCode: "NEET_UG",
        examYear: 2035 as any,
      }),
    ).rejects.toThrow("No approved examination version found");
  });

  it("updates user profile full name", async () => {
    await service.getCurrentUser("usr-student-06", "test@domain.com");

    const updated = await service.updateProfile("usr-student-06", {
      fullName: "Dr. Aspirant Kumar",
    });

    expect(updated.fullName).toBe("Dr. Aspirant Kumar");
  });
});
