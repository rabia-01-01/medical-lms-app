import type {
  AssessmentSummaryDto,
  AssessmentAttemptDto,
  AssessmentResultDto,
  AssessmentQuestionSolutionDto,
  SectionScoreBreakdownDto,
  ExamTrackCode,
} from "@MedPrep/api-contracts";

export interface FallbackQuestion {
  id: string;
  questionVersionId: string;
  sectionCode: string;
  syllabusNodeId?: string | null;
  syllabusNodeTitle?: string | null;
  questionNumber: number;
  stem: string;
  options: Array<{ id: string; optionKey: string; text: string }>;
  correctOptionIds: string[];
  explanation: string;
}

export interface FallbackAssessment extends AssessmentSummaryDto {
  questions: FallbackQuestion[];
}

export const FALLBACK_ASSESSMENTS: FallbackAssessment[] = [
  {
    id: "assmt-neet-practice-01",
    title: "NEET-UG 2026 Mini Mock — Core Sciences",
    description:
      "Mixed high-yield evaluation covering Physics, Chemistry, and Biology strictly aligned with NTA 4-option MCQ and +4/-1 scoring standards.",
    examTrack: "NEET_UG",
    examYear: 2026,
    assessmentType: "FULL_MOCK",
    questionCount: 6,
    durationMinutes: 15,
    maxMarks: 24,
    optionCount: 4,
    markingSummary: "+4 Correct / -1 Incorrect / 0 Unanswered",
    sections: ["NEET_PHYSICS", "NEET_CHEMISTRY", "NEET_BIOLOGY"],
    questions: [
      {
        id: "q-neet-1",
        questionVersionId: "qv-neet-1",
        sectionCode: "NEET_PHYSICS",
        questionNumber: 1,
        stem: "A thin spherical shell of radius R carries a uniform surface charge Q. What is the magnitude of the electric field at distance r = R/2 from the center?",
        options: [
          { id: "q-neet-1-a", optionKey: "A", text: "Zero" },
          { id: "q-neet-1-b", optionKey: "B", text: "Q / (4πε₀R²)" },
          { id: "q-neet-1-c", optionKey: "C", text: "Q / (πε₀R²)" },
          { id: "q-neet-1-d", optionKey: "D", text: "Q / (8πε₀R²)" },
        ],
        correctOptionIds: ["q-neet-1-a"],
        explanation:
          "By Gauss's law, a spherical Gaussian surface of radius r < R encloses zero net charge (q_enc = 0), so the electric field everywhere inside a uniformly charged spherical shell is zero.",
      },
      {
        id: "q-neet-2",
        questionVersionId: "qv-neet-2",
        sectionCode: "NEET_PHYSICS",
        questionNumber: 2,
        stem: "In Young's double-slit experiment, if the separation between the coherent slits is halved and the distance to the screen is doubled, the fringe width becomes:",
        options: [
          { id: "q-neet-2-a", optionKey: "A", text: "Unchanged" },
          { id: "q-neet-2-b", optionKey: "B", text: "Doubled" },
          { id: "q-neet-2-c", optionKey: "C", text: "Four times" },
          { id: "q-neet-2-d", optionKey: "D", text: "One-fourth" },
        ],
        correctOptionIds: ["q-neet-2-c"],
        explanation:
          "Fringe width β = λD/d. When D' = 2D and d' = d/2, β' = λ(2D)/(d/2) = 4(λD/d) = 4β.",
      },
      {
        id: "q-neet-3",
        questionVersionId: "qv-neet-3",
        sectionCode: "NEET_CHEMISTRY",
        questionNumber: 3,
        stem: "According to VSEPR theory, which of the following molecules has a T-shaped geometry?",
        options: [
          { id: "q-neet-3-a", optionKey: "A", text: "BF₃" },
          { id: "q-neet-3-b", optionKey: "B", text: "ClF₃" },
          { id: "q-neet-3-c", optionKey: "C", text: "NH₃" },
          { id: "q-neet-3-d", optionKey: "D", text: "SF₄" },
        ],
        correctOptionIds: ["q-neet-3-b"],
        explanation:
          "ClF₃ has 3 bond pairs and 2 lone pairs on the central Cl atom (sp³d hybridization). Both lone pairs occupy equatorial positions, yielding a T-shaped molecular geometry.",
      },
      {
        id: "q-neet-4",
        questionVersionId: "qv-neet-4",
        sectionCode: "NEET_CHEMISTRY",
        questionNumber: 4,
        stem: "Which thermodynamic condition guarantees spontaneity of a chemical process at all temperatures?",
        options: [
          { id: "q-neet-4-a", optionKey: "A", text: "ΔH > 0 and ΔS < 0" },
          { id: "q-neet-4-b", optionKey: "B", text: "ΔH < 0 and ΔS < 0" },
          { id: "q-neet-4-c", optionKey: "C", text: "ΔH < 0 and ΔS > 0" },
          { id: "q-neet-4-d", optionKey: "D", text: "ΔH > 0 and ΔS > 0" },
        ],
        correctOptionIds: ["q-neet-4-c"],
        explanation:
          "From ΔG = ΔH - TΔS, when ΔH < 0 and ΔS > 0, ΔG remains negative at every temperature T > 0, so the process is always spontaneous.",
      },
      {
        id: "q-neet-5",
        questionVersionId: "qv-neet-5",
        sectionCode: "NEET_BIOLOGY",
        questionNumber: 5,
        stem: "During Meiosis I, the enzyme recombinase mediates crossing over between non-sister chromatids of homologous chromosomes during which substage?",
        options: [
          { id: "q-neet-5-a", optionKey: "A", text: "Leptotene" },
          { id: "q-neet-5-b", optionKey: "B", text: "Zygotene" },
          { id: "q-neet-5-c", optionKey: "C", text: "Pachytene" },
          { id: "q-neet-5-d", optionKey: "D", text: "Diplotene" },
        ],
        correctOptionIds: ["q-neet-5-c"],
        explanation:
          "Synapsis occurs in Zygotene, recombination nodules appear and crossing over mediated by recombinase occurs in Pachytene, and chiasmata become visible in Diplotene.",
      },
      {
        id: "q-neet-6",
        questionVersionId: "qv-neet-6",
        sectionCode: "NEET_BIOLOGY",
        questionNumber: 6,
        stem: "In the lac operon of Escherichia coli, binding of allolactose to the repressor protein results in:",
        options: [
          {
            id: "q-neet-6-a",
            optionKey: "A",
            text: "Activation of RNA polymerase transcription of lacZ, lacY, and lacA",
          },
          {
            id: "q-neet-6-b",
            optionKey: "B",
            text: "Stronger binding of repressor to the operator",
          },
          { id: "q-neet-6-c", optionKey: "C", text: "Termination of lacI mRNA translation" },
          {
            id: "q-neet-6-d",
            optionKey: "D",
            text: "Inhibition of β-galactosidase enzyme activity",
          },
        ],
        correctOptionIds: ["q-neet-6-a"],
        explanation:
          "Allolactose acts as an inducer by binding the lac repressor so it cannot bind the operator, allowing RNA polymerase to transcribe the structural genes.",
      },
    ],
  },
  {
    id: "assmt-neet-bio-01",
    title: "NEET-UG Biology: Cell Biology & Genetics Drill",
    description:
      "Focused NCERT Class 11 & 12 Biology topic drill testing cell cycle checkpoints, Mendelian ratios, and molecular inheritance.",
    examTrack: "NEET_UG",
    examYear: 2026,
    assessmentType: "TOPIC_PRACTICE",
    questionCount: 2,
    durationMinutes: 10,
    maxMarks: 8,
    optionCount: 4,
    markingSummary: "+4 Correct / -1 Incorrect / 0 Unanswered",
    sections: ["NEET_BIOLOGY"],
    questions: [
      {
        id: "q-neet-bio-1",
        questionVersionId: "qv-neet-bio-1",
        sectionCode: "NEET_BIOLOGY",
        questionNumber: 1,
        stem: "If a diploid cell has 2n = 16 chromosomes at G1 phase, how many chromosomes and chromatids are present immediately after S phase?",
        options: [
          { id: "q-nb-1-a", optionKey: "A", text: "16 chromosomes, 16 chromatids" },
          { id: "q-nb-1-b", optionKey: "B", text: "16 chromosomes, 32 chromatids" },
          { id: "q-nb-1-c", optionKey: "C", text: "32 chromosomes, 32 chromatids" },
          { id: "q-nb-1-d", optionKey: "D", text: "32 chromosomes, 64 chromatids" },
        ],
        correctOptionIds: ["q-nb-1-b"],
        explanation:
          "During S phase, DNA content doubles (2C to 4C), producing two sister chromatids per chromosome, while the chromosome count stays 16.",
      },
      {
        id: "q-neet-bio-2",
        questionVersionId: "qv-neet-bio-2",
        sectionCode: "NEET_BIOLOGY",
        questionNumber: 2,
        stem: "Which human genetic disorder is caused by substitution of glutamic acid by valine at the 6th position of the beta-globin chain of hemoglobin?",
        options: [
          { id: "q-nb-2-a", optionKey: "A", text: "Phenylketonuria" },
          { id: "q-nb-2-b", optionKey: "B", text: "Beta-thalassemia" },
          { id: "q-nb-2-c", optionKey: "C", text: "Sickle-cell anaemia" },
          { id: "q-nb-2-d", optionKey: "D", text: "Haemophilia A" },
        ],
        correctOptionIds: ["q-nb-2-c"],
        explanation:
          "Sickle-cell anaemia arises from a point mutation substituting Glutamic acid with Valine at position 6 of the beta-globin polypeptide.",
      },
    ],
  },
  {
    id: "assmt-imat-sim-01",
    title: "IMAT 2026/27 Official Format Mini Simulation",
    description:
      "Strict MUR Decree No. 1005 assessment covering all 5 discrete sections: Reading Skills, Logical Reasoning, Biology, Chemistry, and Physics & Mathematics with 5-option MCQs.",
    examTrack: "IMAT",
    examYear: 2026,
    assessmentType: "FULL_MOCK",
    questionCount: 5,
    durationMinutes: 15,
    maxMarks: 7.5,
    optionCount: 5,
    markingSummary: "+1.5 Correct / -0.4 Incorrect / 0 Unanswered",
    sections: ["IMAT_READING", "IMAT_LOGIC", "IMAT_BIO", "IMAT_CHEM", "IMAT_MATH_PHYS"],
    questions: [
      {
        id: "q-imat-1",
        questionVersionId: "qv-imat-1",
        sectionCode: "IMAT_READING",
        questionNumber: 1,
        stem: "Which international treaty established the European Coal and Steel Community in 1951, laying the institutional foundation for the modern European Union?",
        options: [
          { id: "q-im-1-a", optionKey: "A", text: "Treaty of Maastricht" },
          { id: "q-im-1-b", optionKey: "B", text: "Treaty of Paris" },
          { id: "q-im-1-c", optionKey: "C", text: "Treaty of Lisbon" },
          { id: "q-im-1-d", optionKey: "D", text: "Treaty of Nice" },
          { id: "q-im-1-e", optionKey: "E", text: "Schengen Agreement" },
        ],
        correctOptionIds: ["q-im-1-b"],
        explanation:
          "The Treaty of Paris (1951) created the European Coal and Steel Community (ECSC) among six founding countries.",
      },
      {
        id: "q-imat-2",
        questionVersionId: "qv-imat-2",
        sectionCode: "IMAT_LOGIC",
        questionNumber: 2,
        stem: "City hospitals reported a 20% rise in bicycle-accident admissions after new protected bike lanes opened. Therefore, protected bike lanes make cycling more dangerous. Which of the following, if true, most weakens this argument?",
        options: [
          {
            id: "q-im-2-a",
            optionKey: "A",
            text: "Helmets are not legally mandatory for adult cyclists in the city.",
          },
          {
            id: "q-im-2-b",
            optionKey: "B",
            text: "The total number of cycling trips in the city tripled after the lanes opened.",
          },
          {
            id: "q-im-2-c",
            optionKey: "C",
            text: "Pedestrian footpaths adjacent to the lanes were repaved last year.",
          },
          {
            id: "q-im-2-d",
            optionKey: "D",
            text: "Car traffic speed increased on parallel arterial highways.",
          },
          {
            id: "q-im-2-e",
            optionKey: "E",
            text: "Hospital emergency rooms expanded their orthopedic staffing.",
          },
        ],
        correctOptionIds: ["q-im-2-b"],
        explanation:
          "If cycling volume tripled (+200%) while raw admissions rose only 20%, the accident rate per trip actually dropped sharply.",
      },
      {
        id: "q-imat-3",
        questionVersionId: "qv-imat-3",
        sectionCode: "IMAT_BIO",
        questionNumber: 3,
        stem: "During aerobic respiration in a eukaryotic cell, where does the Krebs (citric acid) cycle take place and which high-energy coenzymes are directly reduced by it?",
        options: [
          { id: "q-im-3-a", optionKey: "A", text: "Cytosol; NADPH and ATP" },
          { id: "q-im-3-b", optionKey: "B", text: "Intermembrane space; NADH only" },
          { id: "q-im-3-c", optionKey: "C", text: "Mitochondrial matrix; NAD+ and FAD" },
          { id: "q-im-3-d", optionKey: "D", text: "Inner mitochondrial membrane; FAD only" },
          { id: "q-im-3-e", optionKey: "E", text: "Outer mitochondrial membrane; NADP+ and FAD" },
        ],
        correctOptionIds: ["q-im-3-c"],
        explanation:
          "In eukaryotes, Krebs cycle enzymes reside in the mitochondrial matrix and reduce NAD+ to NADH and FAD to FADH2.",
      },
      {
        id: "q-imat-4",
        questionVersionId: "qv-imat-4",
        sectionCode: "IMAT_CHEM",
        questionNumber: 4,
        stem: "What is the pH of a 0.005 M aqueous solution of H₂SO₄ assuming complete dissociation of both protons at 25°C?",
        options: [
          { id: "q-im-4-a", optionKey: "A", text: "1.0" },
          { id: "q-im-4-b", optionKey: "B", text: "2.0" },
          { id: "q-im-4-c", optionKey: "C", text: "2.3" },
          { id: "q-im-4-d", optionKey: "D", text: "3.0" },
          { id: "q-im-4-e", optionKey: "E", text: "0.5" },
        ],
        correctOptionIds: ["q-im-4-b"],
        explanation:
          "Complete dissociation of diprotic 0.005 M H₂SO₄ yields [H⁺] = 2 × 0.005 = 0.01 M = 10⁻² M, so pH = 2.0.",
      },
      {
        id: "q-imat-5",
        questionVersionId: "qv-imat-5",
        sectionCode: "IMAT_MATH_PHYS",
        questionNumber: 5,
        stem: "A fair six-sided die is rolled twice. What is the probability that the sum of the two outcomes is equal to 8?",
        options: [
          { id: "q-im-5-a", optionKey: "A", text: "1 / 6" },
          { id: "q-im-5-b", optionKey: "B", text: "5 / 36" },
          { id: "q-im-5-c", optionKey: "C", text: "1 / 9" },
          { id: "q-im-5-d", optionKey: "D", text: "7 / 36" },
          { id: "q-im-5-e", optionKey: "E", text: "1 / 12" },
        ],
        correctOptionIds: ["q-im-5-b"],
        explanation:
          "Total outcomes = 36. Pairs summing to 8 are (2,6), (3,5), (4,4), (5,3), (6,2) — 5 favorable outcomes -> P = 5/36.",
      },
    ],
  },
];

