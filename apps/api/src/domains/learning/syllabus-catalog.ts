import fs from "fs";
import path from "path";
import type { ExamTrackCode } from "@MedPrep/api-contracts";

export interface CatalogTopicMeta {
  topicId: string;
  examTrack: ExamTrackCode;
  subjectName: string;
  chapterId: string;
  chapterTitle: string;
  topicTitle: string;
}

export interface TrackCatalogStats {
  totalChapters: number;
  totalTopics: number;
  topicsPerChapter: Map<string, number>;
  chapterTitleById: Map<string, string>;
}

interface RawNeetJson {
  subjects?: Array<{
    id: string;
    name: string;
    units?: Array<{ unit_number: number; title: string; topics?: string[] }>;
    sections?: Array<{
      section_name: string;
      units?: Array<{ unit_number: number; title: string; topics?: string[] }>;
    }>;
  }>;
}

interface RawImatJson {
  subjects?: Array<{
    id: string;
    name: string;
    short_name?: string;
    sections?: Array<{
      id: string;
      name: string;
      topics?: Array<{ id: string; name: string }>;
    }>;
  }>;
}

class SyllabusCatalogIndex {
  private loaded = false;
  private topicById = new Map<string, CatalogTopicMeta>();
  private statsByTrack: Record<ExamTrackCode, TrackCatalogStats> = {
    NEET_UG: {
      totalChapters: 50,
      totalTopics: 0,
      topicsPerChapter: new Map(),
      chapterTitleById: new Map(),
    },
    IMAT: {
      totalChapters: 35,
      totalTopics: 0,
      topicsPerChapter: new Map(),
      chapterTitleById: new Map(),
    },
  };

  private findFile(filename: string): string | null {
    const candidates = [
      path.resolve(process.cwd(), "database/syllabus", filename),
      path.resolve(process.cwd(), "../../database/syllabus", filename),
      path.resolve(__dirname, "../../../../../database/syllabus", filename),
      path.resolve(__dirname, "../../../../database/syllabus", filename),
    ];
    for (const c of candidates) {
      if (fs.existsSync(c)) return c;
    }
    return null;
  }

  private addTopic(meta: CatalogTopicMeta): void {
    this.topicById.set(meta.topicId, meta);
    const stats = this.statsByTrack[meta.examTrack];
    stats.chapterTitleById.set(meta.chapterId, meta.chapterTitle);
    stats.topicsPerChapter.set(
      meta.chapterId,
      (stats.topicsPerChapter.get(meta.chapterId) || 0) + 1,
    );
    stats.totalTopics += 1;
  }

  private ensureLoaded(): void {
    if (this.loaded) return;
    this.loaded = true;

    const neetPath = this.findFile("neet_syllabus.json");
    if (neetPath) {
      try {
        const raw = JSON.parse(fs.readFileSync(neetPath, "utf8")) as RawNeetJson;
        let chapterCount = 0;
        const regUnit = (
          prefix: string,
          subjName: string,
          u: { unit_number: number; title: string; topics?: string[] },
        ) => {
          chapterCount += 1;
          const chapterId = `${prefix}-u${u.unit_number}`;
          (u.topics || []).forEach((tName, idx) => {
            this.addTopic({
              topicId: `${chapterId}-t${idx + 1}`,
              examTrack: "NEET_UG",
              subjectName: subjName,
              chapterId,
              chapterTitle: u.title,
              topicTitle: tName,
            });
          });
        };
        for (const subj of raw.subjects || []) {
          const prefix =
            subj.id === "physics"
              ? "neet-phys"
              : subj.id === "chemistry"
                ? "neet-chem"
                : "neet-bio";
          const displaySubj = subj.id === "biology" ? "Biology (Botany & Zoology)" : subj.name;
          for (const u of subj.units || []) regUnit(prefix, displaySubj, u);
          for (const sec of subj.sections || []) {
            for (const u of sec.units || []) regUnit(prefix, displaySubj, u);
          }
        }
        if (chapterCount > 0) this.statsByTrack.NEET_UG.totalChapters = chapterCount;
      } catch {
        // Keep safe defaults
      }
    }

    const imatPath = this.findFile("imat_syllabus.json");
    if (imatPath) {
      try {
        const raw = JSON.parse(fs.readFileSync(imatPath, "utf8")) as RawImatJson;
        let sectionCount = 0;
        for (const subj of raw.subjects || []) {
          const displaySubj = subj.short_name || subj.name;
          for (const sec of subj.sections || []) {
            sectionCount += 1;
            const chapterId = `imat-${subj.id}-${sec.id}`;
            for (const t of sec.topics || []) {
              this.addTopic({
                topicId: `imat-t-${t.id}`,
                examTrack: "IMAT",
                subjectName: displaySubj,
                chapterId,
                chapterTitle: sec.name,
                topicTitle: t.name,
              });
            }
          }
        }
        if (sectionCount > 0) this.statsByTrack.IMAT.totalChapters = sectionCount;
      } catch {
        // Keep safe defaults
      }
    }
  }

  lookupTopic(topicId: string): CatalogTopicMeta | null {
    this.ensureLoaded();
    return this.topicById.get(topicId) || null;
  }

  getTrackStats(track: ExamTrackCode): TrackCatalogStats {
    this.ensureLoaded();
    return this.statsByTrack[track];
  }
}

let sharedCatalog: SyllabusCatalogIndex | null = null;
export function getSyllabusCatalogIndex(): SyllabusCatalogIndex {
  if (!sharedCatalog) sharedCatalog = new SyllabusCatalogIndex();
  return sharedCatalog;
}
