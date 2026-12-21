import type { CompactToken, Gloss } from "@/lib/chapter";

type EnglishSegment =
  | { kind: "text"; text: string }
  | { kind: "word"; text: string; index: number };

type VerseAlignment = {
  /** Tokenized segments for each English verse in the row (parallel to `englishTexts`). */
  verses: EnglishSegment[][];
  /** For each Japanese `glossKey`, the matching English word indices in this row. */
  jaToEn: Map<string, ReadonlySet<number>>;
  /** For each English word index, the matching Japanese `glossKey`s in this row. */
  enToJa: Map<number, ReadonlySet<string>>;
};

const WORD_RE = /[A-Za-z]+(?:['’][A-Za-z]+)*/g;

/** Meta/explanatory words that appear in dictionary notes, not as actual translations. */
const GLOSS_META_WORDS = new Set([
  "honorific",
  "classical",
  "modern",
  "literal",
  "literally",
  "context",
  "usually",
  "rendered",
  "kjv",
  "bsb",
  "divine",
  "often",
  "someone",
  "something",
  "archaic",
  "particle",
  "suffix",
  "prefix",
  "edition",
  "writes",
  "reads",
  "spells",
  "large",
  "hanging",
]);

/** Common English function words excluded from general content-word matching. */
const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "to",
  "of",
  "in",
  "on",
  "at",
  "for",
  "by",
  "from",
  "as",
  "or",
  "and",
  "but",
  "if",
  "is",
  "am",
  "are",
  "was",
  "were",
  "be",
  "been",
  "being",
  "do",
  "does",
  "did",
  "done",
  "have",
  "has",
  "had",
  "will",
  "would",
  "shall",
  "should",
  "may",
  "might",
  "must",
  "can",
  "could",
  "that",
  "this",
  "these",
  "those",
  "it",
  "its",
  "he",
  "him",
  "his",
  "she",
  "her",
  "hers",
  "i",
  "me",
  "my",
  "mine",
  "we",
  "us",
  "our",
  "ours",
  "you",
  "your",
  "yours",
  "they",
  "them",
  "their",
  "theirs",
  "who",
  "whom",
  "whose",
  "which",
  "what",
  "where",
  "when",
  "how",
  "there",
  "here",
  "into",
  "onto",
  "upon",
  "with",
  "about",
  "not",
  "no",
  "nor",
  "so",
  "up",
  "out",
  "one",
]);

