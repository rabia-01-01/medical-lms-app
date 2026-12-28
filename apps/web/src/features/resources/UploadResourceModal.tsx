import React, { useState } from "react";
import type { ExamTrackCode, ResourceMetadataDto, ResourceType } from "@MedPrep/api-contracts";
import { NEET_SYLLABUS_PACKAGE, IMAT_SYLLABUS_PACKAGE } from "../curriculum/syllabusData";
import { apiClient } from "../../shared/api/client";
import { X, Upload, FileText, CheckCircle2, AlertCircle } from "lucide-react";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

function inferMimeType(file: File): string {
  if (file.type && file.type !== "application/octet-stream") {
    return file.type;
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".mp4")) return "video/mp4";
  if (lower.endsWith(".md")) return "text/markdown";
  if (lower.endsWith(".txt")) return "text/plain";
  return "application/pdf";
}

interface UploadResourceModalProps {
  defaultTrack: ExamTrackCode;
  defaultNodeId?: string;
  defaultNodeTitle?: string;
  onSuccess: (created: ResourceMetadataDto) => void;
  onClose: () => void;
}

export const UploadResourceModal: React.FC<UploadResourceModalProps> = ({
  defaultTrack,
  defaultNodeId = "",
  defaultNodeTitle = "",
  onSuccess,
  onClose,
}) => {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [examTrack, setExamTrack] = useState<ExamTrackCode>(defaultTrack);
  const [resourceType, setResourceType] = useState<ResourceType>(defaultNodeId ? "NOTE" : "PDF");
  const [selectedUnitId, setSelectedUnitId] = useState(defaultNodeId);
  const [readingContent, setReadingContent] = useState("");
  const [publishImmediately, setPublishImmediately] = useState(true);

  const [fileName, setFileName] = useState<string>("");
  const [mimeType, setMimeType] = useState<string>("application/pdf");
  const [fileSizeBytes, setFileSizeBytes] = useState<number>(0);
  const [fileContentBase64, setFileContentBase64] = useState<string | null>(null);

  const [isReadingFile, setIsReadingFile] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const syllabusPkg = examTrack === "NEET_UG" ? NEET_SYLLABUS_PACKAGE : IMAT_SYLLABUS_PACKAGE;
  const availableUnits = syllabusPkg.subjects.flatMap((s) =>
    s.units.flatMap((u) => [
      { id: u.id, label: `Chapter: ${s.shortName} — ${u.title}` },
      ...u.topics.map((t) => ({
        id: t.id,
        label: `Topic: ${s.shortName} — ${u.title} -> ${t.name}`,
      })),
    ]),
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg(null);
    if (file.size > MAX_UPLOAD_BYTES) {
      setErrorMsg("File exceeds the 10 MB maximum upload limit. Please select a smaller document.");
      return;
    }

    const detectedMime = inferMimeType(file);
    setFileName(file.name);
    setMimeType(detectedMime);
    setFileSizeBytes(file.size);
    setFileContentBase64(null);

    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " "));
    }

    if (detectedMime.startsWith("image/") && resourceType === "PDF") {
      setResourceType("IMAGE");
    } else if (detectedMime.startsWith("video/")) {
      setResourceType("VIDEO");
    }

    setIsReadingFile(true);

    if (
      detectedMime.startsWith("text/") ||
      file.name.endsWith(".md") ||
      file.name.endsWith(".txt")
    ) {
      const textReader = new FileReader();
      textReader.onload = () => {
        if (typeof textReader.result === "string") {
          setReadingContent(textReader.result.slice(0, 12000));
        }
      };
      textReader.readAsText(file);
    }

    const dataReader = new FileReader();
    dataReader.onload = () => {
      if (typeof dataReader.result === "string") {
        const base64 = dataReader.result.split(",")[1] || null;
        setFileContentBase64(base64);
      }
      setIsReadingFile(false);
    };
    dataReader.onerror = () => {
      setErrorMsg("Failed to read the selected file from disk.");
      setIsReadingFile(false);
    };
    dataReader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (isReadingFile) {
      setErrorMsg("Please wait a moment while the file finishes loading.");
      return;
    }

    if (title.trim().length < 3) {
      setErrorMsg("Please enter a title of at least 3 characters.");
      return;
    }

    setIsSubmitting(true);
    try {
      const matchedUnit = availableUnits.find((u) => u.id === selectedUnitId);
      const created = await apiClient.createResource({
        title: title.trim(),
        description: description.trim() || null,
        resourceType,
        examVersionId: examTrack === "IMAT" ? "ver-imat-2026" : "ver-neet-2026",
        examTrackCode: examTrack,
        syllabusNodeId: selectedUnitId || null,
        syllabusNodeTitle: matchedUnit ? matchedUnit.label : defaultNodeTitle || null,
        contentScope: "PLATFORM",
        readingContent: readingContent.trim() || null,
        fileName: fileName || `${title.trim().toLowerCase().replace(/\s+/g, "-")}.pdf`,
        mimeType,
        fileSizeBytes: fileSizeBytes || 256000,
        fileContentBase64,
        publishImmediately,
        languageCode: "en",
      });
      onSuccess(created);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to upload document.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-resource-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Upload className="h-5 w-5 text-emerald-400" />
            <h2 id="upload-resource-title" className="text-base font-black">
              Upload Learning Resource Document
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upload modal"
            className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {errorMsg}
            </div>
          )}

          {/* File Picker */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Select Document File (PDF, Notes, DPP, Video)
            </label>
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-5 bg-slate-50 hover:bg-slate-100 cursor-pointer transition-colors">
              <FileText className="h-7 w-7 text-slate-400 mb-2" />
              <span className="text-xs font-bold text-slate-700">
                {fileName ? `Selected: ${fileName}` : "Click to choose a file from your device"}
              </span>
              <span className="text-[11px] text-slate-500 mt-0.5">
                {fileSizeBytes > 0
                  ? `${(fileSizeBytes / 1024).toFixed(1)} KB • ${mimeType}`
                  : "Supports PDF, TXT, Markdown, MP4, Images"}
              </span>
              <input
                type="file"
                accept=".pdf,.txt,.md,.mp4,.png,.jpg,.jpeg,.webp"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Examination Track
              </label>
              <select
                value={examTrack}
                onChange={(e) => {
                  setExamTrack(e.target.value as ExamTrackCode);
                  setSelectedUnitId("");
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
              >
                <option value="NEET_UG">NEET-UG (India)</option>
                <option value="IMAT">IMAT (Italy / EU)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Resource Category
              </label>
              <select
                value={resourceType}
                onChange={(e) => setResourceType(e.target.value as ResourceType)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
              >
                <option value="PDF">PDF Document</option>
                <option value="NOTE">Study Notes</option>
                <option value="DPP">Daily Practice Problems (DPP)</option>
                <option value="PYQ">Previous Year Paper (PYQ)</option>
                <option value="IMAGE">Diagram / Image</option>
                <option value="VIDEO">Recorded Lecture (Video)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Document Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Organic Reaction Mechanisms High-Yield Summary"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Map to Chapter / Topic (Optional)
            </label>
            <select
              value={selectedUnitId}
              onChange={(e) => setSelectedUnitId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
            >
              <option value="">-- General / Track-Wide --</option>
              {availableUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short academic summary of what this resource covers..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Notes / Reading Preview (Displayed inside watermarked viewer)
            </label>
            <textarea
              rows={3}
              value={readingContent}
              onChange={(e) => setReadingContent(e.target.value)}
              placeholder="Paste summary notes or key exam takeaways..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 cursor-pointer">
            <input
              type="checkbox"
              checked={publishImmediately}
              onChange={(e) => setPublishImmediately(e.target.checked)}
              className="h-4 w-4 text-emerald-600 rounded"
            />
            <div className="text-xs">
              <span className="font-bold text-emerald-950 block">
                Publish immediately to {examTrack} students
              </span>
              <span className="text-[11px] text-emerald-800">
                Uncheck to save in DRAFT status for faculty review before release.
              </span>
            </div>
          </label>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isReadingFile}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {isReadingFile
                ? "Reading File..."
                : isSubmitting
                  ? "Uploading..."
                  : publishImmediately
                    ? "Upload & Publish"
                    : "Save Draft"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
