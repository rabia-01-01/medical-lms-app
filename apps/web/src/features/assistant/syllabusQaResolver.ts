import { NEET_SYLLABUS_PACKAGE, IMAT_SYLLABUS_PACKAGE } from "../curriculum/syllabusData";

interface IndexedUnit {
  subject: string;
  unitTitle: string;
  topics: string[];
  searchText: string;
}

const SYNONYM_MAP: Record<string, string[]> = {
  bone: ["skeletal", "skeleton", "locomotion", "joints", "human", "anatomy"],
  bones: ["skeletal", "skeleton", "locomotion", "joints", "human", "anatomy"],
  skeleton: ["skeletal", "locomotion", "movement", "bones"],
  heart: ["circulatory", "cardiac", "body fluids", "circulation", "anatomy"],
  blood: ["circulatory", "body fluids", "circulation", "haemoglobin"],
  brain: ["neural", "nervous", "coordination"],
  neuron: ["neural", "nervous", "control"],
  kidney: ["excretory", "nephron", "urine", "homeostasis"],
  lung: ["breathing", "respiration", "exchange of gases"],
  hormone: ["endocrine", "chemical coordination", "glands"],
  dna: ["molecular basis of inheritance", "genetics", "nucleic", "replication"],
  gene: ["genetics", "inheritance", "mendel", "chromosome"],
  chromosome: ["genetics", "inheritance", "cell division", "meiosis", "mitosis"],
  cell: ["cell", "organelles", "mitosis", "meiosis", "prokaryotic", "eukaryotic"],
  atp: ["bioenergetics", "respiration", "glycolysis", "mitochondria", "energy"],
  photosynthesis: ["photosynthesis", "chloroplast", "bioenergetics", "calvin"],
  ph: ["equilibrium", "acid", "base", "buffer", "solutions"],
  gas: ["ideal gas", "gases", "thermodynamics", "kinetic theory"],
  force: ["laws of motion", "newton", "mechanics", "kinematics"],
  current: ["current electricity", "ohm", "circuits", "resistance"],
  ohm: ["current electricity", "resistance", "circuits"],
  atom: ["structure of atom", "atomic", "bohr", "quantum", "orbitals"],
  bond: ["chemical bonding", "molecular", "hybridization", "covalent", "ionic"],
};

interface FactEntry {
  patterns: RegExp[];
  neetSubject: string;
  neetUnit: string;
  imatSubject: string;
  imatUnit: string;
  answer: (track: "NEET_UG" | "IMAT") => string;
  tips: string[];
}

