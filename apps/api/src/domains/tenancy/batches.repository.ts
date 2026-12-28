import crypto from "crypto";
import type { BatchDto, BatchEnrollmentDto, CreateBatchInput } from "@MedPrep/api-contracts";

export interface BatchesRepository {
  listBatches(userId?: string): Promise<BatchDto[]>;
  getBatchById(batchId: string, userId?: string): Promise<BatchDto | null>;
  createBatch(
    institutionId: string,
    institutionName: string,
    input: CreateBatchInput,
  ): Promise<BatchDto>;
  deleteBatch(batchId: string): Promise<boolean>;
  enrollStudent(batchId: string, userId: string): Promise<BatchEnrollmentDto>;
}

export class InMemoryBatchesRepository implements BatchesRepository {
  private batches = new Map<string, BatchDto>();
  private enrollments = new Map<string, Set<string>>();

  constructor() {
    this.seedDefaults();
  }

  private seedDefaults(): void {
    const now = new Date().toISOString();
    const seeds: BatchDto[] = [
      {
        id: "batch-neet-alpha",
        institutionId: "inst-apex-medical",
        institutionName: "Apex Medical Academy",
        name: "NEET-UG 2026 Alpha Morning Cohort",
        examTrack: "NEET_UG",
        academicCycle: "2026",
        startsOn: "2026-04-01",
        endsOn: "2027-05-05",
        capacity: 120,
        enrolledCount: 84,
        status: "ACTIVE",
        createdAt: now,
      },
      {
        id: "batch-neet-beta",
        institutionId: "inst-apex-medical",
        institutionName: "Apex Medical Academy",
        name: "NEET-UG 2026 Beta Weekend Repeater",
        examTrack: "NEET_UG",
        academicCycle: "2026",
        startsOn: "2026-05-15",
        endsOn: "2027-05-05",
        capacity: 80,
        enrolledCount: 52,
        status: "ACTIVE",
        createdAt: now,
      },
      {
        id: "batch-imat-alpha",
        institutionId: "inst-apex-medical",
        institutionName: "Apex Medical Academy",
        name: "IMAT 2026/27 EU Medical Preparation Batch",
        examTrack: "IMAT",
        academicCycle: "2026-2027",
        startsOn: "2026-06-01",
        endsOn: "2027-09-15",
        capacity: 60,
        enrolledCount: 38,
        status: "ACTIVE",
        createdAt: now,
      },
    ];
    for (const b of seeds) {
      this.batches.set(b.id, b);
    }
  }

  private attachEnrollmentState(batch: BatchDto, userId?: string): BatchDto {
    if (!userId) return { ...batch, isEnrolled: false };
    const enrolledUsers = this.enrollments.get(batch.id);
    return {
      ...batch,
      isEnrolled: Boolean(enrolledUsers?.has(userId)),
    };
  }

  async listBatches(userId?: string): Promise<BatchDto[]> {
    return Array.from(this.batches.values())
      .reverse()
      .map((b) => this.attachEnrollmentState(b, userId));
  }

  async getBatchById(batchId: string, userId?: string): Promise<BatchDto | null> {
    const found = this.batches.get(batchId);
    return found ? this.attachEnrollmentState(found, userId) : null;
  }

  async createBatch(
    institutionId: string,
    institutionName: string,
    input: CreateBatchInput,
  ): Promise<BatchDto> {
    const created: BatchDto = {
      id: `batch-${crypto.randomUUID().slice(0, 8)}`,
      institutionId,
      institutionName,
      name: input.name,
      examTrack: input.examTrack,
      academicCycle: input.academicCycle,
      startsOn: input.startsOn,
      endsOn: input.endsOn,
      capacity: input.capacity ?? null,
      enrolledCount: 0,
      status: "ACTIVE",
      createdAt: new Date().toISOString(),
    };
    this.batches.set(created.id, created);
    return created;
  }

  async deleteBatch(batchId: string): Promise<boolean> {
    this.enrollments.delete(batchId);
    return this.batches.delete(batchId);
  }

  async enrollStudent(batchId: string, userId: string): Promise<BatchEnrollmentDto> {
    const batch = this.batches.get(batchId);
    if (!batch) {
      throw new Error(`Batch not found: ${batchId}`);
    }
    let enrolledUsers = this.enrollments.get(batchId);
    if (!enrolledUsers) {
      enrolledUsers = new Set<string>();
      this.enrollments.set(batchId, enrolledUsers);
    }
    if (enrolledUsers.has(userId)) {
      throw new Error("You are already enrolled in this batch.");
    }
    if (batch.capacity !== null && batch.enrolledCount >= batch.capacity) {
      throw new Error("Batch enrollment capacity has been reached.");
    }

    enrolledUsers.add(userId);
    const updated: BatchDto = {
      ...batch,
      enrolledCount: batch.enrolledCount + 1,
    };
    this.batches.set(batchId, updated);

    return {
      id: `enr-${crypto.randomUUID().slice(0, 8)}`,
      batchId,
      profileId: userId,
      status: "ACTIVE",
      enrolledAt: new Date().toISOString(),
      batch: { ...updated, isEnrolled: true },
    };
  }
}

let sharedBatchesRepo: InMemoryBatchesRepository | null = null;

export function getBatchesRepository(): BatchesRepository {
  if (!sharedBatchesRepo) {
    sharedBatchesRepo = new InMemoryBatchesRepository();
  }
  return sharedBatchesRepo;
}
