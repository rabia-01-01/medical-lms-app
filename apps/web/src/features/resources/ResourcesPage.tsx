import React, { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ResourceMetadataDto,
  ResourceType,
  SignedUrlResponseDto,
} from "@MedPrep/api-contracts";
import { useAuth } from "../../shared/context/AuthContext";
import { apiClient } from "../../shared/api/client";
import { SecureResourceViewer } from "./SecureResourceViewer";
import { UploadResourceModal } from "./UploadResourceModal";
import {
  FileText,
  Shield,
  Search,
  Video,
  BookOpen,
  ClipboardCheck,
  Filter,
  Lock,
  ExternalLink,
  Upload,
  CheckCircle2,
  Trash2,
} from "lucide-react";

const RESOURCE_FILTERS: Array<{ label: string; value: ResourceType | "ALL" }> = [
  { label: "All Resources", value: "ALL" },
  { label: "PDF Notes", value: "PDF" },
  { label: "Study Notes", value: "NOTE" },
  { label: "DPPs", value: "DPP" },
  { label: "Past Papers (PYQs)", value: "PYQ" },
  { label: "Images", value: "IMAGE" },
  { label: "Lectures (Video)", value: "VIDEO" },
];

export const ResourcesPage: React.FC = () => {
  const { activeTrack, availableTracks, setActiveTrack, canUploadResources, userRole } = useAuth();
  const track = activeTrack || "NEET_UG";
  const isNeet = track === "NEET_UG";
  const showTrackSwitcher = canUploadResources || availableTracks.length > 1;
  const queryClient = useQueryClient();

  const [selectedType, setSelectedType] = useState<ResourceType | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [uploadSuccessMsg, setUploadSuccessMsg] = useState<string | null>(null);

  const [activeViewer, setActiveViewer] = useState<{
    resource: ResourceMetadataDto;
    access: SignedUrlResponseDto;
  } | null>(null);
  const [loadingResourceId, setLoadingResourceId] = useState<string | null>(null);
  const [viewerError, setViewerError] = useState<string | null>(null);

  const {
    data: resources = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["resources", track, selectedType, userRole],
    queryFn: () =>
      apiClient.getResources({
        examTrack: track,
        resourceType: selectedType === "ALL" ? undefined : selectedType,
      }),
  });

  const filteredResources = useMemo(() => {
    if (!searchQuery.trim()) return resources;
    const q = searchQuery.toLowerCase();
    return resources.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        (r.description || "").toLowerCase().includes(q) ||
        (r.syllabusNodeTitle || "").toLowerCase().includes(q),
    );
  }, [resources, searchQuery]);

  const openResource = async (resourceId: string) => {
    setViewerError(null);
    setLoadingResourceId(resourceId);
    try {
      const result = await apiClient.getResourceSignedAccess(resourceId);
      setActiveViewer(result);
    } catch (err: unknown) {
      setViewerError(err instanceof Error ? err.message : "Failed to authorize resource access.");
    } finally {
      setLoadingResourceId(null);
    }
  };

  const handlePublishDraft = async (resourceId: string) => {
    setViewerError(null);
    setPublishingId(resourceId);
    try {
      await apiClient.publishResource(resourceId);
      queryClient.invalidateQueries({ queryKey: ["resources"] });
    } catch (err: unknown) {
      setViewerError(err instanceof Error ? err.message : "Failed to publish resource.");
    } finally {
      setPublishingId(null);
    }
  };

  const handleDeleteResource = async (resourceId: string, title: string) => {
    setViewerError(null);
    setDeletingId(resourceId);
    try {
      await apiClient.deleteResource(resourceId);
      setUploadSuccessMsg(`Deleted resource "${title}".`);
      queryClient.invalidateQueries({ queryKey: ["resources"] });
    } catch (err: unknown) {
      setViewerError(err instanceof Error ? err.message : "Failed to delete resource.");
    } finally {
      setDeletingId(null);
    }
  };

  const getTypeIcon = (type: ResourceType) => {
    switch (type) {
      case "VIDEO":
        return <Video className="h-5 w-5" />;
      case "DPP":
      case "PYQ":
        return <ClipboardCheck className="h-5 w-5" />;
      case "NOTE":
      case "BOOK_REFERENCE":
        return <BookOpen className="h-5 w-5" />;
      default:
        return <FileText className="h-5 w-5" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div
              className={`flex items-center gap-2 text-xs font-black uppercase tracking-wider mb-2 ${
                isNeet ? "text-emerald-700" : "text-blue-700"
              }`}
            >
              <Shield className="h-4 w-4" />
              Protected Learning Resources &bull; {track}
            </div>
            <h1 className="text-2xl font-black text-slate-900">
              {isNeet
                ? "NEET-UG High-Yield Notes, DPPs & Lectures"
                : "IMAT Preparation Modules, PYQs & Lectures"}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {isNeet
                ? "NCERT-aligned study materials, Daily Practice Problems (DPPs), and conceptual physics/chemistry/biology lectures delivered via short-lived signed URLs."
                : "MUR Decree 1005 study notes, CINECA logical reasoning past papers, and science lectures with watermark protection."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {showTrackSwitcher && (
              <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setActiveTrack("NEET_UG")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    isNeet
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  NEET-UG
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTrack("IMAT")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    !isNeet
                      ? "bg-blue-600 text-white shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  IMAT
                </button>
              </div>
            )}

            {canUploadResources && (
              <button
                type="button"
                onClick={() => setShowUploadModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition-colors shadow-xs"
              >
                <Upload className="h-4 w-4 text-emerald-400" />
                Upload Document
              </button>
            )}

            <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-600 flex items-center gap-2">
              <Lock className="h-4 w-4 text-emerald-600 shrink-0" />
              <div>
                <div className="font-bold text-slate-900">60s Signed URLs</div>
                <div className="text-[11px] text-slate-500">Dynamic watermarking active</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold text-slate-500 mr-1 flex items-center gap-1">
            <Filter className="h-3.5 w-3.5" /> Type:
          </span>
          {RESOURCE_FILTERS.map((filter) => {
            const active = selectedType === filter.value;
            return (
              <button
                key={filter.value}
                type="button"
                onClick={() => setSelectedType(filter.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  active
                    ? isNeet
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "bg-blue-600 text-white shadow-2xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>

        <div className="w-full lg:w-72">
          <div className="relative rounded-xl shadow-2xs">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
              <Search className="h-4 w-4" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes, DPPs, topics..."
              className="block w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-xs placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-slate-50 font-medium"
            />
          </div>
        </div>
      </div>

      {uploadSuccessMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            {uploadSuccessMsg}
          </span>
          <button
            type="button"
            onClick={() => setUploadSuccessMsg(null)}
            className="text-emerald-700 hover:text-emerald-950 font-bold"
          >
            Dismiss
          </button>
        </div>
      )}

      {viewerError && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
          {viewerError}
        </div>
      )}

      {/* Resource Cards */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-48 rounded-2xl bg-white border border-slate-200 p-5 animate-pulse"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center text-sm text-red-700">
          Failed to load resources: {error instanceof Error ? error.message : "Unknown error"}
        </div>
      ) : filteredResources.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-xs">
          <FileText className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-900">No Matching Resources Found</h3>
          <p className="text-xs text-slate-500 mt-1">
            {canUploadResources
              ? "Click 'Upload Document' above to add PDFs, notes, DPPs, or video lectures."
              : "Try clearing your search query or selecting 'All Resources'."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredResources.map((item) => {
            const isOpening = loadingResourceId === item.id;
            const isDraft = item.status !== "PUBLISHED";
            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-slate-300 hover:shadow-sm transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div
                      className={`h-10 w-10 rounded-xl flex items-center justify-center ${
                        isNeet ? "bg-emerald-50 text-emerald-700" : "bg-blue-50 text-blue-700"
                      }`}
                    >
                      {getTypeIcon(item.resourceType)}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                        {item.resourceType}
                      </span>
                      {isDraft ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-300">
                          {item.status}
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200">
                          {item.contentScope === "INSTITUTION" ? "Batch Gated" : "Track Core"}
                        </span>
                      )}
                    </div>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 leading-snug">{item.title}</h3>
                  {item.description && (
                    <p className="text-xs text-slate-600 mt-1.5 line-clamp-3 leading-relaxed">
                      {item.description}
                    </p>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
                  {item.syllabusNodeTitle && (
                    <div className="text-[11px] font-semibold text-slate-500 truncate">
                      Unit: <span className="text-slate-800">{item.syllabusNodeTitle}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isOpening}
                      onClick={() => openResource(item.id)}
                      className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white transition-colors shadow-2xs disabled:opacity-50 ${
                        isNeet
                          ? "bg-emerald-600 hover:bg-emerald-700"
                          : "bg-blue-600 hover:bg-blue-700"
                      }`}
                    >
                      {isOpening ? (
                        "Authorizing..."
                      ) : (
                        <>
                          Open Secure Viewer
                          <ExternalLink className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>

                    {isDraft && canUploadResources && (
                      <button
                        type="button"
                        disabled={publishingId === item.id}
                        onClick={() => handlePublishDraft(item.id)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white transition-colors shrink-0"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {publishingId === item.id ? "..." : "Publish"}
                      </button>
                    )}

                    {canUploadResources && (
                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() => handleDeleteResource(item.id, item.title)}
                        title="Delete resource"
                        aria-label={`Delete ${item.title}`}
                        className="p-2 rounded-xl text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors shrink-0 disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Secure PDF / Video Viewer Modal */}
      {activeViewer && (
        <SecureResourceViewer
          resource={activeViewer.resource}
          access={activeViewer.access}
          isRefreshing={loadingResourceId === activeViewer.resource.id}
          onRefreshAccess={() => openResource(activeViewer.resource.id)}
          onClose={() => setActiveViewer(null)}
        />
      )}

      {/* Faculty & Admin Document Upload Modal */}
      {showUploadModal && canUploadResources && (
        <UploadResourceModal
          defaultTrack={track}
          onSuccess={(created) => {
            setShowUploadModal(false);
            if (created.examTrackCode !== track) {
              setActiveTrack(created.examTrackCode);
            }
            if (selectedType !== "ALL" && selectedType !== created.resourceType) {
              setSelectedType("ALL");
            }
            if (searchQuery) {
              setSearchQuery("");
            }
            setUploadSuccessMsg(
              `"${created.title}" added to ${created.examTrackCode} (${created.status}).`,
            );
            queryClient.invalidateQueries({ queryKey: ["resources"] });
          }}
          onClose={() => setShowUploadModal(false)}
        />
      )}
    </div>
  );
};