const FACT_KNOWLEDGE: FactEntry[] = [
  {
    patterns: [
      /\b(how many|number of|total)\s+bones\b/i,
      /\bhuman\s+skeletal\b/i,
      /\baxial\s+skeleton\b/i,
    ],
    neetSubject: "Biology (Botany & Zoology)",
    neetUnit: "Human Physiology",
    imatSubject: "Biology",
    imatUnit: "Animal and human anatomy and physiology",
    answer: (track) =>
      `An adult human body has **206 bones** (newborns start with ~270 bones before fusion). They are organized into:\n` +
      `1. **Axial Skeleton (80 bones):** Skull & associated bones (29: 8 cranial, 14 facial, 6 ear ossicles, 1 hyoid), Vertebral column (26 adult bones), Sternum (1), Ribs (24 / 12 pairs).\n` +
      `2. **Appendicular Skeleton (126 bones):** Pectoral & pelvic girdles (6) + limbs (120: 30 per limb).\n` +
      (track === "NEET_UG"
        ? `NEET-UG Focus (NCERT Locomotion & Movement): memorize 22 cranial+facial skull bones vs 29 with ossicles/hyoid, true/false/floating ribs, and synovial joints.`
        : `IMAT Focus (Biology Anatomy & Physiology): link skeletal structure with sarcomere sliding filament mechanics (actin, myosin, ATP, Ca2+).`),
    tips: [
      "Remember 80 Axial + 126 Appendicular = 206 bones.",
      "12 pairs of ribs: pairs 1-7 true, 8-10 false, 11-12 floating.",
      "Review synovial joint subtypes for direct MCQ recall.",
    ],
  },
  {
    patterns: [/\b(how many|chambers)\b.*\bheart\b/i, /\bcardiac cycle\b/i],
    neetSubject: "Biology (Botany & Zoology)",
    neetUnit: "Human Physiology",
    imatSubject: "Biology",
    imatUnit: "Animal and human anatomy and physiology",
    answer: () =>
      `The human heart has **4 chambers** (2 atria + 2 ventricles) enabling complete double circulation. Normal cardiac cycle = **0.8 s** (~72 bpm), stroke volume ~70 mL, cardiac output ~5 L/min, initiated at the **SA node**.`,
    tips: [
      "ECG: P = atrial depolarization, QRS = ventricular depolarization, T = ventricular repolarization.",
      "Lub = AV valve closure; Dub = semilunar valve closure.",
    ],
  },
  {
    patterns: [/\buniversal\s+(donor|recipient)\b/i, /\bblood\s+group(s)?\b/i],
    neetSubject: "Biology (Botany & Zoology)",
    neetUnit: "Human Physiology",
    imatSubject: "Biology",
    imatUnit: "Genetics and inheritance",
    answer: () =>
      `**O-negative (O-)** is the universal RBC donor (no A/B/Rh antigens) and **AB-positive (AB+)** is the universal RBC recipient. Human RBCs live ~120 days; ABO alleles IA, IB show codominance over recessive i.`,
    tips: [
      "Match donor surface antigens against recipient plasma antibodies.",
      "Track Rh incompatibility in second Rh+ pregnancy.",
    ],
  },
  {
    patterns: [
      /\b(how many|number of)\s+chromosomes\b/i,
      /\bmitosis\s+vs\s+meiosis\b/i,
      /\bcell\s+cycle\b/i,
    ],
    neetSubject: "Biology (Botany & Zoology)",
    neetUnit: "Cell Structure and Function",
    imatSubject: "Biology",
    imatUnit: "Cell cycle, cell reproduction, cell division",
    answer: () =>
      `Human somatic cells have **46 chromosomes (2n = 23 pairs)**; gametes have **23 (n)**. DNA replicates in **S-phase** (2C -> 4C, chromosome count remains 2n). Mitosis yields 2 identical 2n cells; Meiosis yields 4 varied haploid (n) cells with crossing over in **Pachytene**.`,
    tips: [
      "Separate n (chromosome number) from C (DNA content) through M-phase.",
      "Crossing over occurs in Pachytene; chiasmata appear in Diplotene.",
    ],
  },
  {
    patterns: [/\bmitochondria\b/i, /\batp\b/i, /\bglycolysis\b/i, /\bcellular respiration\b/i],
    neetSubject: "Biology (Botany & Zoology)",
    neetUnit: "Plant Physiology",
    imatSubject: "Biology",
    imatUnit: "Bioenergetics",
    answer: () =>
      `**Mitochondria** produce ATP via oxidative phosphorylation (total ~36–38 ATP per glucose classically, or 30–32 modern yield). **Glycolysis** occurs in cytosol (net 2 ATP + 2 NADH); Krebs cycle runs in mitochondrial matrix; O2 is terminal electron acceptor at Complex IV.`,
    tips: [
      "Glycolysis is oxygen-independent in the cytoplasm.",
      "Substrate-level phosphorylation makes 4 gross / 2 net ATP in glycolysis.",
    ],
  },
  {
    patterns: [/\bphotosynthesis\b/i, /\bcalvin\s+cycle\b/i, /\bc3\s+(and|vs)\s+c4\b/i],
    neetSubject: "Biology (Botany & Zoology)",
    neetUnit: "Plant Physiology",
    imatSubject: "Biology",
    imatUnit: "Bioenergetics",
    answer: () =>
      `Photosynthesis: **6 CO2 + 12 H2O -> C6H12O6 + 6 H2O + 6 O2**. Thylakoid light reactions split H2O to evolve O2 + ATP + NADPH; Stroma **Calvin cycle** (RuBisCO) consumes 18 ATP + 12 NADPH per glucose. C4 plants (PEPcase + Kranz anatomy) suppress photorespiration.`,
    tips: ["O2 comes from photolysis of water, not CO2.", "1 glucose = 6 Calvin cycle turns."],
  },
  {
    patterns: [
      /\bdna\b/i,
      /\brna\b/i,
      /\bcentral dogma\b/i,
      /\btranscription\b/i,
      /\btranslation\b/i,
    ],
    neetSubject: "Biology (Botany & Zoology)",
    neetUnit: "Genetics and Evolution",
    imatSubject: "Biology",
    imatUnit: "Heredity and evolution",
    answer: () =>
      `**DNA** is double-stranded antiparallel (A=T, G≡C; Chargaff rules). **RNA** has ribose + Uracil. Central Dogma: DNA -> DNA -> mRNA -> Protein. DNA/RNA polymerases always elongate **5' -> 3'**.`,
    tips: [
      "Remember AUG = start codon; UAA/UAG/UGA = stop codons.",
      "Antiparallel template read is 3' -> 5'.",
    ],
  },
  {
    patterns: [/\bmendel\b/i, /\bhardy[- ]weinberg\b/i, /\bdominant\b/i],
    neetSubject: "Biology (Botany & Zoology)",
    neetUnit: "Genetics and Evolution",
    imatSubject: "Biology",
    imatUnit: "Genetics and inheritance",
    answer: () =>
      `Mendelian F2 ratios: monohybrid **3:1** phenotype (**1:2:1** genotype), dihybrid **9:3:3:1**. Hardy-Weinberg equilibrium: **p + q = 1** and **p^2 + 2pq + q^2 = 1**.`,
    tips: [
      "Gamete combinations = 2^n for n heterozygous gene pairs.",
      "Check autosomal vs X-linked clues first in pedigree questions.",
    ],
  },
  {
    patterns: [/\bblood\s+ph\b/i, /\bph\s+scale\b/i, /\bbuffer\b/i],
    neetSubject: "Chemistry",
    neetUnit: "Equilibrium",
    imatSubject: "Chemistry",
    imatUnit: "Acids and bases",
    answer: () =>
      `Normal human blood pH = **7.35–7.45** (bicarbonate buffer H2CO3 / HCO3-). Formula: pH = -log10[H+], pH + pOH = 14 at 25°C, Henderson-Hasselbalch: pH = pKa + log([Salt]/[Acid]).`,
    tips: [
      "A 1-unit pH drop equals a 10x rise in [H+].",
      "Check Ka vs Kb conjugate pair relationship: Ka * Kb = Kw.",
    ],
  },
  {
    patterns: [/\bavogadro\b/i, /\bmole\b/i, /\bideal gas\b/i],
    neetSubject: "Chemistry",
    neetUnit: "Some Basic Concepts of Chemistry",
    imatSubject: "Chemistry",
    imatUnit: "Stoichiometry",
    answer: () =>
      `**1 mole** = $6.022 \\times 10^{23}$ particles. Ideal Gas Law: **PV = nRT** ($R = 8.314\\text{ J mol}^{-1}\\text{K}^{-1}$ or $0.0821\\text{ L atm mol}^{-1}\\text{K}^{-1}$). Molar volume at 1 bar / 273.15 K = **22.71 L** (22.4 L at 1 atm / 273 K).`,
    tips: [
      "Keep units of P, V, and R strictly consistent.",
      "Identify limiting reagent by minimum (moles / stoichiometric coefficient).",
    ],
  },
  {
    patterns: [/\bohm'?s\s+law\b/i, /\bnewton'?s\b/i, /\bspeed of light\b/i],
    neetSubject: "Physics",
    neetUnit: "Current Electricity",
    imatSubject: "Physics and Mathematics",
    imatUnit: "Electricity and electromagnetism",
    answer: () =>
      `Ohm's Law: **V = IR** (series: sum R; parallel: sum 1/R). Newton's 2nd Law: **F = dp/dt = ma**. Speed of light c = **3.0 x 10^8 m/s**, G = **6.674 x 10^-11 N m^2/kg^2**.`,
    tips: [
      "Convert all quantities to SI units before calculation.",
      "Verify Wheatstone bridge symmetry before solving loops.",
    ],
  },
  {
    patterns: [/\b(neet|imat)\b.*(pattern|marks|scoring|questions|duration)/i, /\bscoring\b/i],
    neetSubject: "Biology (Botany & Zoology)",
    neetUnit: "Diversity in Living World",
    imatSubject: "Reading Skills & General Knowledge",
    imatUnit: "Logical Reasoning",
    answer: (track) =>
      track === "NEET_UG"
        ? `**NEET-UG 2026:** 180 MCQs, 180 min, 720 max marks (+4 correct, -1 incorrect, 4 options A–D): Physics 45, Chemistry 45, Biology 90.`
        : `**IMAT 2026/27:** 60 MCQs, 100 min, 90 max marks (+1.5 correct, -0.4 incorrect, 5 options A–E): Reading & GK (4), Logical Reasoning (5), Biology (23), Chemistry (15), Physics & Math (13).`,
    tips: [
      "Keep NEET and IMAT attempt strategies separate due to different negative marking ratios.",
      "Leave genuinely unsolvable stems blank to protect accuracy.",
    ],
  },
];

