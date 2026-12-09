import neetRawData from "./data/neet_syllabus.json";
import imatRawData from "./data/imat_syllabus.json";

export interface SyllabusTopicItem {
  id: string;
  name: string;
  details?: string[];
  isHighYield?: boolean;
}

export interface SyllabusUnitOrSection {
  id: string;
  unitNumber?: number;
  sectionCode?: string;
  title: string;
  subCategory?: string; // e.g. "Physical Chemistry", "Physics", "Mathematics"
  topics: SyllabusTopicItem[];
  assessmentTypes?: string[];
}

export interface ExamSubjectView {
  id: string;
  code: string;
  name: string;
  shortName: string;
  questionCount: number;
  marks: number;
  weightagePercent: number;
  sourcePages: string;
  tagline: string;
  subCategories?: string[];
  units: SyllabusUnitOrSection[];
}

export interface ExamSyllabusPackage {
  examTrack: "NEET_UG" | "IMAT";
  title: string;
  authority: string;
  officialReference: string;
  academicSession: string;
  totalMarks: number;
  totalQuestions: number;
  durationMinutes: number;
  markingScheme: string;
  totalUnitsOrSections: number;
  subjects: ExamSubjectView[];
}

// ----------------------------------------------------
// 1. ADAPT NEET-UG 2026 OFFICIAL SYLLABUS
// ----------------------------------------------------
const rawNeet = neetRawData as {
  metadata: {
    title: string;
    exam: string;
    exam_year: number;
    academic_session: string;
    issuing_authority: string;
    syllabus_content_pages: string;
    official_reference_websites: string[];
    notes: string[];
  };
  subjects: Array<{
    id: string;
    name: string;
    unit_count: number;
    source_pages: string;
    units?: Array<{ unit_number: number; title: string; topics: string[] }>;
    sections?: Array<{
      section_id: string;
      section_name: string;
      units: Array<{ unit_number: number; title: string; topics: string[] }>;
    }>;
  }>;
};

// High yield units identified from historical NEET weightages
const HIGH_YIELD_NEET_UNITS = new Set([
  "Cell Structure and Function",
  "Genetics and Evolution",
  "Human Physiology",
  "Chemical Bonding and Molecular Structure",
  "Organic Chemistry: Some Basic Principles and Techniques",
  "Thermodynamics",
  "Equilibrium",
  "Current Electricity",
  "Optics",
  "Semiconductor Electronics",
]);

// Build NEET subjects
const neetPhysicsUnits: SyllabusUnitOrSection[] =
  rawNeet.subjects
    .find((s) => s.id === "physics")
    ?.units?.map((u) => ({
      id: `neet-phys-u${u.unit_number}`,
      unitNumber: u.unit_number,
      title: u.title,
      subCategory: u.unit_number <= 10 ? "Class 11 Physics" : "Class 12 Physics",
      topics: u.topics.map((t, idx) => ({
        id: `neet-phys-u${u.unit_number}-t${idx + 1}`,
        name: t,
        isHighYield: HIGH_YIELD_NEET_UNITS.has(u.title),
      })),
    })) || [];

const neetChemUnits: SyllabusUnitOrSection[] = [];
const neetChemSections = rawNeet.subjects.find((s) => s.id === "chemistry")?.sections || [];
neetChemSections.forEach((sec) => {
  sec.units.forEach((u) => {
    neetChemUnits.push({
      id: `neet-chem-u${u.unit_number}`,
      unitNumber: u.unit_number,
      title: u.title,
      subCategory: sec.section_name,
      topics: u.topics.map((t, idx) => ({
        id: `neet-chem-u${u.unit_number}-t${idx + 1}`,
        name: t,
        isHighYield: HIGH_YIELD_NEET_UNITS.has(u.title),
      })),
    });
  });
});

