import type {
  BatchDto,
  BatchEnrollmentDto,
  CreateBatchInput,
  ExamTrackCode,
} from "@MedPrep/api-contracts";
import { AuthenticatedUser } from "../../middleware/authenticate";
import { BatchesRepository, getBatchesRepository } from "./batches.repository";

export class BatchForbiddenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BatchForbiddenError";
  }
}

export class BatchNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BatchNotFoundError";
  }
}

export class BatchesService {
  constructor(private readonly repository: BatchesRepository = getBatchesRepository()) {}

  async listBatches(user: AuthenticatedUser, examTrack?: ExamTrackCode): Promise<BatchDto[]> {
    const all = await this.repository.listBatches(user.id);
    return all.filter((b) => {
      if (examTrack && b.examTrack !== examTrack) return false;
      if (
        user.role !== "PLATFORM_ADMIN" &&
        user.institutionId &&
        b.institutionId !== user.institutionId
      ) {
        return false;
      }
      return true;
    });
  }

  async createBatch(user: AuthenticatedUser, input: CreateBatchInput): Promise<BatchDto> {
    this.assertAdmin(user);
    if (input.endsOn < input.startsOn) {
      throw new Error("Batch end date must be on or after the start date.");
    }
    const institutionId = user.institutionId || "inst-apex-medical";
    return this.repository.createBatch(institutionId, "Apex Medical Academy", input);
  }

  async deleteBatch(user: AuthenticatedUser, batchId: string): Promise<{ deleted: true }> {
    this.assertAdmin(user);
    const existing = await this.repository.getBatchById(batchId);
    if (!existing) {
      throw new BatchNotFoundError(`Batch not found: ${batchId}`);
    }
    if (
      user.role !== "PLATFORM_ADMIN" &&
      user.institutionId &&
      existing.institutionId !== user.institutionId
    ) {
      throw new BatchForbiddenError("Cannot delete batches belonging to another institution.");
    }
    await this.repository.deleteBatch(batchId);
    return { deleted: true };
  }

  async enrollInBatch(user: AuthenticatedUser, batchId: string): Promise<BatchEnrollmentDto> {
    if (user.role !== "STUDENT") {
      throw new BatchForbiddenError("Only student accounts can enroll into batches.");
    }
    const existing = await this.repository.getBatchById(batchId, user.id);
    if (!existing) {
      throw new BatchNotFoundError(`Batch not found: ${batchId}`);
    }
    if (user.institutionId && existing.institutionId !== user.institutionId) {
      throw new BatchForbiddenError("Cannot enroll into batches of another institution.");
    }
    if (existing.status !== "ACTIVE") {
      throw new Error("This batch is not open for enrollment.");
    }
    return this.repository.enrollStudent(batchId, user.id);
  }

  private assertAdmin(user: AuthenticatedUser): void {
    const allowed = ["INSTITUTE_ADMIN", "PLATFORM_ADMIN"];
    if (!allowed.includes(user.role)) {
      throw new BatchForbiddenError("Only administrators can add or delete batches.");
    }
  }
}
