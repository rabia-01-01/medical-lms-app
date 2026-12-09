import { describe, it, expect, beforeEach } from "vitest";
import { ResourcesService, ResourceForbiddenError } from "../resources.service";
import { InMemoryResourcesRepository } from "../resources.repository";
import {
  LocalSignedStorageClient,
  MAX_SIGNED_URL_TTL_SECONDS,
} from "../../../infrastructure/storage";
import { AuthenticatedUser } from "../../../middleware/authenticate";

describe("ResourcesService — Batch Access Entitlement & Signed URL Security", () => {
  let repository: InMemoryResourcesRepository;
  let storage: LocalSignedStorageClient;
  let service: ResourcesService;

  const batchAStudent: AuthenticatedUser = {
    id: "usr-batch-a-student",
    role: "STUDENT",
    institutionId: "inst-apex-medical",
    email: "batcha@medprep.app",
  };

  const batchBStudent: AuthenticatedUser = {
    id: "usr-batch-b-student",
    role: "STUDENT",
    institutionId: "inst-apex-medical",
    email: "batchb@medprep.app",
  };

  const facultyUser: AuthenticatedUser = {
    id: "usr-faculty-apex",
    role: "FACULTY",
    institutionId: "inst-apex-medical",
    email: "faculty@apex.edu",
  };

  beforeEach(() => {
    repository = new InMemoryResourcesRepository();
    storage = new LocalSignedStorageClient("test-secret-key");
    service = new ResourcesService(repository, storage);
  });

  it("blocks Batch A student from accessing Batch B institutional resource", async () => {
    const batchAList = await service.listResources(batchAStudent, { examTrack: "NEET_UG" });
    expect(batchAList.some((r) => r.id === "res-neet-batch-b-only")).toBe(false);

    await expect(
      service.getResourceWithSignedAccess(batchAStudent, "res-neet-batch-b-only"),
    ).rejects.toThrow(ResourceForbiddenError);
  });

  it("allows Batch B student to access Batch B institutional resource", async () => {
    const batchBList = await service.listResources(batchBStudent, { examTrack: "NEET_UG" });
    expect(batchBList.some((r) => r.id === "res-neet-batch-b-only")).toBe(true);

    const result = await service.getResourceWithSignedAccess(
      batchBStudent,
      "res-neet-batch-b-only",
    );
    expect(result.resource.id).toBe("res-neet-batch-b-only");
    expect(result.access.watermark.viewerId).toBe(batchBStudent.id);
  });

  it("keeps NEET-UG and IMAT resource catalogs separated", async () => {
    const neetResources = await service.listResources(batchAStudent, { examTrack: "NEET_UG" });
    const imatResources = await service.listResources(batchAStudent, { examTrack: "IMAT" });

    expect(neetResources.every((r) => r.examTrackCode === "NEET_UG")).toBe(true);
    expect(imatResources.every((r) => r.examTrackCode === "IMAT")).toBe(true);
  });

  it("clamps signed URL lifetime strictly to <= 60 seconds and rejects expired tokens", async () => {
    const issuedAtMs = 1_700_000_000_000;
    const { access } = await service.getResourceWithSignedAccess(
      batchAStudent,
      "res-neet-bio-notes-01",
      3600, // Attempt to request 1 hour; service must clamp to 60s
      issuedAtMs,
    );

    expect(access.expiresInSeconds).toBeLessThanOrEqual(MAX_SIGNED_URL_TTL_SECONDS);

    const parsedUrl = new URL(access.signedUrl);
    const storagePath = parsedUrl.searchParams.get("path")!;
    const expiresEpoch = Number(parsedUrl.searchParams.get("expires")!);
    const sig = parsedUrl.searchParams.get("sig")!;

    // Valid at +30s
    expect(
      service.verifySignedUrlAccess(storagePath, expiresEpoch, sig, issuedAtMs + 30_000),
    ).toEqual({ valid: true });

    // Expired at +61s -> must throw ResourceForbiddenError (HTTP 403)
    expect(() =>
      service.verifySignedUrlAccess(storagePath, expiresEpoch, sig, issuedAtMs + 61_000),
    ).toThrow(ResourceForbiddenError);

    // Tampered signature -> must throw ResourceForbiddenError (HTTP 403)
    expect(() =>
      service.verifySignedUrlAccess(storagePath, expiresEpoch, "tampered-sig", issuedAtMs + 10_000),
    ).toThrow(ResourceForbiddenError);
  });

  it("enforces DRAFT -> PUBLISHED workflow and forbids student resource creation", async () => {
    await expect(
      service.createResource(batchAStudent, {
        title: "Unauthorized Note",
        resourceType: "NOTE",
        examVersionId: "ver-neet-2026",
        contentScope: "PLATFORM",
        languageCode: "en",
      }),
    ).rejects.toThrow(ResourceForbiddenError);

    const draft = await service.createResource(facultyUser, {
      title: "Apex Batch A Physics Electrostatics",
      resourceType: "PDF",
      examVersionId: "ver-neet-2026",
      contentScope: "INSTITUTION",
      batchIds: ["batch-neet-alpha"],
      fileName: "electrostatics.pdf",
      languageCode: "en",
    });
    expect(draft.status).toBe("DRAFT");

    // Unpublished DRAFT cannot be accessed by student
    await expect(service.getResourceWithSignedAccess(batchAStudent, draft.id)).rejects.toThrow(
      ResourceForbiddenError,
    );

    // Faculty publishes resource
    const published = await service.publishResource(facultyUser, draft.id);
    expect(published.status).toBe("PUBLISHED");

    // Batch A student can now access, Batch B still blocked
    const allowed = await service.getResourceWithSignedAccess(batchAStudent, draft.id);
    expect(allowed.resource.id).toBe(draft.id);

    await expect(service.getResourceWithSignedAccess(batchBStudent, draft.id)).rejects.toThrow(
      ResourceForbiddenError,
    );
  });

  it("publishes platform image/PDF uploads immediately, lists newest-first, and serves previewDataUrl to students", async () => {
    const adminUser: AuthenticatedUser = {
      id: "usr-demo-admin",
      role: "PLATFORM_ADMIN",
      institutionId: null,
      email: "admin@medprep.app",
    };

    const uploaded = await service.createResource(adminUser, {
      title: "Cell Cycle Diagram",
      resourceType: "DPP",
      examVersionId: "ver-imat-2026",
      examTrackCode: "IMAT",
      contentScope: "PLATFORM",
      fileName: "cell-cycle.jpeg",
      mimeType: "application/octet-stream",
      fileSizeBytes: 1024,
      fileContentBase64: "ZmFrZS1qcGVnLWJ5dGVz",
      publishImmediately: true,
      languageCode: "en",
    });

    expect(uploaded.status).toBe("PUBLISHED");
    expect(uploaded.examTrackCode).toBe("IMAT");

    const studentVisible = await service.listResources(batchAStudent, { examTrack: "IMAT" });
    expect(studentVisible[0].id).toBe(uploaded.id);

    const signed = await service.getResourceWithSignedAccess(batchAStudent, uploaded.id);
    expect(signed.resource.file?.mimeType).toBe("image/jpeg");
    expect(signed.resource.file?.previewDataUrl).toBe(
      "data:image/jpeg;base64,ZmFrZS1qcGVnLWJ5dGVz",
    );
  });
});
