import crypto from "crypto";
import { createSupabaseAdminClient, SupabaseClient } from "@MedPrep/database";
import { env, formatSupabaseErrorMessage, isSupabaseConfigured } from "../../config/env";

export const MAX_SIGNED_URL_TTL_SECONDS = 60;

export interface SignedUrlResult {
  signedUrl: string;
  expiresAt: string;
  expiresInSeconds: number;
}

export interface StorageClient {
  readonly provider: "supabase" | "local";

  uploadFile(
    bucketId: string,
    storagePath: string,
    content: Buffer,
    contentType: string,
  ): Promise<{ path: string }>;

  deleteFile(bucketId: string, storagePath: string): Promise<void>;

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
    bucketId?: string,
  ): { valid: boolean; reason?: "EXPIRED" | "INVALID_SIGNATURE" };
}

export class LocalSignedStorageClient implements StorageClient {
  public readonly provider = "local" as const;
  private readonly signingSecret: string;
  private readonly baseUrl: string;
  private readonly objects = new Map<string, { content: Buffer; contentType: string }>();

  constructor(
    signingSecret = env.STORAGE_SIGNING_SECRET,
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

  async uploadFile(
    bucketId: string,
    storagePath: string,
    content: Buffer,
    contentType: string,
  ): Promise<{ path: string }> {
    this.objects.set(`${bucketId}:${storagePath}`, { content, contentType });
    return { path: storagePath };
  }

  async deleteFile(bucketId: string, storagePath: string): Promise<void> {
    this.objects.delete(`${bucketId}:${storagePath}`);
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
  public readonly provider = "supabase" as const;
  private client: SupabaseClient<Record<string, unknown>>;

  constructor() {
    this.client = createSupabaseAdminClient(
      env.SUPABASE_URL,
      env.SUPABASE_SERVICE_ROLE_KEY,
    ) as unknown as SupabaseClient<Record<string, unknown>>;
  }

  async uploadFile(
    bucketId: string,
    storagePath: string,
    content: Buffer,
    contentType: string,
  ): Promise<{ path: string }> {
    const { data, error } = await this.client.storage
      .from(bucketId)
      .upload(storagePath, content, {
        contentType,
        upsert: false,
      });

    if (error || !data?.path) {
      throw new Error(
        formatSupabaseErrorMessage(error?.message || "Failed to upload file to Supabase Storage"),
      );
    }

    return { path: data.path };
  }

  async deleteFile(bucketId: string, storagePath: string): Promise<void> {
    const { error } = await this.client.storage.from(bucketId).remove([storagePath]);
    if (error) {
      throw new Error(formatSupabaseErrorMessage(error.message));
    }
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
      throw new Error(
        formatSupabaseErrorMessage(
          error?.message || "Failed to generate signed URL from Supabase Storage",
        ),
      );
    }

    return {
      signedUrl: data.signedUrl,
      expiresAt: new Date(nowMs + ttl * 1000).toISOString(),
      expiresInSeconds: ttl,
    };
  }

  verifySignedToken(
    _storagePath: string,
    _expiresEpochSeconds: number,
    _signature: string,
  ): { valid: boolean; reason?: "EXPIRED" | "INVALID_SIGNATURE" } {
    // Supabase Storage signed URLs are verified directly by Supabase Storage endpoints,
    // never by the local HMAC verifier.
    return { valid: false, reason: "INVALID_SIGNATURE" };
  }
}

let sharedStorageClient: StorageClient | null = null;

export function getStorageClient(): StorageClient {
  if (isSupabaseConfigured()) {
    return new SupabaseStorageClient();
  }

  if (!sharedStorageClient) {
    sharedStorageClient = new LocalSignedStorageClient();
  }
  return sharedStorageClient;
}