function buildIndex(examTrack: "NEET_UG" | "IMAT"): IndexedUnit[] {
  const pkg = examTrack === "NEET_UG" ? NEET_SYLLABUS_PACKAGE : IMAT_SYLLABUS_PACKAGE;
  const list: IndexedUnit[] = [];
  for (const subj of pkg.subjects) {
    for (const u of subj.units) {
      const topics = u.topics.map((t) => t.name);
      list.push({
        subject: subj.name,
        unitTitle: u.title,
        topics,
        searchText: `${subj.name} ${u.title} ${topics.join(" ")}`.toLowerCase(),
      });
    }
  }
  return list;
}

function expandTerms(query: string): string[] {
  const stop = new Set([
    "what",
    "which",
    "where",
    "when",
    "how",
    "many",
    "much",
    "there",
    "about",
    "human",
    "body",
  ]);
  const words = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stop.has(w));
  const out = new Set<string>(words);
  for (const w of words) {
    for (const s of SYNONYM_MAP[w] || []) out.add(s);
  }
  return Array.from(out);
}

export function resolveFrontendSyllabusQa(
  examTrack: "NEET_UG" | "IMAT",
  question: string,
  hintSubject?: string,
  hintTopic?: string,
): {
  subject: string;
  topic: string;
  answer: string;
  studyTips: string[];
  recommendedAction: string;
  groundingNote: string;
} {
  const isNeet = examTrack === "NEET_UG";
  const index = buildIndex(examTrack);
  const terms = expandTerms(question);

  const matched = index
    .map((u) => {
      let score = 0;
      for (const tok of terms) {
        if (u.unitTitle.toLowerCase().includes(tok)) score += 6;
        else if (u.subject.toLowerCase().includes(tok)) score += 3;
        else if (u.searchText.includes(tok)) score += 4;
      }
      return { u, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((item) => item.u);

  for (const entry of FACT_KNOWLEDGE) {
    if (entry.patterns.some((rx) => rx.test(question))) {
      const top = matched[0];
      const subject = top?.subject || (isNeet ? entry.neetSubject : entry.imatSubject);
      const topic = top?.unitTitle || (isNeet ? entry.neetUnit : entry.imatUnit);
      const refLine = top
        ? `\n\n**Syllabus Mapping (${isNeet ? "neet_syllabus.json" : "imat_syllabus.json"}):** ${subject} — ${topic}.`
        : "";
      return {
        subject,
        topic,
        answer: `${entry.answer(examTrack)}${refLine}`,
        studyTips: entry.tips,
        recommendedAction: `Open Syllabus -> ${subject} -> Practice ${topic}.`,
        groundingNote: isNeet
          ? "Grounded in neet_syllabus.json & NTA/NMC NEET-UG 2026 baseline (+4/-1)."
          : "Grounded in imat_syllabus.json & MUR Decree 1005 IMAT 2026/27 baseline (+1.5/-0.4).",
      };
    }
  }

  if (matched.length > 0) {
    const top = matched[0];
    const subtopics = top.topics.filter((t) => terms.some((w) => t.toLowerCase().includes(w)));
    const list = (subtopics.length > 0 ? subtopics : top.topics).slice(0, 8);
    return {
      subject: top.subject,
      topic: top.unitTitle,
      answer: `Based on the **${isNeet ? "NEET-UG" : "IMAT"} Syllabus** (${isNeet ? "neet_syllabus.json" : "imat_syllabus.json"}), your question maps to **${top.subject} — ${top.unitTitle}**.\n\n**Covered subtopics:**\n• ${list.join("\n• ")}`,
      studyTips: [
        `Study all core definitions across ${top.unitTitle}.`,
        `Practice ${isNeet ? "4-option (+4/-1)" : "5-option (+1.5/-0.4)"} MCQs after review.`,
      ],
      recommendedAction: `Open Syllabus -> ${top.subject} -> Mark ${top.unitTitle} topics complete.`,
      groundingNote: isNeet
        ? "Grounded in neet_syllabus.json & NTA/NMC NEET-UG 2026 baseline (+4/-1)."
        : "Grounded in imat_syllabus.json & MUR Decree 1005 IMAT 2026/27 baseline (+1.5/-0.4).",
    };
  }

  const fallbackSubject = hintSubject || (isNeet ? "Biology (Botany & Zoology)" : "Biology");
  const fallbackTopic = hintTopic || "Core Syllabus Topic";
  return {
    subject: fallbackSubject,
    topic: fallbackTopic,
    answer: `Try including specific scientific terms (e.g., "how many bones in a human body?", "DNA vs RNA", "Ohm's law", "IMAT scoring") so Sultanat-e-Italia Medica can retrieve exact subtopics from ${isNeet ? "neet_syllabus.json" : "imat_syllabus.json"}.`,
    studyTips: [
      `Explore ${fallbackSubject} chapters inside the Syllabus tab.`,
      "Follow up with timed practice quizzes in Assessments.",
    ],
    recommendedAction: `Browse Syllabus -> ${fallbackSubject} to select a chapter.`,
    groundingNote: isNeet
      ? "Grounded in neet_syllabus.json & NTA/NMC NEET-UG 2026 baseline (+4/-1)."
      : "Grounded in imat_syllabus.json & MUR Decree 1005 IMAT 2026/27 baseline (+1.5/-0.4).",
  };
}
