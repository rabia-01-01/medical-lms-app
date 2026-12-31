import crypto from "crypto";
import {
  CreateResourceInput,
  ExamTrackCode,
  PublishResourceInput,
  ResourceMetadataDto,
  ResourceType,
  SignedUrlResponseDto,
} from "@MedPrep/api-contracts";
import { AuthenticatedUser } from "../../middleware/authenticate";
import {
  MAX_SIGNED_URL_TTL_SECONDS,
  StorageClient,
  getStorageClient,
} from "../../infrastructure/storage";
import {
  ResourceRecord,
  ResourcesRepository,
  getResourcesRepository,
} from "./resources.repository";

export class ResourceForbiddenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ResourceForbiddenError";
  }
}

export class ResourceNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ResourceNotFoundError";
  }
}

export interface ListResourcesFilter {
  examTrack?: ExamTrackCode;
  resourceType?: ResourceType;
  syllabusNodeId?: string;
}

export class ResourcesService {
  constructor(
    private readonly repository: ResourcesRepository = getResourcesRepository(),
    private readonly storageClient: StorageClient = getStorageClient(),
  ) {}

  async listResources(
    user: AuthenticatedUser,
    filters: ListResourcesFilter = {},
  ): Promise<ResourceMetadataDto[]> {
    const all = await this.repository.listResources();
    const isPrivileged =
      user.role === "FACULTY" || user.role === "INSTITUTE_ADMIN" || user.role === "PLATFORM_ADMIN";
    const studentBatchIds =
      user.role === "STUDENT" ? await this.repository.getStudentActiveBatchIds(user.id) : [];

    const visible = all.filter((res) => {
      // Exam track isolation
      if (filters.examTrack && res.exam_track_code !== filters.examTrack) {
        return false;
      }
      if (filters.resourceType && res.resource_type !== filters.resourceType) {
        return false;
      }
      if (filters.syllabusNodeId && res.syllabus_node_id !== filters.syllabusNodeId) {
        return false;
      }

      // Students only see PUBLISHED resources
      if (!isPrivileged && res.status !== "PUBLISHED") {
        return false;
      }

      // Platform-wide resources are visible across authorized learners
      if (res.content_scope === "PLATFORM") {
        return true;
      }

      // INSTITUTION-scoped resources enforce institution + batch eligibility
      if (user.role === "PLATFORM_ADMIN") {
        return true;
      }

      if (res.institution_id !== user.institutionId && res.eligible_batch_ids.length > 0) {
        // Check if student belongs to any eligible batch
        if (user.role === "STUDENT") {
          return res.eligible_batch_ids.some((b) => studentBatchIds.includes(b));
        }
        return false;
      }

      if (user.role === "STUDENT" && res.eligible_batch_ids.length > 0) {
        return res.eligible_batch_ids.some((b) => studentBatchIds.includes(b));
      }

      return res.institution_id === user.institutionId;
    });

    return visible.map((r) => this.toDto(r));
  }

  async getResourceWithSignedAccess(
    user: AuthenticatedUser,
    resourceId: string,
    ttlSeconds = MAX_SIGNED_URL_TTL_SECONDS,
    nowMs = Date.now(),
  ): Promise<{ resource: ResourceMetadataDto; access: SignedUrlResponseDto }> {
    const record = await this.repository.getResourceById(resourceId);
    if (!record) {
      throw new ResourceNotFoundError(`Resource not found: ${resourceId}`);
    }

    await this.assertCanAccessResource(user, record);

    const clampedTtl = Math.min(Math.max(1, ttlSeconds), MAX_SIGNED_URL_TTL_SECONDS);
    const storagePath = record.file?.storage_path || `inline/${record.id}.txt`;
    const bucketId = record.file?.bucket_id || "resources";

    const signed = await this.storageClient.createSignedUrl(
      bucketId,
      storagePath,
      clampedTtl,
      nowMs,
    );

    const dto = this.toDto(record);
    if (dto.file && record.file?.content_base64) {
      const mimeType = resolveMimeType(record.file.mime_type, record.file.file_name);
      dto.file.mimeType = mimeType;
      dto.file.previewDataUrl = `data:${mimeType};base64,${record.file.content_base64}`;
    }

    return {
      resource: dto,
      access: {
        resourceId: record.id,
        signedUrl: signed.signedUrl,
        expiresAt: signed.expiresAt,
        expiresInSeconds: signed.expiresInSeconds,
        watermark: {
          viewerId: user.id,
          viewerEmail: user.email || `${user.id}@medprep.app`,
          issuedAt: new Date(nowMs).toISOString(),
        },
      },
    };
  }

