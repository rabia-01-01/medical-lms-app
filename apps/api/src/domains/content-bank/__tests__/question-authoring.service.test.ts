import { describe, it, expect, beforeEach } from "vitest";
import {
  QuestionAuthoringService,
  QuestionBankForbiddenError,
  QuestionBankValidationError,
} from "../question-authoring.service";
import { InMemoryQuestionAuthoringRepository } from "../question-authoring.repository";
import { AuthenticatedUser } from "../../../middleware/authenticate";

describe("QuestionAuthoringService — Immutable Versioning, Option Rules & Key Security", () => {
  let service: QuestionAuthoringService;

  const facultyUser: AuthenticatedUser = {
    id: "usr-fac-apex",
    role: "FACULTY",
    institutionId: "inst-apex-medical",
    email: "fac@apex.edu",
  };

  const otherInstFaculty: AuthenticatedUser = {
    id: "usr-fac-other",
    role: "FACULTY",
    institutionId: "inst-other-college",
    email: "fac@other.edu",
  };

  const studentUser: AuthenticatedUser = {
    id: "usr-stu-01",
    role: "STUDENT",
    institutionId: "inst-apex-medical",
    email: "student@apex.edu",
  };

  beforeEach(() => {
    service = new QuestionAuthoringService(new InMemoryQuestionAuthoringRepository());
  });

  it("enforces 4 options for NEET-UG and 5 options for IMAT", async () => {
    const validNeet = await service.createQuestion(facultyUser, {
      examTrack: "NEET_UG",
      examVersionId: "ver-neet-2026",
      sectionCode: "NEET_CHEMISTRY",
      questionType: "SINGLE_SELECT_MCQ",
      questionText: "What is the hybridization of the central Xenon atom in XeF4?",
      difficulty: "MEDIUM",
      options: [
        { optionKey: "A", optionText: "sp3" },
        { optionKey: "B", optionText: "sp3d" },
        { optionKey: "C", optionText: "sp3d2" },
        { optionKey: "D", optionText: "dsp2" },
      ],
      correctOptionKey: "C",
      explanation: "XeF4 has 4 bond pairs and 2 lone pairs giving steric number 6 -> sp3d2.",
      contentScope: "INSTITUTION",
    });

    expect(validNeet.currentVersion.options).toHaveLength(4);
    expect(validNeet.currentVersion.correctOptionKey).toBe("C");

    // Reject 4 options on IMAT
    await expect(
      service.createQuestion(facultyUser, {
        examTrack: "IMAT",
        examVersionId: "ver-imat-2026",
        sectionCode: "IMAT_BIO",
        questionType: "SINGLE_SELECT_MCQ",
        questionText: "Which organelle synthesizes ATP via oxidative phosphorylation?",
        difficulty: "EASY",
        options: [
          { optionKey: "A", optionText: "Ribosome" },
          { optionKey: "B", optionText: "Mitochondrion" },
          { optionKey: "C", optionText: "Lysosome" },
          { optionKey: "D", optionText: "Peroxisome" },
        ],
        correctOptionKey: "B",
        explanation: "Mitochondria host the electron transport chain and ATP synthase.",
        contentScope: "INSTITUTION",
      }),
    ).rejects.toThrow(QuestionBankValidationError);
  });

  it("preserves historical versions immutably when authoring v2 revisions", async () => {
    const created = await service.createQuestion(facultyUser, {
      examTrack: "IMAT",
      examVersionId: "ver-imat-2026",
      sectionCode: "IMAT_CHEM",
      questionType: "SINGLE_SELECT_MCQ",
      questionText: "What is the conjugate base of H2SO4 in aqueous solution?",
      difficulty: "EASY",
      options: [
        { optionKey: "A", optionText: "SO4^2-" },
        { optionKey: "B", optionText: "HSO4^-" },
        { optionKey: "C", optionText: "H3O+" },
        { optionKey: "D", optionText: "OH-" },
        { optionKey: "E", optionText: "H2SO3" },
      ],
      correctOptionKey: "B",
      explanation: "Removing one proton (H+) from H2SO4 produces its conjugate base HSO4^-.",
      contentScope: "INSTITUTION",
    });

    const v2 = await service.createNewVersion(facultyUser, created.id, {
      examTrack: "IMAT",
      examVersionId: "ver-imat-2026",
      sectionCode: "IMAT_CHEM",
      questionType: "SINGLE_SELECT_MCQ",
      questionText: "What is the conjugate base formed after first deprotonation of H2SO4?",
      difficulty: "MEDIUM",
      options: [
        { optionKey: "A", optionText: "SO4^2-" },
        { optionKey: "B", optionText: "HSO4^-" },
        { optionKey: "C", optionText: "H3O+" },
        { optionKey: "D", optionText: "OH-" },
        { optionKey: "E", optionText: "H3SO4+" },
      ],
      correctOptionKey: "B",
      explanation: "First dissociation removes a single proton to form the bisulfate ion HSO4^-.",
      contentScope: "INSTITUTION",
    });

    expect(v2.versionNumber).toBe(2);

    const history = await service.getQuestionVersions(facultyUser, created.id);
    expect(history).toHaveLength(2);
    expect(history.find((v) => v.versionNumber === 1)?.questionText).toContain(
      "conjugate base of H2SO4",
    );
    expect(history.find((v) => v.versionNumber === 2)?.questionText).toContain(
      "first deprotonation",
    );
  });

  it("blocks STUDENT role and cross-institution faculty from question bank operations", async () => {
    await expect(service.listQuestions(studentUser)).rejects.toThrow(QuestionBankForbiddenError);

    const created = await service.createQuestion(facultyUser, {
      examTrack: "NEET_UG",
      examVersionId: "ver-neet-2026",
      sectionCode: "NEET_PHYSICS",
      questionType: "SINGLE_SELECT_MCQ",
      questionText: "What is the SI unit of magnetic flux in electromagnetism?",
      difficulty: "EASY",
      options: [
        { optionKey: "A", optionText: "Tesla" },
        { optionKey: "B", optionText: "Weber" },
        { optionKey: "C", optionText: "Henry" },
        { optionKey: "D", optionText: "Farad" },
      ],
      correctOptionKey: "B",
      explanation: "Magnetic flux Φ = B·A is measured in Webers (Wb = T·m²).",
      contentScope: "INSTITUTION",
    });

    await expect(
      service.reviewQuestionVersion(otherInstFaculty, created.currentVersion.id, {
        decision: "APPROVE",
      }),
    ).rejects.toThrow(QuestionBankForbiddenError);

    const approved = await service.reviewQuestionVersion(facultyUser, created.currentVersion.id, {
      decision: "APPROVE",
    });
    expect(approved.reviewStatus).toBe("APPROVED");

    const published = await service.reviewQuestionVersion(facultyUser, created.currentVersion.id, {
      decision: "PUBLISH",
    });
    expect(published.reviewStatus).toBe("PUBLISHED");
  });
});
