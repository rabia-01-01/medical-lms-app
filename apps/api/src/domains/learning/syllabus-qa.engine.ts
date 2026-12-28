import fs from "fs";
import path from "path";

export interface IndexedSyllabusUnit {
  examTrack: "NEET_UG" | "IMAT";
  subject: string;
  unitTitle: string;
  topics: string[];
  searchText: string;
}

interface RawNeetJson {
  subjects?: Array<{
    name: string;
    units?: Array<{ title: string; topics?: string[] }>;
    sections?: Array<{
      section_name: string;
      units?: Array<{ title: string; topics?: string[] }>;
    }>;
  }>;
}

interface RawImatJson {
  subjects?: Array<{
    name: string;
    short_name?: string;
    sections?: Array<{
      name: string;
      topics?: Array<{ name: string; details?: string[] }>;
    }>;
  }>;
}

export interface GroundedQaResult {
  matchedSubject: string;
  matchedTopic: string;
  answer: string;
  studyTips: string[];
  recommendedAction: string;
  syllabusReferences: string[];
}

const SYNONYM_MAP: Record<string, string[]> = {
  bone: ["skeletal", "skeleton", "locomotion", "osteology", "joints", "human", "anatomy"],
  bones: ["skeletal", "skeleton", "locomotion", "osteology", "joints", "human", "anatomy"],
  skeleton: ["skeletal", "locomotion", "movement", "bones"],
  heart: ["circulatory", "cardiac", "body fluids", "circulation", "anatomy"],
  blood: ["circulatory", "body fluids", "circulation", "haemoglobin"],
  brain: ["neural", "nervous", "coordination"],
  neuron: ["neural", "nervous", "control"],
  kidney: ["excretory", "nephron", "urine", "homeostasis"],
  lung: ["breathing", "respiration", "exchange of gases"],
  breathe: ["breathing", "respiration", "exchange of gases"],
  hormone: ["endocrine", "chemical coordination", "glands"],
  dna: ["molecular basis of inheritance", "genetics", "nucleic", "replication"],
  gene: ["genetics", "inheritance", "mendel", "chromosome"],
  chromosome: ["genetics", "inheritance", "cell division", "meiosis", "mitosis"],
  cell: ["cell", "organelles", "mitosis", "meiosis", "prokaryotic", "eukaryotic"],
  atp: ["bioenergetics", "respiration", "glycolysis", "mitochondria", "energy"],
  photosynthesis: ["photosynthesis", "chloroplast", "bioenergetics", "calvin"],
  enzyme: ["biomolecules", "enzymes", "catalysis"],
  ph: ["equilibrium", "acid", "base", "buffer", "solutions"],
  acid: ["equilibrium", "acids", "bases", "ionic"],
  gas: ["ideal gas", "gases", "thermodynamics", "kinetic theory"],
  thermodynamics: ["thermodynamics", "enthalpy", "entropy", "gibbs"],
  force: ["laws of motion", "newton", "mechanics", "kinematics"],
  newton: ["laws of motion", "gravitation", "mechanics"],
  current: ["current electricity", "ohm", "circuits", "resistance"],
  ohm: ["current electricity", "resistance", "circuits"],
  light: ["optics", "wave", "electromagnetic", "refraction", "reflection"],
  atom: ["structure of atom", "atomic", "bohr", "quantum", "orbitals"],
  bond: ["chemical bonding", "molecular", "hybridization", "covalent", "ionic"],
  organic: ["hydrocarbons", "functional groups", "haloalkanes", "alcohols", "organic"],
  logic: ["logical reasoning", "deduction", "necessary", "sufficient"],
  eu: ["european union", "institutions", "general knowledge", "citizenship"],
};

interface FactKnowledgeEntry {
  patterns: RegExp[];
  preferredNeetSubject: string;
  preferredNeetUnit: string;
  preferredImatSubject: string;
  preferredImatUnit: string;
  answer: (track: "NEET_UG" | "IMAT") => string;
  tips: string[];
}