const neetBioUnits: SyllabusUnitOrSection[] =
  rawNeet.subjects
    .find((s) => s.id === "biology")
    ?.units?.map((u) => ({
      id: `neet-bio-u${u.unit_number}`,
      unitNumber: u.unit_number,
      title: u.title,
      subCategory: u.unit_number <= 5 ? "Class 11 Biology" : "Class 12 Biology",
      topics: u.topics.map((t, idx) => ({
        id: `neet-bio-u${u.unit_number}-t${idx + 1}`,
        name: t,
        isHighYield: HIGH_YIELD_NEET_UNITS.has(u.title),
      })),
    })) || [];

export const NEET_SYLLABUS_PACKAGE: ExamSyllabusPackage = {
  examTrack: "NEET_UG",
  title: rawNeet.metadata.title,
  authority: rawNeet.metadata.issuing_authority,
  officialReference: "NMC UGMEB & NTA NEET (UG) 2026 Core Reference Bulletin",
  academicSession: rawNeet.metadata.academic_session,
  totalMarks: 720,
  totalQuestions: 180,
  durationMinutes: 180,
  markingScheme: "+4 for Correct, -1 for Incorrect, 0 for Unanswered",
  totalUnitsOrSections: 50,
  subjects: [
    {
      id: "neet-biology",
      code: "NEET_BIOLOGY",
      name: "Biology (Botany & Zoology)",
      shortName: "Biology",
      questionCount: 90,
      marks: 360,
      weightagePercent: 50.0,
      sourcePages: "Pages 16-18",
      tagline:
        "10 Core Units covering Botany, Zoology, Genetics, Biotechnology, and Human Physiology.",
      subCategories: ["Class 11 Biology", "Class 12 Biology"],
      units: neetBioUnits,
    },
    {
      id: "neet-chemistry",
      code: "NEET_CHEMISTRY",
      name: "Chemistry",
      shortName: "Chemistry",
      questionCount: 45,
      marks: 180,
      weightagePercent: 25.0,
      sourcePages: "Pages 9-15",
      tagline:
        "20 Units across Physical, Inorganic, and Organic Chemistry with Practical Chemistry principles.",
      subCategories: ["Physical Chemistry", "Inorganic Chemistry", "Organic Chemistry"],
      units: neetChemUnits,
    },
    {
      id: "neet-physics",
      code: "NEET_PHYSICS",
      name: "Physics",
      shortName: "Physics",
      questionCount: 45,
      marks: 180,
      weightagePercent: 25.0,
      sourcePages: "Pages 4-8",
      tagline:
        "20 Units from Mechanics and Thermodynamics to Optics, Modern Physics, and Experimental Skills.",
      subCategories: ["Class 11 Physics", "Class 12 Physics"],
      units: neetPhysicsUnits,
    },
  ],
};

// ----------------------------------------------------
// 2. ADAPT IMAT 2026/27 OFFICIAL SYLLABUS
// ----------------------------------------------------
const rawImat = imatRawData as {
  metadata: {
    title: string;
    document_title: string;
    issuing_authority: string;
    document_label: string;
    source_pages: number;
    subjects_count: number;
  };
  exam_overview: {
    admission_programmes: Array<{ name: string; degree_class: string }>;
    language: string;
    required_capabilities: string[];
    preparation_basis: string;
    question_language: string;
  };
  subjects: Array<{
    id: string;
    number: number;
    name: string;
    short_name?: string;
    source_pages: number[];
    sections: Array<{
      id: string;
      name: string;
      topics: Array<{
        id: string;
        name: string;
        details?: string[];
      }>;
      text_types_used_for_assessment?: string[];
    }>;
  }>;
};

// Build IMAT 5 Discrete Examination Sections
const imatReadingSubj = rawImat.subjects.find((s) => s.id === "reading_skills_general_knowledge");
const imatLogicSubj = rawImat.subjects.find((s) => s.id === "logical_reasoning");
const imatBioSubj = rawImat.subjects.find((s) => s.id === "biology");
const imatChemSubj = rawImat.subjects.find((s) => s.id === "chemistry");
const imatMathSubj = rawImat.subjects.find((s) => s.id === "mathematics");
const imatPhysSubj = rawImat.subjects.find((s) => s.id === "physics");

