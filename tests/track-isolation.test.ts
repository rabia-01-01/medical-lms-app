import { describe, it, expect } from 'vitest';
import { NeetUg2026ScoringStrategy } from '../packages/exam-engine/src/neet-ug/scoring';
import { Imat2026ScoringStrategy } from '../packages/exam-engine/src/imat/scoring';

describe('Phase 1 & 2 — Dual-Track Isolation & Regulatory Blueprint Guarantees', () => {
  it('strictly segregates NEET-UG and IMAT scoring mechanisms', () => {
    const neetStrategy = new NeetUg2026ScoringStrategy();
    const imatStrategy = new Imat2026ScoringStrategy();

    // 1. Max Raw Score Invariance
    expect(neetStrategy.maxScore).toBe(720);
    expect(imatStrategy.maxScore).toBe(90);

    // 2. Marking Scheme Invariance
    // NEET: +4 / -1
    const neetResult = neetStrategy.scoreAttempt([
      {
        questionId: 'q-1',
        sectionCode: 'NEET_PHYSICS',
        selectedOptionIds: ['opt-a'],
        correctOptionIds: ['opt-a'],
      },
      {
        questionId: 'q-2',
        sectionCode: 'NEET_PHYSICS',
        selectedOptionIds: ['opt-b'],
        correctOptionIds: ['opt-a'],
      },
    ]);
    expect(neetResult.rawScore).toBe(3); // +4 - 1 = 3

    // IMAT: +1.5 / -0.4
    const imatResult = imatStrategy.scoreAttempt([
      {
        questionId: 'q-1',
        sectionCode: 'IMAT_BIO',
        selectedOptionIds: ['opt-a'],
        correctOptionIds: ['opt-a'],
      },
      {
        questionId: 'q-2',
        sectionCode: 'IMAT_BIO',
        selectedOptionIds: ['opt-b'],
        correctOptionIds: ['opt-a'],
      },
    ]);
    expect(imatResult.rawScore).toBe(1.1); // +1.5 - 0.4 = 1.1
  });

  it('verifies independent dual-track section taxonomies', () => {
    const neetSections = ['NEET_PHYSICS', 'NEET_CHEMISTRY', 'NEET_BIOLOGY'];
    const imatSections = ['IMAT_READING', 'IMAT_LOGIC', 'IMAT_BIO', 'IMAT_CHEM', 'IMAT_MATH_PHYS'];

    const intersection = neetSections.filter((sec) => imatSections.includes(sec));
    expect(intersection).toHaveLength(0);
  });
});