const MEDICAL_SCIENCE_KNOWLEDGE: FactKnowledgeEntry[] = [
  {
    patterns: [
      /\b(how many|number of|total)\s+bones\b/i,
      /\bhuman\s+skeletal\b/i,
      /\baxial\s+skeleton\b/i,
    ],
    preferredNeetSubject: "Biology",
    preferredNeetUnit: "Human Physiology",
    preferredImatSubject: "Biology",
    preferredImatUnit: "Animal and human anatomy and physiology",
    answer: (track) =>
      `An adult human body has **206 bones** (at birth there are around 270 bones, several of which fuse during growth, such as in the skull, sacrum, and coccyx). The adult human skeleton is divided into two divisions:\n` +
      `1. **Axial Skeleton (80 bones):** Skull & associated bones (29: 8 cranial, 14 facial, 6 ear ossicles—malleus, incus, stapes—and 1 hyoid), Vertebral column (26 in adults), Sternum (1), and Ribs (24 ribs / 12 pairs).\n` +
      `2. **Appendicular Skeleton (126 bones):** Pectoral & pelvic girdles (6 bones: 2 clavicles, 2 scapulae, 2 pelvic/coxal bones) and limbs (120 bones: 30 bones in each upper and lower limb).\n` +
      (track === "NEET_UG"
        ? `In **NEET-UG** (NCERT Class 11 Biology, *Locomotion and Movement*), high-yield exam traps test exact counts (22 skull bones vs 29 cranium+associated, ear ossicles, false/floating ribs 8–12) and joint classifications (fibrous, cartilaginous, synovial).`
        : `In **IMAT Biology** (*Animal and human anatomy and physiology*), skeletal questions pair bone organization with muscle contraction physiology (actin, myosin, sarcomere, Ca2+/ATP cross-bridge cycling).`),
    tips: [
      "Memorize the 80 axial + 126 appendicular = 206 breakdown, including 12 pairs of ribs (7 true, 3 vertebrochondral/false, 2 floating).",
      "Distinguish skull bones (22) from total cranial+hyoid+ossicles (29).",
      "Review synovial joint examples (ball & socket, hinge, pivot, gliding, saddle) for high-frequency MCQs.",
    ],
  },
  {
    patterns: [/\b(how many|chambers)\b.*\bheart\b/i, /\bcardiac cycle\b/i, /\bheart\s+rate\b/i],
    preferredNeetSubject: "Biology",
    preferredNeetUnit: "Human Physiology",
    preferredImatSubject: "Biology",
    preferredImatUnit: "Animal and human anatomy and physiology",
    answer: () =>
      `The human heart has **4 chambers**: two upper receiving **atria** (right & left) and two lower pumping **ventricles** (right & left), completely separating deoxygenated and oxygenated blood (double circulation). A normal adult cardiac cycle lasts **~0.8 seconds** (~72 beats/min) with a stroke volume of ~70 mL and cardiac output of ~5 L/min; pacemaker depolarization begins at the **SA node** -> AV node -> Bundle of His -> Purkinje fibres.`,
    tips: [
      "Associate ECG waves cleanly: P-wave = atrial depolarization, QRS = ventricular depolarization, T-wave = ventricular repolarization.",
      "Recall first sound 'Lub' = closure of AV (tricuspid/bicuspid) valves; second sound 'Dub' = closure of semilunar valves.",
    ],
  },
  {
    patterns: [
      /\buniversal\s+(donor|recipient)\b/i,
      /\bblood\s+group(s)?\b/i,
      /\brbc\s+lifespan\b/i,
    ],
    preferredNeetSubject: "Biology",
    preferredNeetUnit: "Human Physiology",
    preferredImatSubject: "Biology",
    preferredImatUnit: "Genetics and inheritance",
    answer: () =>
      `For red blood cell transfusions, **O-negative (O Rh-)** is the universal RBC donor (lacks A, B, and Rh antigens), while **AB-positive (AB Rh+)** is the universal RBC recipient (plasma lacks anti-A and anti-B antibodies). Mature human erythrocytes lack a nucleus, live about **120 days**, and are destroyed primarily in the spleen. ABO inheritance is controlled by three alleles (**IA, IB, i**) demonstrating codominance and multiple allelism.`,
    tips: [
      "Check both donor RBC surface antigens and recipient plasma antibodies before selecting an option.",
      "Remember erythroblastosis fetalis occurs when an Rh- mother carries a second Rh+ fetus.",
    ],
  },
  {
    patterns: [
      /\b(how many|number of)\s+chromosomes\b/i,
      /\bmitosis\s+vs\s+meiosis\b/i,
      /\bcell\s+cycle\b/i,
    ],
    preferredNeetSubject: "Biology",
    preferredNeetUnit: "Cell Structure and Function",
    preferredImatSubject: "Biology",
    preferredImatUnit: "Cell cycle, cell reproduction, cell division",
    answer: () =>
      `Normal human somatic cells are diploid (**2n = 46 chromosomes**, or 23 homologous pairs: 22 pairs of autosomes + 1 pair of sex chromosomes XX/XY), while gametes are haploid (**n = 23**). During interphase, DNA replicates in **S-phase** (chromosome number stays 2n while DNA content doubles from 2C to 4C). **Mitosis** yields 2 genetically identical 2n daughter cells, whereas **Meiosis** yields 4 genetically varied haploid (n) cells with crossing over in **Pachytene** of Prophase I.`,
    tips: [
      "Track chromosome count (n) vs chromatid/DNA content (C) separately across G1, S, G2, Mitosis, Meiosis I, and Meiosis II.",
      "Remember Recombinase-mediated crossing over happens during Pachytene; chiasmata become visible in Diplotene.",
    ],
  },
  {
    patterns: [
      /\bmitochondria\b/i,
      /\batp\b/i,
      /\bglycolysis\b/i,
      /\bkrebs\b/i,
      /\bcellular respiration\b/i,
    ],
    preferredNeetSubject: "Biology",
    preferredNeetUnit: "Plant Physiology",
    preferredImatSubject: "Biology",
    preferredImatUnit: "Bioenergetics",
    answer: () =>
      `**Mitochondria** synthesize the majority of cellular **ATP** via oxidative phosphorylation. Complete aerobic oxidation of one glucose molecule produces **36–38 ATP** (classical NCERT/biochemistry yield) or **30–32 ATP** (modern P/O estimate): **Glycolysis** occurs in the **cytoplasm** (net **2 ATP + 2 NADH**, oxygen-independent), the **Krebs/TCA cycle** occurs in the mitochondrial matrix, and the **Electron Transport Chain** operates across the inner mitochondrial membrane.`,
    tips: [
      "Note that glycolysis is common to both aerobic and anaerobic organisms and happens in the cytosol.",
      "Oxygen acts specifically as the final electron acceptor (Forming H2O) at Complex IV.",
    ],
  },
  {
    patterns: [
      /\bphotosynthesis\b/i,
      /\bcalvin\s+cycle\b/i,
      /\bc3\s+(and|vs)\s+c4\b/i,
      /\brubisco\b/i,
    ],
    preferredNeetSubject: "Biology",
    preferredNeetUnit: "Plant Physiology",
    preferredImatSubject: "Biology",
    preferredImatUnit: "Bioenergetics",
    answer: () =>
      `Overall photosynthesis reaction: **6 CO2 + 12 H2O -> C6H12O6 + 6 H2O + 6 O2** (driven by light energy in chloroplasts). **Light reactions** (thylakoid membranes) split water to evolve O2 and produce **ATP + NADPH**. The **Calvin Cycle (C3 pathway)** runs in the stroma via **RuBisCO**. **C4 plants** (maize, sugarcane, Kranz anatomy) fix CO2 first with **PEPcase** to suppress photorespiration.`,
    tips: [
      "Fixing 1 glucose via the Calvin cycle requires 6 turns, 18 ATP, and 12 NADPH.",
      "Remember oxygen evolved in photosynthesis comes from photolysis of H2O, not CO2.",
    ],
  },
  {
    patterns: [
      /\bdna\b/i,
      /\brna\b/i,
      /\bcentral dogma\b/i,
      /\btranscription\b/i,
      /\btranslation\b/i,
    ],
    preferredNeetSubject: "Biology",
    preferredNeetUnit: "Genetics and Evolution",
    preferredImatSubject: "Biology",
    preferredImatUnit: "Heredity and evolution",
    answer: () =>
      `**DNA** is a double-stranded antiparallel helix (5'->3' and 3'->5') using deoxyribose sugar and bases **A=T** (2 H-bonds) and **G≡C** (3 H-bonds, Chargaff's rules). **RNA** is usually single-stranded with ribose sugar and **Uracil (U)** instead of Thymine. The **Central Dogma**: DNA -(replication)-> DNA -(transcription)-> mRNA -(translation)-> Protein. Replication is semiconservative (**Meselson-Stahl**) catalyzed by DNA Polymerase (always 5'->3').`,
    tips: [
      "Check polarity carefully: DNA/RNA polymerases synthesize strictly 5' -> 3' using a 3' -> 5' template strand.",
      "Recall start codon AUG (Methionine) and stop codons UAA, UAG, UGA.",
    ],
  },
  {
    patterns: [
      /\bmendel\b/i,
      /\bdominant\b/i,
      /\brecessive\b/i,
      /\bdihybrid\b/i,
      /\bhardy[- ]weinberg\b/i,
    ],
    preferredNeetSubject: "Biology",
    preferredNeetUnit: "Genetics and Evolution",
    preferredImatSubject: "Biology",
    preferredImatUnit: "Genetics and inheritance",
    answer: () =>
      `Mendel established the **Law of Dominance**, **Law of Segregation** (monohybrid F2 phenotype **3:1**, genotype **1:2:1**), and **Law of Independent Assortment** (dihybrid F2 **9:3:3:1**). Exceptions include incomplete dominance (F2 1:2:1 phenotype & genotype) and linkage. **Hardy-Weinberg equilibrium** uses $p + q = 1$ and $p^2 + 2pq + q^2 = 1$ assuming no mutation, migration, selection, drift, or non-random mating.`,
    tips: [
      "To find gamete types use 2^n where n = number of heterozygous loci.",
      "Pedigree problems: autosomal vs X-linked recessive/dominant rules eliminate half the choices quickly.",
    ],
  },
  {
    patterns: [
      /\b(normal\s+)?(human\s+)?blood\s+ph\b/i,
      /\bph\s+scale\b/i,
      /\bhenderson\b/i,
      /\bbuffer\b/i,
    ],
    preferredNeetSubject: "Chemistry",
    preferredNeetUnit: "Equilibrium",
    preferredImatSubject: "Chemistry",
    preferredImatUnit: "Acids and bases",
    answer: () =>
      `Normal human arterial blood pH is tightly buffered between **7.35 and 7.45** (average **7.4**) primarily by the **bicarbonate buffer system** ($H_2CO_3 / HCO_3^-$). By definition, **pH = -log10[H+]** and at 25°C **pH + pOH = 14**. For an acidic buffer, **Henderson-Hasselbalch equation**: $pH = pK_a + \\log([\\text{Salt}]/[\\text{Acid}])$.`,
    tips: [
      "If pH drops by 1 unit, [H+] increases by a factor of 10.",
      "Always check temperature when using Kw = 1e-14 (strictly valid at 298 K / 25°C).",
    ],
  },
  {
    patterns: [/\bavogadro\b/i, /\bmole\b/i, /\bideal gas\b/i, /\bboyle\b/i, /\bcharles\b/i],
    preferredNeetSubject: "Chemistry",
    preferredNeetUnit: "Some Basic Concepts of Chemistry",
    preferredImatSubject: "Chemistry",
    preferredImatUnit: "Stoichiometry",
    answer: () =>
      `**1 mole** contains Avogadro's number of entities: **$N_A = 6.022 \\times 10^{23}\\text{ mol}^{-1}$**. Ideal Gas Law: **$PV = nRT$**, where $R = 8.314\\text{ J mol}^{-1}\\text{K}^{-1} = 0.0821\\text{ L atm mol}^{-1}\\text{K}^{-1}$. At STP (1 bar, 273.15 K), 1 mole of an ideal gas occupies **22.71 L** (or **22.4 L** at 1 atm, 273 K).`,
    tips: [
      "Match pressure and volume units with the chosen value of gas constant R.",
      "In limiting reagent questions, always divide given moles by stoichiometric coefficients to identify the limiting reactant.",
    ],
  },
  {
    patterns: [
      /\bohm'?s\s+law\b/i,
      /\bkirchhoff\b/i,
      /\bresistance\b/i,
      /\bnewton'?s\b/i,
      /\bspeed of light\b/i,
    ],
    preferredNeetSubject: "Physics",
    preferredNeetUnit: "Current Electricity",
    preferredImatSubject: "Physics and Mathematics",
    preferredImatUnit: "Electricity and electromagnetism",
    answer: () =>
      `Key Physics fundamentals:\n` +
      `• **Ohm's Law:** $V = IR$ (for ohmic conductors at constant temperature); series resistance $R_{eq} = \\sum R_i$, parallel $1/R_{eq} = \\sum (1/R_i)$.\n` +
      `• **Newton's Laws:** Law 1 (inertia), Law 2 ($F_{net} = dp/dt = ma$ for constant mass), Law 3 (equal and opposite action-reaction on two different bodies).\n` +
      `• **Universal Constants:** Speed of light $c = 3.0 \\times 10^8\\text{ m/s}$, Gravitational constant $G = 6.674 \\times 10^{-11}\\text{ N m}^2/\\text{kg}^2$, Planck constant $h = 6.626 \\times 10^{-34}\\text{ J s}$.`,
    tips: [
      "Check SI units in every Physics numerical before multiplying or substituting constants.",
      "In circuit MCQs, simplify symmetry/Wheatstone bridges before applying Kirchhoff loop equations.",
    ],
  },
  {
    patterns: [
      /\b(neet|imat)\b.*(pattern|marks|scoring|questions|duration|negative|syllabus)/i,
      /\bscoring\b/i,
    ],
    preferredNeetSubject: "Biology",
    preferredNeetUnit: "Diversity in Living World",
    preferredImatSubject: "Reading Skills and Knowledge Acquired in Studies",
    preferredImatUnit: "Problem solving and logical reasoning",
    answer: (track) =>
      track === "NEET_UG"
        ? `**NEET-UG 2026 Reference Pattern (NTA/NMC):** **180 compulsory MCQs** in **180 minutes**, total **720 marks** (+4 correct, -1 incorrect, 0 unanswered, 4 options A–D): **Physics 45 Qs (180 marks)**, **Chemistry 45 Qs (180 marks)**, and **Biology 90 Qs (360 marks)**.`
        : `**IMAT 2026/27 Reference Pattern (MUR):** **60 MCQs** in **100 minutes**, total **90 marks** (+1.5 correct, -0.4 incorrect, 0 unanswered, 5 options A–E): **Reading & Knowledge (4 Qs)**, **Logical Reasoning (5 Qs)**, **Biology (23 Qs)**, **Chemistry (15 Qs)**, and **Physics & Mathematics (13 Qs)**.`,
    tips: [
      "Never compare NEET-UG and IMAT raw scores directly—marking ratios (+4/-1 vs +1.5/-0.4) require different guessing thresholds.",
      "Skip low-confidence items rather than risking negative marks.",
    ],
  },
];