/** Irregular English verb, noun, and archaic KJV forms mapped to base lemma. */
const IRREGULAR_LEMMAS: Record<string, string> = {
  // Auxiliary / archaic verbs
  am: "be",
  is: "be",
  are: "be",
  was: "be",
  were: "be",
  been: "be",
  being: "be",
  art: "be",
  wert: "be",
  wast: "be",
  has: "have",
  had: "have",
  hath: "have",
  hast: "have",
  hadst: "have",
  does: "do",
  did: "do",
  done: "do",
  doth: "do",
  dost: "do",
  didst: "do",
  shalt: "shall",
  wilt: "will",
  wouldest: "will",
  shouldest: "shall",
  canst: "can",
  couldest: "can",
  mayest: "may",
  mightest: "might",

  // Common & Biblical irregular verbs
  arose: "arise",
  arisen: "arise",
  ate: "eat",
  eaten: "eat",
  awoke: "awake",
  awoken: "awake",
  bare: "bear",
  bore: "bear",
  born: "bear",
  borne: "bear",
  beat: "beat",
  beaten: "beat",
  became: "become",
  began: "begin",
  begun: "begin",
  begat: "beget",
  begot: "beget",
  begotten: "beget",
  beheld: "behold",
  bent: "bend",
  besought: "beseech",
  bound: "bind",
  bit: "bite",
  bitten: "bite",
  bled: "bleed",
  blew: "blow",
  blown: "blow",
  brake: "break",
  broke: "break",
  broken: "break",
  brought: "bring",
  built: "build",
  burnt: "burn",
  bought: "buy",
  came: "come",
  caught: "catch",
  chose: "choose",
  chosen: "choose",
  clave: "cleave",
  clove: "cleave",
  cloven: "cleave",
  crept: "creep",
  dealt: "deal",
  drank: "drink",
  drunk: "drink",
  drunken: "drink",
  drove: "drive",
  driven: "drive",
  dwelt: "dwell",
  fell: "fall",
  fallen: "fall",
  fed: "feed",
  felt: "feel",
  fought: "fight",
  found: "find",
  fled: "flee",
  flew: "fly",
  flown: "fly",
  forbade: "forbid",
  forbidden: "forbid",
  forgot: "forget",
  forgotten: "forget",
  forgave: "forgive",
  forgiven: "forgive",
  forsook: "forsake",
  forsaken: "forsake",
  gave: "give",
  given: "give",
  gavest: "give",
  went: "go",
  gone: "go",
  grew: "grow",
  grown: "grow",
  hung: "hang",
  heard: "hear",
  held: "hold",
  hid: "hide",
  hidden: "hide",
  kept: "keep",
  knelt: "kneel",
  knew: "know",
  known: "know",
  knewest: "know",
  laid: "lay",
  lain: "lie",
  led: "lead",
  leapt: "leap",
  left: "leave",
  lent: "lend",
  lit: "light",
  lost: "lose",
  made: "make",
  madest: "make",
  meant: "mean",
  met: "meet",
  paid: "pay",
  ran: "run",
  rent: "rend",
  ridden: "ride",
  rode: "ride",
  rang: "ring",
  rung: "ring",
  rose: "rise",
  risen: "rise",
  said: "say",
  saith: "say",
  sayest: "say",
  saidst: "say",
  sang: "sing",
  sung: "sing",
  sank: "sink",
  sunk: "sink",
  sat: "sit",
  saw: "see",
  seen: "see",
  sawest: "see",
  seest: "see",
  sought: "seek",
  sold: "sell",
  sent: "send",
  shook: "shake",
  shaken: "shake",
  shone: "shine",
  shot: "shoot",
  shown: "show",
  shewed: "show",
  shewn: "show",
  shew: "show",
  sheweth: "show",
  slew: "slay",
  slain: "slay",
  slept: "sleep",
  smote: "smite",
  smitten: "smite",
  sown: "sow",
  spake: "speak",
  spoke: "speak",
  spoken: "speak",
  spent: "spend",
  spat: "spit",
  sprang: "spring",
  sprung: "spring",
  stood: "stand",
  stole: "steal",
  stolen: "steal",
  struck: "strike",
  stricken: "strike",
  strove: "strive",
  striven: "strive",
  sware: "swear",
  swore: "swear",
  sworn: "swear",
  swept: "sweep",
  swam: "swim",
  swum: "swim",
  took: "take",
  taken: "take",
  tookest: "take",
  taught: "teach",
  tore: "tear",
  torn: "tear",
  told: "tell",
  thought: "think",
  threw: "throw",
  thrown: "throw",
  trod: "tread",
  trodden: "tread",
  understood: "understand",
  woke: "wake",
  woken: "wake",
  wore: "wear",
  worn: "wear",
  wept: "weep",
  won: "win",
  wound: "wind",
  withstood: "withstand",
  wrote: "write",
  written: "write",
  wrought: "work",

  // Irregular plurals & nouns
  men: "man",
  women: "woman",
  children: "child",
  brethren: "brother",
  feet: "foot",
  teeth: "tooth",
  lives: "life",
  wives: "wife",
  wolves: "wolf",
  thieves: "thief",
  sheaves: "sheaf",
  loaves: "loaf",
  calves: "calf",
  leaves: "leaf",
  knives: "knife",
  oxen: "ox",
};

/**
 * Biblical & gloss synonym / derivational groups.
 * Words in the same group can match each other at Tier 2 (lower priority than exact/lemma).
 */
const SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ["person", "human", "man", "people", "mankind", "mortal"],
  ["jehovah", "lord"],
  ["word", "saying", "speech", "message", "tongue", "language"],
  ["testimony", "witness", "testify"],
  ["perceive", "understand", "comprehend", "grasp", "overcome", "recognize"],
  ["truth", "true", "truly", "verily", "amen"],
  ["evil", "wicked", "wickedness", "bad", "iniquity"],
  ["love", "charity", "affection", "beloved"],
  ["forever", "everlasting", "eternal", "eternity"],
  ["way", "road", "path", "street"],
  ["create", "creation", "creator", "make", "form"],
  ["save", "salvation", "savior", "saviour", "deliver", "rescue"],
  ["bless", "blessed", "blessing", "happy", "fortunate"],
  ["righteous", "righteousness", "just", "justice"],
  ["dark", "darkness"],
  ["light", "illuminate", "shine"],
  ["power", "might", "strength", "authority", "right"],
  ["sin", "transgression", "iniquity", "trespass"],
  ["grace", "favor", "favour"],
  ["honor", "honour", "glory", "glorify"],
  ["counsel", "plan", "advice"],
  ["multitude", "crowd", "throng"],
  ["need", "want", "lack"],
  ["know", "recognize", "understand"],
  ["behold", "look", "see"],
  ["speak", "say", "tell", "talk", "declare", "proclaim"],
  ["heaven", "sky"],
  ["earth", "land", "ground", "world"],
  ["holy", "sacred", "saint", "sanctify"],
  ["pray", "prayer"],
  ["faith", "believe", "trust", "faithful"],
  ["dead", "die", "death"],
  ["live", "life", "alive", "living"],
  ["king", "kingdom", "reign"],
  ["servant", "slave", "bondservant"],
  ["shepherd", "pastor"],
  ["all", "every", "everyone", "everybody", "everything", "whole"],
  ["none", "nothing", "no"],
];