  async createResource(
    user: AuthenticatedUser,
    input: CreateResourceInput,
  ): Promise<ResourceMetadataDto> {
    if (user.role === "STUDENT") {
      throw new ResourceForbiddenError("Students cannot create learning resources.");
    }

    const examTrackCode: ExamTrackCode =
      input.examTrackCode || (input.examVersionId.includes("imat") ? "IMAT" : "NEET_UG");
    const institutionId =
      input.contentScope === "INSTITUTION" ? input.institutionId || user.institutionId : null;

    if (input.contentScope === "INSTITUTION" && !institutionId) {
      throw new Error("institutionId is required for INSTITUTION-scoped resources.");
    }

    const rawFileName = input.fileName || "";
    const safeFileName = rawFileName ? sanitizeFileName(rawFileName) : null;
    const resolvedMime = safeFileName ? resolveMimeType(input.mimeType, safeFileName) : null;
    const maxBytes = 100 * 1024 * 1024; // 100 MB bucket limit

    if (safeFileName && resolvedMime && !ALLOWED_RESOURCE_MIME_TYPES.has(resolvedMime)) {
      throw new Error(`Unsupported file type "${resolvedMime}". Allowed types: PDF, MP4, JPEG, PNG, WebP, GIF, TXT, Markdown.`);
    }
    if (input.fileSizeBytes && input.fileSizeBytes > maxBytes) {
      throw new Error("File exceeds the 100 MB maximum storage limit.");
    }

    const storagePath = safeFileName
      ? `${examTrackCode.toLowerCase()}/${crypto.randomUUID()}-${safeFileName}`
      : null;

    let uploadedToStorage = false;
    let fileBuffer: Buffer | null = null;
    if (storagePath && input.fileContentBase64 && resolvedMime) {
      fileBuffer = Buffer.from(input.fileContentBase64, "base64");
      if (fileBuffer.byteLength > 10 * 1024 * 1024) {
        throw new Error("Inline uploaded file exceeds the 10 MB maximum upload limit.");
      }
      await this.storageClient.uploadFile("resources", storagePath, fileBuffer, resolvedMime);
      uploadedToStorage = true;
    }

    const now = new Date().toISOString();
    const shouldPublish = Boolean(input.publishImmediately);

    let created: ResourceRecord;
    try {
      created = await this.repository.createResource({
        content_scope: input.contentScope,
        institution_id: institutionId,
        exam_version_id: input.examVersionId,
        exam_track_code: examTrackCode,
        syllabus_node_id: input.syllabusNodeId ?? null,
        syllabus_node_title: input.syllabusNodeTitle ?? null,
        title: input.title,
        description: input.description ?? null,
        resource_type: input.resourceType,
        reading_content: input.readingContent ?? null,
        language_code: input.languageCode || "en",
        status: shouldPublish ? "PUBLISHED" : "DRAFT",
        created_by: user.id,
        reviewed_by: shouldPublish ? user.id : null,
        published_at: shouldPublish ? now : null,
        eligible_batch_ids: input.batchIds ?? [],
        file: storagePath
          ? {
              id: crypto.randomUUID(),
              resource_id: "",
              bucket_id: "resources",
              storage_path: storagePath,
              file_name: safeFileName!,
              mime_type: resolvedMime!,
              file_size_bytes: fileBuffer?.byteLength || input.fileSizeBytes || 0,
              content_base64: input.fileContentBase64 ?? null,
            }
          : null,
      });
    } catch (err) {
      // Clean up uploaded storage object if DB insert fails so no orphaned file remains
      if (uploadedToStorage && storagePath) {
        await this.storageClient.deleteFile("resources", storagePath).catch(() => undefined);
      }
      throw err;
    }

    return this.toDto(created);
  }

  async publishResource(
    user: AuthenticatedUser,
    resourceId: string,
    input?: PublishResourceInput,
  ): Promise<ResourceMetadataDto> {
    if (user.role === "STUDENT") {
      throw new ResourceForbiddenError("Students cannot publish learning resources.");
    }

    const existing = await this.repository.getResourceById(resourceId);
    if (!existing) {
      throw new ResourceNotFoundError(`Resource not found: ${resourceId}`);
    }

    if (
      user.role !== "PLATFORM_ADMIN" &&
      existing.institution_id &&
      existing.institution_id !== user.institutionId
    ) {
      throw new ResourceForbiddenError(
        "Cannot publish resources belonging to another institution.",
      );
    }

    const updated = await this.repository.publishResource(resourceId, user.id, input?.batchIds);
    return this.toDto(updated);
  }