export class SyllabusQaEngine {
  private neetIndex: IndexedSyllabusUnit[] = [];
  private imatIndex: IndexedSyllabusUnit[] = [];
  private loaded = false;

  private findSyllabusFile(filename: string): string | null {
    const candidates = [
      path.resolve(process.cwd(), "database/syllabus", filename),
      path.resolve(process.cwd(), "../../database/syllabus", filename),
      path.resolve(__dirname, "../../../../../database/syllabus", filename),
      path.resolve(__dirname, "../../../../database/syllabus", filename),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
    return null;
  }

  private ensureLoaded(): void {
    if (this.loaded) return;
    this.loaded = true;

    const neetPath = this.findSyllabusFile("neet_syllabus.json");
    if (neetPath) {
      try {
        const raw = JSON.parse(fs.readFileSync(neetPath, "utf8")) as RawNeetJson;
        for (const subj of raw.subjects || []) {
          for (const u of subj.units || []) {
            const topics = u.topics || [];
            this.neetIndex.push({
              examTrack: "NEET_UG",
              subject: subj.name,
              unitTitle: u.title,
              topics,
              searchText: `${subj.name} ${u.title} ${topics.join(" ")}`.toLowerCase(),
            });
          }
          for (const sec of subj.sections || []) {
            for (const u of sec.units || []) {
              const topics = u.topics || [];
              this.neetIndex.push({
                examTrack: "NEET_UG",
                subject: subj.name,
                unitTitle: `${u.title} (${sec.section_name})`,
                topics,
                searchText:
                  `${subj.name} ${sec.section_name} ${u.title} ${topics.join(" ")}`.toLowerCase(),
              });
            }
          }
        }
      } catch {
        // Keep empty on parse error without crashing startup
      }
    }

    const imatPath = this.findSyllabusFile("imat_syllabus.json");
    if (imatPath) {
      try {
        const raw = JSON.parse(fs.readFileSync(imatPath, "utf8")) as RawImatJson;
        for (const subj of raw.subjects || []) {
          const subjectLabel = subj.short_name || subj.name;
          for (const sec of subj.sections || []) {
            const topics: string[] = [];
            for (const t of sec.topics || []) {
              topics.push(t.name);
              for (const d of t.details || []) {
                if (d && d !== `${t.name}.`) topics.push(d);
              }
            }
            this.imatIndex.push({
              examTrack: "IMAT",
              subject: subjectLabel,
              unitTitle: sec.name,
              topics,
              searchText: `${subjectLabel} ${sec.name} ${topics.join(" ")}`.toLowerCase(),
            });
          }
        }
      } catch {
        // Keep empty on parse error without crashing startup
      }
    }
  }

  private expandKeywords(query: string): string[] {
    const stopwords = new Set([
      "what",
      "which",
      "where",
      "when",
      "how",
      "many",
      "much",
      "does",
      "there",
      "their",
      "about",
      "explain",
      "tell",
      "define",
      "with",
      "from",
      "into",
      "that",
      "this",
      "human",
      "body",
    ]);
    const tokens = query
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length >= 2 && !stopwords.has(t));

    const expanded = new Set<string>(tokens);
    for (const token of tokens) {
      const syns = SYNONYM_MAP[token];
      if (syns) {
        for (const s of syns) expanded.add(s);
      }
    }
    return Array.from(expanded);
  }

