import React, { useEffect, useMemo, useState } from "react";
import type { ResourceMetadataDto, SignedUrlResponseDto } from "@MedPrep/api-contracts";
import {
  X,
  ShieldCheck,
  Clock,
  RefreshCw,
  FileText,
  Video,
  Image as ImageIcon,
  Lock,
  AlertTriangle,
  ExternalLink,
} from "lucide-react";

function dataUrlToBlobUrl(dataUrl: string): string | null {
  try {
    const [header, base64] = dataUrl.split(",");
    if (!base64) return null;
    const mimeMatch = header.match(/data:([^;]+);base64/i);
    const mime = mimeMatch ? mimeMatch[1] : "application/octet-stream";
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return URL.createObjectURL(new Blob([bytes], { type: mime }));
  } catch {
    return null;
  }
}

interface SecureResourceViewerProps {
  resource: ResourceMetadataDto;
  access: SignedUrlResponseDto;
  isRefreshing: boolean;
  onRefreshAccess: () => Promise<void>;
  onClose: () => void;
}

export const SecureResourceViewer: React.FC<SecureResourceViewerProps> = ({
  resource,
  access,
  isRefreshing,
  onRefreshAccess,
  onClose,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(() => {
    const diff = Math.floor((new Date(access.expiresAt).getTime() - Date.now()) / 1000);
    return Math.max(0, diff);
  });

  useEffect(() => {
    const updateRemaining = () => {
      const diff = Math.floor((new Date(access.expiresAt).getTime() - Date.now()) / 1000);
      setSecondsLeft(Math.max(0, diff));
    };

    updateRemaining();
    const timer = setInterval(updateRemaining, 1000);
    return () => clearInterval(timer);
  }, [access.expiresAt]);

  const isExpired = secondsLeft <= 0;
  const mime = resource.file?.mimeType || "";
  const previewDataUrl = resource.file?.previewDataUrl || null;
  const objectUrl = useMemo(
    () => (previewDataUrl ? dataUrlToBlobUrl(previewDataUrl) : null),
    [previewDataUrl],
  );

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  const isSupabaseSignedUrl = access.signedUrl.includes(".supabase.co/storage/");
  const mediaSrc = objectUrl || previewDataUrl || (isSupabaseSignedUrl ? access.signedUrl : null);
  const isImage = mime.startsWith("image/") || resource.resourceType === "IMAGE";
  const isPdf =
    mime === "application/pdf" || (resource.file?.fileName || "").toLowerCase().endsWith(".pdf");
  const isVideo = resource.resourceType === "VIDEO" || mime.startsWith("video/");

  const watermarkText = `${access.watermark.viewerId} • ${access.watermark.viewerEmail} • ${access.watermark.issuedAt.slice(0, 19)}Z`;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="secure-resource-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Top Security Bar */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0 text-emerald-400">
              {isVideo ? (
                <Video className="h-5 w-5" />
              ) : isImage ? (
                <ImageIcon className="h-5 w-5" />
              ) : (
                <FileText className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-400 uppercase tracking-wider">
                <ShieldCheck className="h-3.5 w-3.5" />
                Protected Delivery &bull; {resource.examTrackCode}
              </div>
              <h2 id="secure-resource-title" className="text-base font-bold text-white truncate">
                {resource.title}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Signed URL TTL Indicator */}
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                isExpired
                  ? "bg-red-500/20 text-red-200 border-red-400/40"
                  : secondsLeft <= 15
                    ? "bg-amber-500/20 text-amber-200 border-amber-400/40"
                    : "bg-emerald-500/20 text-emerald-200 border-emerald-400/40"
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {isExpired ? "Signed URL Expired" : `TTL: ${secondsLeft}s`}
            </div>

            <button
              type="button"
              onClick={onRefreshAccess}
              disabled={isRefreshing}
              title="Request fresh 60s signed URL"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white/10 hover:bg-white/20 text-white transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
              Renew Link
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close resource viewer"
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Content Viewport with Dynamic Watermark */}
        <div className="relative flex-1 overflow-y-auto p-6 bg-slate-100 select-none">
          {/* Repeating Dynamic Watermark Overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed sm:absolute inset-0 z-10 overflow-hidden opacity-[0.09] flex flex-col justify-around items-center"
          >
            {[0, 1, 2, 3].map((row) => (
              <div
                key={row}
                className="-rotate-12 whitespace-nowrap text-xs font-black tracking-widest text-slate-900"
              >
                {watermarkText} &nbsp;&bull;&nbsp; {watermarkText}
              </div>
            ))}
          </div>

          {isExpired ? (
            <div className="relative z-20 bg-white rounded-2xl border border-red-200 p-10 text-center max-w-lg mx-auto my-8 shadow-xs">
              <div className="h-12 w-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-3">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-black text-slate-900">
                Short-Lived Signed URL Expired (403)
              </h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                For copyright and institutional protection, resource URLs automatically expire after{" "}
                {access.expiresInSeconds} seconds. Renew access below to continue studying.
              </p>
              <button
                type="button"
                onClick={onRefreshAccess}
                disabled={isRefreshing}
                className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 transition-colors"
              >
                <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
                Generate Fresh 60s Signed Access
              </button>
            </div>
          ) : (
            <div className="relative z-20 space-y-5">
              {/* Resource Metadata Card */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-md text-xs font-black bg-purple-50 text-purple-800 border border-purple-200">
                      {resource.resourceType}
                    </span>
                    {resource.syllabusNodeTitle && (
                      <span className="text-xs font-semibold text-slate-600">
                        Unit: {resource.syllabusNodeTitle}
                      </span>
                    )}
                  </div>
                  {resource.file && (
                    <span className="text-xs text-slate-500 font-mono">
                      {resource.file.fileName} (
                      {(resource.file.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB)
                    </span>
                  )}
                </div>

                {resource.description && (
                  <p className="text-sm text-slate-700 leading-relaxed">{resource.description}</p>
                )}
              </div>

              {/* Media Stage */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 text-emerald-600" />
                    Watermarked Document Preview
                  </span>
                  <span className="text-[11px] font-mono text-slate-400 truncate max-w-xs">
                    {mime || "application/pdf"}
                  </span>
                </div>

                {/* Uploaded Image Preview */}
                {isImage && mediaSrc ? (
                  <div className="bg-slate-900/5 rounded-xl p-4 border border-slate-200 flex justify-center">
                    <img
                      src={mediaSrc}
                      alt={resource.title}
                      className="max-w-full max-h-[60vh] rounded-lg shadow-xs object-contain"
                    />
                  </div>
                ) : null}

                {/* Uploaded PDF Preview */}
                {isPdf && mediaSrc ? (
                  <div className="space-y-3">
                    <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                      <iframe
                        src={mediaSrc}
                        title={resource.title}
                        className="w-full h-[60vh] bg-white"
                      />
                    </div>
                    <div className="flex justify-end">
                      <a
                        href={mediaSrc}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 transition-colors"
                      >
                        Open PDF in Full Tab
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                ) : null}

                {/* Video Player (Uploaded Binary or Authorized Stream) */}
                {isVideo ? (
                  mediaSrc ? (
                    <div className="bg-black rounded-xl overflow-hidden border border-slate-800">
                      <video
                        src={mediaSrc}
                        controls
                        controlsList="nodownload"
                        className="w-full max-h-[60vh]"
                      />
                    </div>
                  ) : (
                    <div className="bg-slate-900 rounded-xl p-6 text-center text-slate-200">
                      <Video className="h-10 w-10 text-blue-400 mx-auto mb-2" />
                      <div className="text-sm font-bold text-white">
                        Authorized Stream Ready ({resource.file?.fileName})
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        Streaming via protected short-lived signed URL (TTL: {secondsLeft}s
                        remaining).
                      </p>
                    </div>
                  )
                ) : null}

                {/* Any other uploaded binary file */}
                {mediaSrc && !isImage && !isPdf && !isVideo ? (
                  <div className="p-6 text-center bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                    <p className="text-xs text-slate-700 font-semibold">
                      Authorized document ready ({resource.file?.fileName}).
                    </p>
                    <a
                      href={mediaSrc}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 transition-colors"
                    >
                      Open Document
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                ) : null}

                {/* Text / Study Notes Content */}
                {resource.readingContent && (
                  <div className="whitespace-pre-line text-sm text-slate-800 leading-relaxed font-medium bg-slate-50 p-5 rounded-xl border border-slate-200">
                    {resource.readingContent}
                  </div>
                )}

                {/* Fallback when resource has neither inline binary nor text notes */}
                {!mediaSrc && !resource.readingContent && !isVideo && (
                  <div className="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <div className="font-semibold text-slate-700">
                      Document authorized via signed URL ({resource.file?.fileName}).
                    </div>
                    {resource.id.startsWith("res-upload-") && (
                      <p className="text-[11px] text-amber-700">
                        Binary preview data is unavailable for this legacy entry. Please re-upload
                        the document to cache a viewable preview.
                      </p>
                    )}
                  </div>
                )}

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-500 flex items-center justify-between gap-2">
                  <span className="truncate">Signed Endpoint: {access.signedUrl}</span>
                  <span className="shrink-0 font-bold text-emerald-700">
                    {isSupabaseSignedUrl ? "Supabase Signed URL" : "HMAC Verified"}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Watermark Notice */}
        <div className="px-6 py-3 bg-white border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>
            Licensed to <strong className="text-slate-700">{access.watermark.viewerEmail}</strong> (
            {access.watermark.viewerId})
          </span>
          <span>Unauthorized redistribution is tracked and prohibited.</span>
        </div>
      </div>
    </div>
  );
};