function mapImatSections(
  subj: typeof imatBioSubj,
  subCategoryLabel?: string,
): SyllabusUnitOrSection[] {
  if (!subj) return [];
  return subj.sections.map((sec, idx) => ({
    id: `imat-${subj.id}-${sec.id}`,
    unitNumber: idx + 1,
    title: sec.name,
    subCategory: subCategoryLabel || subj.short_name || subj.name,
    assessmentTypes: sec.text_types_used_for_assessment,
    topics: sec.topics.map((t) => ({
      id: `imat-t-${t.id}`,
      name: t.name,
      details: t.details || [],
      isHighYield: true,
    })),
  }));
}

// Group Mathematics and Physics into the official joint IMAT Section
const imatPhysMathUnits: SyllabusUnitOrSection[] = [
  ...mapImatSections(imatPhysSubj, "Physics"),
  ...mapImatSections(imatMathSubj, "Mathematics"),
];

export const IMAT_SYLLABUS_PACKAGE: ExamSyllabusPackage = {
  examTrack: "IMAT",
  title: rawImat.metadata.title,
  authority: rawImat.metadata.issuing_authority,
  officialReference:
    "Italian Ministry of University and Research (MUR) Decree No. 1005 (Attachment A)",
  academicSession: "2026/2027",
  totalMarks: 90.0,
  totalQuestions: 60,
  durationMinutes: 100,
  markingScheme: "+1.5 for Correct, -0.4 for Incorrect, 0 for Unanswered",
  totalUnitsOrSections: 35,
  subjects: [
    {
      id: "imat-biology",
      code: "IMAT_BIO",
      name: "Biology",
      shortName: "Biology",
      questionCount: 23,
      marks: 34.5,
      weightagePercent: 38.3,
      sourcePages: "Pages 2-3",
      tagline:
        "9 Core Sections: Cell biology, bioenergetics, genetics, evolution, and human anatomy & physiology.",
      units: mapImatSections(imatBioSubj, "Biology"),
    },
    {
      id: "imat-chemistry",
      code: "IMAT_CHEM",
      name: "Chemistry",
      shortName: "Chemistry",
      questionCount: 15,
      marks: 22.5,
      weightagePercent: 25.0,
      sourcePages: "Pages 3-4",
      tagline:
        "13 Sections: Constitution of matter, atomic structure, bonding, stoichiometry, solutions, and organic chemistry.",
      units: mapImatSections(imatChemSubj, "Chemistry"),
    },
    {
      id: "imat-phys-math",
      code: "IMAT_MATH_PHYS",
      name: "Physics and Mathematics",
      shortName: "Physics & Math",
      questionCount: 13,
      marks: 19.5,
      weightagePercent: 21.7,
      sourcePages: "Page 4",
      tagline:
        "10 Combined Sections: Mechanics, fluids, thermodynamics, electromagnetism, algebra, functions, and probability.",
      subCategories: ["Physics", "Mathematics"],
      units: imatPhysMathUnits,
    },
    {
      id: "imat-logical-reasoning",
      code: "IMAT_LOGIC",
      name: "Logical Reasoning and Problems",
      shortName: "Logical Reasoning",
      questionCount: 5,
      marks: 7.5,
      weightagePercent: 8.3,
      sourcePages: "Page 1",
      tagline:
        "Critical thinking, argument completion, evaluating assumptions, and problem-solving reasoning.",
      units: mapImatSections(imatLogicSubj, "Logical Reasoning"),
    },
    {
      id: "imat-reading-knowledge",
      code: "IMAT_READING",
      name: "Reading Skills and General Knowledge",
      shortName: "Reading & Knowledge",
      questionCount: 4,
      marks: 6.0,
      weightagePercent: 6.7,
      sourcePages: "Page 1",
      tagline:
        "English reading comprehension (abstract vocabulary, inference) & general historical/institutional knowledge.",
      subCategories: ["Reading Comprehension", "General Knowledge"],
      units: mapImatSections(imatReadingSubj, "Reading & Knowledge"),
    },
  ],
};
