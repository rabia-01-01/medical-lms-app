import type {
  AIDraftGenerateInput,
  AIDraftReviewItemDto,
  QuestionContainerDto,
} from "@MedPrep/api-contracts";

const now = new Date().toISOString();

export const SEED_QUESTIONS_FALLBACK: QuestionContainerDto[] = [
  {
    id: "q-seed-neet-01",
    contentScope: "PLATFORM",
    institutionId: null,
    currentVersionId: "qv-seed-neet-01",
    versionsCount: 1,
    createdBy: "usr-demo-faculty",
    createdAt: now,
    currentVersion: {
      id: "qv-seed-neet-01",
      questionId: "q-seed-neet-01",
      versionNumber: 1,
      examTrack: "NEET_UG",
      examVersionId: "ver-neet-2026",
      sectionCode: "NEET_PHYSICS",
      syllabusNodeId: "neet-physics-u4",
      syllabusNodeTitle: "Work, Energy and Power",
      questionType: "SINGLE_SELECT_MCQ",
      questionText:
        "A body of mass 2 kg moves under a conservative force such that its velocity increases from 2 m/s to 4 m/s. What is the net work done on the body?",
      difficulty: "EASY",
      options: [
        { id: "opt-n1-a", optionKey: "A", optionText: "4 J", displayOrder: 1, isCorrect: false },
        { id: "opt-n1-b", optionKey: "B", optionText: "12 J", displayOrder: 2, isCorrect: true },
        { id: "opt-n1-c", optionKey: "C", optionText: "16 J", displayOrder: 3, isCorrect: false },
        { id: "opt-n1-d", optionKey: "D", optionText: "8 J", displayOrder: 4, isCorrect: false },
      ],
      correctOptionKey: "B",
      explanation:
        "By the Work-Energy Theorem, W_net = ΔK = 1/2 m(v² - u²) = 1/2 × 2 × (16 - 4) = 12 J.",
      sourceReference: "NCERT Class 11 Physics Ch. 6",
      diagramDataUrl: null,
      diagramAltText: null,
      reviewStatus: "PUBLISHED",
      reviewComments: "Verified against NTA answer key.",
      createdBy: "usr-demo-faculty",
      reviewedBy: "usr-demo-admin",
      approvedAt: now,
      createdAt: now,
    },
  },
  {
    id: "q-seed-imat-01",
    contentScope: "PLATFORM",
    institutionId: null,
    currentVersionId: "qv-seed-imat-01",
    versionsCount: 1,
    createdBy: "usr-demo-faculty",
    createdAt: now,
    currentVersion: {
      id: "qv-seed-imat-01",
      questionId: "q-seed-imat-01",
      versionNumber: 1,
      examTrack: "IMAT",
      examVersionId: "ver-imat-2026",
      sectionCode: "IMAT_BIO",
      syllabusNodeId: "imat-biology-cell_biology",
      syllabusNodeTitle: "Cell biology",
      questionType: "SINGLE_SELECT_MCQ",
      questionText:
        "Which cellular organelle contains hydrolytic enzymes active at acidic pH (~4.8) maintained by an ATP-dependent proton pump in its membrane?",
      difficulty: "MEDIUM",
      options: [
        {
          id: "opt-i1-a",
          optionKey: "A",
          optionText: "Peroxisome",
          displayOrder: 1,
          isCorrect: false,
        },
        {
          id: "opt-i1-b",
          optionKey: "B",
          optionText: "Smooth endoplasmic reticulum",
          displayOrder: 2,
          isCorrect: false,
        },
        {
          id: "opt-i1-c",
          optionKey: "C",
          optionText: "Lysosome",
          displayOrder: 3,
          isCorrect: true,
        },
        {
          id: "opt-i1-d",
          optionKey: "D",
          optionText: "Mitochondrial matrix",
          displayOrder: 4,
          isCorrect: false,
        },
        {
          id: "opt-i1-e",
          optionKey: "E",
          optionText: "Nucleolus",
          displayOrder: 5,
          isCorrect: false,
        },
      ],
      correctOptionKey: "C",
      explanation:
        "Lysosomes maintain an acidic lumen (pH ~4.5–5.0) via V-type H+-ATPase proton pumps to activate acid hydrolases.",
      sourceReference: "MUR Decree 1005 Attachment A — Cell Biology",
      diagramDataUrl: null,
      diagramAltText: null,
      reviewStatus: "IN_REVIEW",
      reviewComments: null,
      createdBy: "usr-demo-faculty",
      reviewedBy: null,
      approvedAt: null,
      createdAt: now,
    },
  },
];

export function generateFallbackAIDrafts(input: AIDraftGenerateInput): AIDraftReviewItemDto[] {
  const isNeet = input.examCode === "NEET_UG";
  const jobId = `job-${Date.now()}`;
  const createdAt = new Date().toISOString();

  return Array.from({ length: input.count }, (_, idx) => {
    const qNum = idx + 1;
    const baseOptions = isNeet
      ? [
          {
            optionKey: "A" as const,
            optionText: `Primary mechanism in ${input.topic} (distractor)`,
            isCorrect: false,
          },
          {
            optionKey: "B" as const,
            optionText: `Regulatory feedback equilibrium in ${input.topic}`,
            isCorrect: true,
          },
          {
            optionKey: "C" as const,
            optionText: `Inverse catalytic pathway in ${input.subject}`,
            isCorrect: false,
          },
          {
            optionKey: "D" as const,
            optionText: `No net effect under standard conditions`,
            isCorrect: false,
          },
        ]
      : [
          {
            optionKey: "A" as const,
            optionText: `Initial condition in ${input.topic}`,
            isCorrect: false,
          },
          {
            optionKey: "B" as const,
            optionText: `Validated mechanism for ${input.topic}`,
            isCorrect: true,
          },
          {
            optionKey: "C" as const,
            optionText: `Alternative hypothesis in ${input.subject}`,
            isCorrect: false,
          },
          { optionKey: "D" as const, optionText: `Negated premise assumption`, isCorrect: false },
          {
            optionKey: "E" as const,
            optionText: `None of the biological conditions listed`,
            isCorrect: false,
          },
        ];

    return {
      id: `rev-${Date.now()}-${qNum}`,
      generationJobId: jobId,
      examCode: input.examCode,
      subject: input.subject,
      topic: input.topic,
      reviewStatus: "PENDING",
      validationStatus: "PASSED",
      createdAt,
      draftPayload: {
        questionText: `[${input.examCode} AI Draft #${qNum}] Regarding ${input.topic} in ${input.subject} (${input.difficulty}): Which regulatory statement best matches official curriculum principles?`,
        difficulty: input.difficulty,
        subject: input.subject,
        topic: input.topic,
        options: baseOptions,
        correctOptionKey: "B",
        explanation: `Option B is correct according to ${isNeet ? "NTA / NCERT" : "Italian MUR Decree 1005"} guidelines on ${input.topic}. All distractors represent common conceptual misconceptions.`,
        sourceReference: isNeet ? "NCERT Reference Blueprint" : "MUR Attachment A Blueprint",
      },
    };
  });
}