export function scoreFallbackAttempt(
  attempt: AssessmentAttemptDto,
  answersMap: Record<string, string[]>,
  availableAssessments: FallbackAssessment[] = FALLBACK_ASSESSMENTS,
): AssessmentResultDto {
  const assessment = availableAssessments.find((a) => a.id === attempt.assessmentId);
  if (!assessment) {
    throw new Error(`Assessment not found: ${attempt.assessmentId}`);
  }

  const isImat: ExamTrackCode = assessment.examTrack;
  const correctMarks = isImat === "IMAT" ? 1.5 : 4;
  const incorrectMarks = isImat === "IMAT" ? -0.4 : -1;

  let rawScore = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;

  const sectionBreakdown: Record<string, SectionScoreBreakdownDto> = {};
  const solutions: AssessmentQuestionSolutionDto[] = assessment.questions.map((q) => {
    if (!sectionBreakdown[q.sectionCode]) {
      sectionBreakdown[q.sectionCode] = {
        sectionCode: q.sectionCode,
        correctCount: 0,
        incorrectCount: 0,
        unansweredCount: 0,
        score: 0,
        maxScore: 0,
      };
    }

    const sec = sectionBreakdown[q.sectionCode];
    sec.maxScore = Number((sec.maxScore + correctMarks).toFixed(2));

    const selected = answersMap[q.questionVersionId] || [];
    const isUnanswered = selected.length === 0;
    const isCorrect =
      !isUnanswered && selected.length === 1 && q.correctOptionIds.includes(selected[0]);

    let marksAwarded = 0;
    if (isUnanswered) {
      unansweredCount++;
      sec.unansweredCount++;
    } else if (isCorrect) {
      marksAwarded = correctMarks;
      correctCount++;
      sec.correctCount++;
    } else {
      marksAwarded = incorrectMarks;
      incorrectCount++;
      sec.incorrectCount++;
    }

    rawScore = Number((rawScore + marksAwarded).toFixed(2));
    sec.score = Number((sec.score + marksAwarded).toFixed(2));

    return {
      questionVersionId: q.questionVersionId,
      sectionCode: q.sectionCode,
      syllabusNodeId: q.syllabusNodeId ?? null,
      syllabusNodeTitle: q.syllabusNodeTitle ?? null,
      questionNumber: q.questionNumber,
      stem: q.stem,
      options: q.options,
      selectedOptionIds: selected,
      correctOptionIds: q.correctOptionIds,
      isCorrect,
      isUnanswered,
      marksAwarded,
      explanation: q.explanation,
    };
  });

  const maxPossibleScore = Number((assessment.questions.length * correctMarks).toFixed(2));
  const attempted = correctCount + incorrectCount;
  const accuracyPercentage =
    attempted > 0 ? Number(((correctCount / attempted) * 100).toFixed(1)) : 0;
  const percentage =
    maxPossibleScore > 0 ? Number(((rawScore / maxPossibleScore) * 100).toFixed(1)) : 0;

  return {
    attemptId: attempt.attemptId,
    assessmentId: assessment.id,
    title: assessment.title,
    examTrack: assessment.examTrack,
    examYear: assessment.examYear,
    rawScore,
    maxPossibleScore,
    percentage,
    accuracyPercentage,
    correctCount,
    incorrectCount,
    unansweredCount,
    scoringPolicyVersion: isImat === "IMAT" ? "IMAT_STANDARD_2026_27" : "NEET_UG_STANDARD_2026",
    submittedAt: new Date().toISOString(),
    sectionBreakdown,
    solutions,
  };
}