/** Function-word / pronoun families (matched at Tier 3 only when the gloss targets them). */
const FUNCTION_FAMILIES: readonly (readonly string[])[] = [
  ["i", "me", "my", "mine", "myself"],
  ["we", "us", "our", "ours", "ourselves"],
  [
    "you",
    "your",
    "yours",
    "yourself",
    "yourselves",
    "thou",
    "thee",
    "thy",
    "thine",
    "thyself",
    "ye",
  ],
  ["he", "him", "his", "himself"],
  ["she", "her", "hers", "herself"],
  ["they", "them", "their", "theirs", "themselves"],
  ["it", "its", "itself", "this", "that"],
  ["with", "together"],
  ["through", "because", "by", "means"],
  ["not", "no", "none", "nothing", "neither", "nor"],
  ["about", "concerning"],
  ["unto", "to", "toward", "towards"],
  ["like", "as"],
  ["also", "again", "too"],
  ["even", "though", "although"],
  ["thus", "so"],
  ["be", "exist"],
];

function buildGroupIndex(
  groups: readonly (readonly string[])[],
): Map<string, number[]> {
  const index = new Map<string, number[]>();
  groups.forEach((group, groupId) => {
    for (const word of group) {
      const existing = index.get(word);
      if (existing) {
        existing.push(groupId);
      } else {
        index.set(word, [groupId]);
      }
    }
  });
  return index;
}

const SYNONYM_INDEX = buildGroupIndex(SYNONYM_GROUPS);
const FUNCTION_INDEX = buildGroupIndex(FUNCTION_FAMILIES);

/** Normalize an English word token (lowercase, strip possessive `'s`). */
function normalizeEnglishWord(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/['’]s$/i, "")
    .replace(/['’]/g, "");
}

/**
 * Return candidate base forms (lemmas) for an English word.
 * Always includes the normalized word itself plus irregular and regular stem variants.
 */
export function englishLemmas(raw: string): string[] {
  const word = normalizeEnglishWord(raw);
  if (!word) return [];

  const out = new Set<string>([word]);

  const irregular = IRREGULAR_LEMMAS[word];
  if (irregular) {
    out.add(irregular);
  }

  // Archaic KJV -eth / -est verb endings
  if (word.length > 4 && word.endsWith("eth")) {
    const stem = word.slice(0, -3);
    out.add(stem);
    out.add(`${stem}e`);
    if (stem.endsWith("i")) out.add(`${stem.slice(0, -1)}y`);
  }
  if (word.length > 4 && word.endsWith("est")) {
    const stem = word.slice(0, -3);
    out.add(stem);
    out.add(`${stem}e`);
  }

  // Regular plural / 3rd-person singular
  if (word.length > 4 && word.endsWith("ies")) {
    out.add(`${word.slice(0, -3)}y`);
  } else if (word.length > 4 && word.endsWith("ves")) {
    out.add(`${word.slice(0, -3)}f`);
    out.add(`${word.slice(0, -3)}fe`);
  } else if (
    word.length > 4 &&
    (word.endsWith("ches") ||
      word.endsWith("shes") ||
      word.endsWith("sses") ||
      word.endsWith("xes") ||
      word.endsWith("zes"))
  ) {
    out.add(word.slice(0, -2));
  } else if (word.length > 3 && word.endsWith("es")) {
    out.add(word.slice(0, -2));
    out.add(word.slice(0, -1));
  } else if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) {
    out.add(word.slice(0, -1));
  }

  // Regular past tense (-ed)
  if (word.length > 4 && word.endsWith("ied")) {
    out.add(`${word.slice(0, -3)}y`);
  } else if (word.length > 4 && word.endsWith("ed")) {
    const stem = word.slice(0, -2);
    out.add(stem);
    out.add(`${stem}e`);
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      out.add(stem.slice(0, -1));
    }
  }

  // Regular present participle (-ing)
  if (word.length > 5 && word.endsWith("ing")) {
    const stem = word.slice(0, -3);
    out.add(stem);
    out.add(`${stem}e`);
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      out.add(stem.slice(0, -1));
    }
  }

  return [...out];
}