  findRelevantUnits(
    examTrack: "NEET_UG" | "IMAT",
    question: string,
    hintSubject?: string,
    hintTopic?: string,
    limit = 3,
  ): IndexedSyllabusUnit[] {
    this.ensureLoaded();
    const pool = examTrack === "NEET_UG" ? this.neetIndex : this.imatIndex;
    if (pool.length === 0) return [];

    const questionTokens = this.expandKeywords(question);
    const hintTokens = this.expandKeywords(`${hintSubject || ""} ${hintTopic || ""}`);

    const scored = pool.map((unit) => {
      let qScore = 0;
      for (const tok of questionTokens) {
        if (unit.unitTitle.toLowerCase().includes(tok)) qScore += 6;
        else if (unit.subject.toLowerCase().includes(tok)) qScore += 3;
        else if (unit.searchText.includes(tok)) qScore += 4;
      }

      let hintScore = 0;
      if (qScore === 0) {
        for (const tok of hintTokens) {
          if (unit.searchText.includes(tok)) hintScore += 1;
        }
      }
      return { unit, score: qScore > 0 ? qScore : hintScore };
    });

    return scored
      .filter((s) => s.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((s) => s.unit);
  }

  resolveGroundedAnswer(
    examTrack: "NEET_UG" | "IMAT",
    question: string,
    hintSubject?: string,
    hintTopic?: string,
  ): GroundedQaResult {
    this.ensureLoaded();
    const isNeet = examTrack === "NEET_UG";
    const matchedUnits = this.findRelevantUnits(examTrack, question, hintSubject, hintTopic, 3);

    const syllabusRefs = matchedUnits.map(
      (u) => `${u.subject} -> ${u.unitTitle} (${u.topics.slice(0, 4).join("; ")})`,
    );

    for (const entry of MEDICAL_SCIENCE_KNOWLEDGE) {
      if (entry.patterns.some((rx) => rx.test(question))) {
        const bestUnit = matchedUnits[0];
        const matchedSubject =
          bestUnit?.subject || (isNeet ? entry.preferredNeetSubject : entry.preferredImatSubject);
        const matchedTopic =
          bestUnit?.unitTitle || (isNeet ? entry.preferredNeetUnit : entry.preferredImatUnit);

        const refLine =
          matchedUnits.length > 0
            ? `\n\n**Syllabus Mapping (${isNeet ? "neet_syllabus.json" : "imat_syllabus.json"}):** ${matchedSubject} — ${matchedTopic}${
                bestUnit && bestUnit.topics.length > 0
                  ? ` (${bestUnit.topics.slice(0, 4).join(", ")})`
                  : ""
              }.`
            : "";

        return {
          matchedSubject,
          matchedTopic,
          answer: `${entry.answer(examTrack)}${refLine}`,
          studyTips: entry.tips,
          recommendedAction: isNeet
            ? `Open Syllabus -> ${matchedSubject} -> Practice ${matchedTopic} (+4/-1 4-option MCQs).`
            : `Open Syllabus -> ${matchedSubject} -> Review ${matchedTopic} (+1.5/-0.4 5-option MCQs).`,
          syllabusReferences: syllabusRefs,
        };
      }
    }

    // General syllabus lookup directly from neet_syllabus.json / imat_syllabus.json
    if (matchedUnits.length > 0) {
      const top = matchedUnits[0];
      const keywords = this.expandKeywords(question);
      const matchingSubtopics = top.topics.filter((t) => {
        const low = t.toLowerCase();
        return keywords.some((kw) => low.includes(kw));
      });
      const displayTopics =
        matchingSubtopics.length > 0 ? matchingSubtopics.slice(0, 8) : top.topics.slice(0, 8);

      const answer =
        `Based on the official **${isNeet ? "NEET-UG" : "IMAT"} Syllabus** (${isNeet ? "neet_syllabus.json" : "imat_syllabus.json"}), your question maps to **${top.subject} — ${top.unitTitle}**.\n\n` +
        `**Key syllabus subtopics covered:**\n• ${displayTopics.join("\n• ")}\n\n` +
        (isNeet
          ? `Focus on the primary NCERT mechanisms, laws, and exceptions across these subtopics before practicing timed 4-option (+4/-1) questions.`
          : `Master the core definitions, quantitative relations, and logical/conceptual boundaries across these subtopics for 5-option (+1.5/-0.4) MUR questions.`);

      return {
        matchedSubject: top.subject,
        matchedTopic: top.unitTitle,
        answer,
        studyTips: [
          `Cover every listed subtopic under ${top.unitTitle}: ${displayTopics.slice(0, 3).join(", ")}.`,
          isNeet
            ? "Check NCERT summary boxes, equations, and biological exceptions."
            : "Practice multi-step IMAT-style questions with careful option elimination (A–E).",
          "Use Resources -> Open Secure Viewer to revise matching PDF/DPP notes.",
        ],
        recommendedAction: `Open Syllabus -> ${top.subject} -> Mark "${top.unitTitle}" topics completed and launch a Topic Quiz.`,
        syllabusReferences: syllabusRefs,
      };
    }

    const fallbackSubject = hintSubject?.trim() || (isNeet ? "Biology" : "IMAT Core");
    const fallbackTopic = hintTopic?.trim() || "Core Syllabus Topic";
    return {
      matchedSubject: fallbackSubject,
      matchedTopic: fallbackTopic,
      answer: `For **${fallbackSubject} — ${fallbackTopic}** (${isNeet ? "NEET-UG" : "IMAT"}), no exact subtopic keyword matched directly in ${isNeet ? "neet_syllabus.json" : "imat_syllabus.json"}, so try including a specific biological organ/system, chemical concept, physical law, or exam topic in your query (e.g., "skeletal system bones", "Mendel's laws", "Ohm's law", "ATP glycolysis").`,
      studyTips: [
        `Browse ${fallbackSubject} units in the Syllabus tab to pick specific chapters.`,
        "Include key medical/scientific terms in your question for direct syllabus subtopic retrieval.",
        "Follow up with timed practice in the Assessments tab.",
      ],
      recommendedAction: `Browse Syllabus -> ${fallbackSubject} and select a specific topic to focus your practice.`,
      syllabusReferences: syllabusRefs,
    };
  }
}

let sharedQaEngine: SyllabusQaEngine | null = null;

export function getSyllabusQaEngine(): SyllabusQaEngine {
  if (!sharedQaEngine) {
    sharedQaEngine = new SyllabusQaEngine();
  }
  return sharedQaEngine;
}