  async deleteResource(user: AuthenticatedUser, resourceId: string): Promise<{ deleted: true }> {
    if (user.role === "STUDENT") {
      throw new ResourceForbiddenError("Students cannot delete learning resources.");
    }

    const existing = await this.repository.getResourceById(resourceId);
    if (!existing) {
      throw new ResourceNotFoundError(`Resource not found: ${resourceId}`);
    }

    if (
      user.role !== "PLATFORM_ADMIN" &&
      existing.institution_id &&
      existing.institution_id !== user.institutionId
    ) {
      throw new ResourceForbiddenError("Cannot delete resources belonging to another institution.");
    }

    await this.repository.deleteResource(resourceId);
    if (existing.file?.storage_path) {
      await this.storageClient
        .deleteFile(existing.file.bucket_id || "resources", existing.file.storage_path)
        .catch(() => undefined);
    }
    return { deleted: true };
  }

  verifySignedUrlAccess(
    storagePath: string,
    expiresEpochSeconds: number,
    signature: string,
    nowMs = Date.now(),
    bucketId = "resources",
  ): { valid: boolean } {
    const check = this.storageClient.verifySignedToken(
      storagePath,
      expiresEpochSeconds,
      signature,
      nowMs,
      bucketId,
    );

    if (!check.valid) {
      throw new ResourceForbiddenError(
        check.reason === "EXPIRED"
          ? "Signed resource URL has expired (maximum 60s lifetime exceeded)."
          : "Invalid resource signature.",
      );
    }

    return { valid: true };
  }

  private async assertCanAccessResource(
    user: AuthenticatedUser,
    record: ResourceRecord,
  ): Promise<void> {
    const isPrivileged =
      user.role === "FACULTY" || user.role === "INSTITUTE_ADMIN" || user.role === "PLATFORM_ADMIN";

    if (!isPrivileged && record.status !== "PUBLISHED") {
      throw new ResourceForbiddenError("This resource has not been published yet.");
    }

    if (record.content_scope === "PLATFORM") {
      return;
    }

    if (user.role === "PLATFORM_ADMIN") {
      return;
    }

    if (isPrivileged) {
      if (record.institution_id !== user.institutionId) {
        throw new ResourceForbiddenError("Cross-institution resource access denied.");
      }
      return;
    }

    // Student batch-access entitlement verification
    if (record.eligible_batch_ids.length > 0) {
      const studentBatches = await this.repository.getStudentActiveBatchIds(user.id);
      const hasBatchAccess = record.eligible_batch_ids.some((b) => studentBatches.includes(b));
      if (!hasBatchAccess) {
        throw new ResourceForbiddenError(
          "Access denied: You are not enrolled in an eligible batch for this resource.",
        );
      }
      return;
    }

    if (record.institution_id && record.institution_id !== user.institutionId) {
      throw new ResourceForbiddenError("Cross-institution resource access denied.");
    }
  }

  private toDto(r: ResourceRecord): ResourceMetadataDto {
    return {
      id: r.id,
      contentScope: r.content_scope,
      institutionId: r.institution_id,
      examVersionId: r.exam_version_id,
      examTrackCode: r.exam_track_code,
      syllabusNodeId: r.syllabus_node_id,
      syllabusNodeTitle: r.syllabus_node_title,
      title: r.title,
      description: r.description,
      resourceType: r.resource_type,
      readingContent: r.reading_content,
      languageCode: r.language_code,
      status: r.status,
      eligibleBatchIds: r.eligible_batch_ids,
      file: r.file
        ? {
            id: r.file.id,
            bucketId: r.file.bucket_id,
            storagePath: r.file.storage_path,
            fileName: r.file.file_name,
            mimeType: r.file.mime_type,
            fileSizeBytes: r.file.file_size_bytes,
          }
        : null,
      publishedAt: r.published_at,
      createdAt: r.created_at,
    };
  }
}

const ALLOWED_RESOURCE_MIME_TYPES = new Set([
  "application/pdf",
  "video/mp4",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "text/plain",
  "text/markdown",
]);

function sanitizeFileName(fileName: string): string {
  const base = fileName.replace(/[/\\]/g, "").replace(/\.\.+/g, ".").trim();
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "-");
  return cleaned || `resource-${Date.now()}.pdf`;
}

function resolveMimeType(mimeType?: string | null, fileName = ""): string {
  if (mimeType && mimeType !== "application/octet-stream") {
    return mimeType;
  }
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".mp4")) return "video/mp4";
  if (lower.endsWith(".md")) return "text/markdown";
  if (lower.endsWith(".txt")) return "text/plain";
  return mimeType || "application/pdf";
}