type GlossTerms = {
  /** Content-word lemmas extracted from the gloss senses. */
  content: Set<string>;
  /** Synonym group IDs activated by `content`. */
  synonymGroups: Set<number>;
  /** Function-word family IDs explicitly represented by a short sense. */
  functionFamilies: Set<number>;
};

const glossTermsCache = new WeakMap<Gloss, GlossTerms>();

/**
 * Parse a `Gloss`'s senses into matchable content lemmas, synonym groups,
 * and (when the gloss itself is a pronoun/particle/function word) function families.
 */
function extractGlossTerms(gloss: Gloss): GlossTerms {
  const cached = glossTermsCache.get(gloss);
  if (cached) return cached;

  const content = new Set<string>();
  const synonymGroups = new Set<number>();
  const functionFamilies = new Set<number>();

  for (const rawSense of gloss.senses) {
    // Strip parenthetical clarifications like "(often a large hanging bell)" or "(him)"
    const cleaned = rawSense.replace(/\([^)]*\)/g, " ");

    // Split comma-, semicolon-, and slash-separated alternatives
    const clauses = cleaned.split(/[,;/]/);

    for (const rawClause of clauses) {
      const clause = rawClause.trim();
      if (!clause) continue;

      // Skip explanatory meta-clauses like "as an honorific"
      const lowerClause = clause.toLowerCase();
      if (
        lowerClause.startsWith("as an ") ||
        lowerClause.startsWith("as a ") ||
        lowerClause.startsWith("used ")
      ) {
        continue;
      }

      // Handle explanatory clauses that mention an uppercase rendering like "usually rendered LORD in the KJV"
      if (lowerClause.includes("rendered ")) {
        const renderedMatch = clause.match(/rendered\s+([A-Z]{2,})/);
        if (renderedMatch) {
          const term = renderedMatch[1].toLowerCase();
          content.add(term);
          for (const g of SYNONYM_INDEX.get(term) ?? []) synonymGroups.add(g);
        }
        continue;
      }

      // Strip leading infinitive "to " or article "the " / "a " / "an "
      const stripped = clause.replace(/^(?:to|the|a|an)\s+/i, "").trim();

      const words = stripped.match(WORD_RE) ?? [];
      if (words.length === 0) continue;

      const normalizedWords = words.map(normalizeEnglishWord).filter(Boolean);

      // Check if this short clause directly names a function word / pronoun / negation
      // (e.g., "he", "I", "me", "you", "this", "it", "together", "is not", "there is none", "by means of", "about", "like", "as", "to be")
      if (normalizedWords.length <= 3) {
        if (
          lowerClause === "to be" ||
          lowerClause === "be" ||
          lowerClause === "to exist" ||
          lowerClause === "exist"
        ) {
          for (const f of FUNCTION_INDEX.get("be") ?? []) {
            functionFamilies.add(f);
          }
        }
        for (const w of normalizedWords) {
          if (
            w === "be" ||
            w === "is" ||
            w === "are" ||
            w === "was" ||
            w === "were" ||
            w === "there" ||
            w === "of" ||
            w === "to"
          ) {
            continue;
          }
          const fam = FUNCTION_INDEX.get(w);
          if (fam) {
            for (const f of fam) functionFamilies.add(f);
          }
        }
      }

      // Extract content words
      for (const w of normalizedWords) {
        if (STOP_WORDS.has(w) || GLOSS_META_WORDS.has(w)) continue;
        if (w.length <= 1) continue;
        for (const lemma of englishLemmas(w)) {
          if (STOP_WORDS.has(lemma) || GLOSS_META_WORDS.has(lemma)) continue;
          content.add(lemma);
          for (const g of SYNONYM_INDEX.get(lemma) ?? []) {
            synonymGroups.add(g);
          }
        }
      }
    }
  }

  const result: GlossTerms = { content, synonymGroups, functionFamilies };
  glossTermsCache.set(gloss, result);
  return result;
}

