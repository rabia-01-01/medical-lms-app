import crypto from "crypto";
import { createSupabaseAdminClient, SupabaseClient } from "@MedPrep/database";
import { env } from "../../config/env";

export const MAX_SIGNED_URL_TTL_SECONDS = 60;

export interface SignedUrlResult {
  signedUrl: string;
  expiresAt: string;
  expiresInSeconds: number;
}

export interface StorageClient {
  createSignedUrl(
    bucketId: string,
    storagePath: string,
    expiresInSeconds?: number,
    nowMs?: number,
  ): Promise<SignedUrlResult>;

  verifySignedToken(
    storagePath: string,
    expiresEpochSeconds: number,
    signature: string,
    nowMs?: number,
  ): { valid: boolean; reason?: "EXPIRED" | "INVALID_SIGNATURE" };
}

export class LocalSignedStorageClient implements StorageClient {
  private readonly signingSecret: string;
  private readonly baseUrl: string;

  constructor(
    signingSecret = process.env.STORAGE_SIGNING_SECRET || "medprep-local-storage-hmac-secret",
    baseUrl = `http://localhost:${env.PORT}/api/v1/resources/signed-download`,
  ) {
    this.signingSecret = signingSecret;
    this.baseUrl = baseUrl;
  }

  public clampTtl(requestedSeconds?: number): number {
    const ttl = requestedSeconds ?? MAX_SIGNED_URL_TTL_SECONDS;
    if (ttl <= 0) return 1;
    return Math.min(ttl, MAX_SIGNED_URL_TTL_SECONDS);
  }

  async createSignedUrl(
    bucketId: string,
    storagePath: string,
    expiresInSeconds = MAX_SIGNED_URL_TTL_SECONDS,
    nowMs = Date.now(),
  ): Promise<SignedUrlResult> {
    const ttl = this.clampTtl(expiresInSeconds);
    const expiresEpochSeconds = Math.floor(nowMs / 1000) + ttl;
    const signature = this.sign(bucketId, storagePath, expiresEpochSeconds);

    const params = new URLSearchParams({
      bucket: bucketId,
      path: storagePath,
      expires: String(expiresEpochSeconds),
      sig: signature,
    });

    return {
      signedUrl: `${this.baseUrl}?${params.toString()}`,
      expiresAt: new Date(expiresEpochSeconds * 1000).toISOString(),
      expiresInSeconds: ttl,
    };
  }

  verifySignedToken(
    storagePath: string,
    expiresEpochSeconds: number,
    signature: string,
    nowMs = Date.now(),
    bucketId = "resources",
  ): { valid: boolean; reason?: "EXPIRED" | "INVALID_SIGNATURE" } {
    const nowEpochSeconds = Math.floor(nowMs / 1000);
    if (nowEpochSeconds > expiresEpochSeconds) {
      return { valid: false, reason: "EXPIRED" };
    }

    const expected = this.sign(bucketId, storagePath, expiresEpochSeconds);
    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expected);

    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return { valid: false, reason: "INVALID_SIGNATURE" };
    }

    return { valid: true };
  }

  private sign(bucketId: string, storagePath: string, expiresEpochSeconds: number): string {
    return crypto
      .createHmac("sha256", this.signingSecret)
      .update(`${bucketId}:${storagePath}:${expiresEpochSeconds}`)
      .digest("hex");
  }
}

export class SupabaseStorageClient implements StorageClient {
  private client: SupabaseClient<Record<string, unknown>>;
  private fallbackVerifier = new LocalSignedStorageClient();

  constructor() {
    this.client = createSupabaseAdminClient(
      env.SUPABASE_URL,
      env.SUPABASE_SERVICE_ROLE_KEY,
    ) as unknown as SupabaseClient<Record<string, unknown>>;
  }

  async createSignedUrl(
    bucketId: string,
    storagePath: string,
    expiresInSeconds = MAX_SIGNED_URL_TTL_SECONDS,
    nowMs = Date.now(),
  ): Promise<SignedUrlResult> {
    const ttl = Math.min(Math.max(1, expiresInSeconds), MAX_SIGNED_URL_TTL_SECONDS);
    const { data, error } = await this.client.storage
      .from(bucketId)
      .createSignedUrl(storagePath, ttl);

    if (error || !data?.signedUrl) {
      throw new Error(error?.message || "Failed to generate signed URL from Supabase Storage");
    }

    return {
      signedUrl: data.signedUrl,
      expiresAt: new Date(nowMs + ttl * 1000).toISOString(),
      expiresInSeconds: ttl,
    };
  }

  verifySignedToken(
    storagePath: string,
    expiresEpochSeconds: number,
    signature: string,
    nowMs = Date.now(),
  ): { valid: boolean; reason?: "EXPIRED" | "INVALID_SIGNATURE" } {
    return this.fallbackVerifier.verifySignedToken(
      storagePath,
      expiresEpochSeconds,
      signature,
      nowMs,
    );
  }
}

let sharedStorageClient: StorageClient | null = null;

export function getStorageClient(): StorageClient {
  const isConfigured =
    Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY) &&
    process.env.SUPABASE_SERVICE_ROLE_KEY !== "dummy-service-role-key" &&
    process.env.NODE_ENV !== "test";

  if (isConfigured) {
    return new SupabaseStorageClient();
  }

  if (!sharedStorageClient) {
    sharedStorageClient = new LocalSignedStorageClient();
  }
  return sharedStorageClient;
}