/** Tokenize an array of English verse texts into word and non-word segments with globally unique word indices. */
function tokenizeEnglishVerses(englishTexts: readonly string[]): {
  verses: EnglishSegment[][];
  words: { index: number; raw: string; norm: string; lemmas: string[] }[];
} {
  const verses: EnglishSegment[][] = [];
  const words: {
    index: number;
    raw: string;
    norm: string;
    lemmas: string[];
  }[] = [];
  let nextIndex = 0;

  for (const text of englishTexts) {
    const segments: EnglishSegment[] = [];
    let lastPos = 0;
    WORD_RE.lastIndex = 0;
    let match: RegExpExecArray | null = WORD_RE.exec(text);
    while (match !== null) {
      if (match.index > lastPos) {
        segments.push({ kind: "text", text: text.slice(lastPos, match.index) });
      }
      const raw = match[0];
      const index = nextIndex++;
      segments.push({ kind: "word", text: raw, index });
      words.push({
        index,
        raw,
        norm: normalizeEnglishWord(raw),
        lemmas: englishLemmas(raw),
      });
      lastPos = match.index + raw.length;
      match = WORD_RE.exec(text);
    }
    if (lastPos < text.length) {
      segments.push({ kind: "text", text: text.slice(lastPos) });
    }
    verses.push(segments);
  }

  return { verses, words };
}

/**
 * Align clickable Japanese tokens in a verse row with English words in the corresponding
 * KJV or BSB verse(s) using the chapter's gloss dictionary.
 */
export function alignVerseWords(
  jaTokens: readonly CompactToken[],
  englishTexts: readonly string[],
  glosses: Record<string, Gloss>,
): VerseAlignment {
  const { verses, words } = tokenizeEnglishVerses(englishTexts);
  const jaToEn = new Map<string, Set<number>>();
  const enToJa = new Map<number, Set<string>>();

  // Collect unique glossKeys present in this verse that have a gloss entry
  const verseGlosses: { key: string; terms: GlossTerms }[] = [];
  const seenKeys = new Set<string>();
  for (const token of jaTokens) {
    if (typeof token === "string") continue;
    const key = token[1];
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    const gloss = glosses[key];
    if (!gloss) continue;
    verseGlosses.push({ key, terms: extractGlossTerms(gloss) });
  }

  if (verseGlosses.length === 0 || words.length === 0) {
    return { verses, jaToEn, enToJa };
  }

  // For each English word, find the highest-tier matching Japanese glossKeys.
  // Tier 3 (100): exact/lemma content-word match
  // Tier 2 (70):  synonym/derivational content-word match
  // Tier 1 (50):  function-word / pronoun family match
  for (const word of words) {
    const isStop = STOP_WORDS.has(word.norm);
    let bestTier = 0;
    const matchedKeys: string[] = [];

    // Precompute word's synonym groups and function families
    const wordSynGroups = new Set<number>();
    const wordFuncFamilies = new Set<number>();
    for (const lemma of word.lemmas) {
      for (const g of SYNONYM_INDEX.get(lemma) ?? []) wordSynGroups.add(g);
      for (const f of FUNCTION_INDEX.get(lemma) ?? []) wordFuncFamilies.add(f);
    }
    for (const f of FUNCTION_INDEX.get(word.norm) ?? []) {
      wordFuncFamilies.add(f);
    }

    for (const { key, terms } of verseGlosses) {
      let tier = 0;

      // Tier 3: direct content-word lemma match
      if (!isStop) {
        for (const lemma of word.lemmas) {
          if (terms.content.has(lemma)) {
            tier = 3;
            break;
          }
        }
      }

      // Tier 2: synonym / derivational match on content word
      if (tier === 0 && !isStop && wordSynGroups.size > 0) {
        for (const g of wordSynGroups) {
          if (terms.synonymGroups.has(g)) {
            tier = 2;
            break;
          }
        }
      }

      // Tier 1: function-word / pronoun family match
      if (tier === 0 && wordFuncFamilies.size > 0) {
        for (const f of wordFuncFamilies) {
          if (terms.functionFamilies.has(f)) {
            tier = 1;
            break;
          }
        }
      }

      if (tier > bestTier) {
        bestTier = tier;
        matchedKeys.length = 0;
        matchedKeys.push(key);
      } else if (tier > 0 && tier === bestTier) {
        matchedKeys.push(key);
      }
    }

    if (matchedKeys.length > 0) {
      const enSet = new Set<string>(matchedKeys);
      enToJa.set(word.index, enSet);
      for (const key of matchedKeys) {
        let jaSet = jaToEn.get(key);
        if (!jaSet) {
          jaSet = new Set<number>();
          jaToEn.set(key, jaSet);
        }
        jaSet.add(word.index);
      }
    }
  }

  return { verses, jaToEn, enToJa };
}
