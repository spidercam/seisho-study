import type { CompactToken, CompactVerse, Gloss } from "./chapter.ts";

export const grammar: Record<string, Gloss> = {};
for (const [form, meaning, modern, note] of [
  [
    "なりき",
    "was",
    "だった",
    "なり is the continuative form of the copula なり. The past auxiliary き places the statement in the past.",
  ],
  [
    "ざりき",
    "did not",
    "なかった",
    "ざり is a continuative form of the negative auxiliary ず. The past auxiliary き follows it.",
  ],
  [
    "べからず",
    "must not, cannot",
    "てはいけない／できない",
    "べから is the imperfective form of べし. Adding the negative ず expresses prohibition or impossibility.",
  ],
  [
    "にあらず",
    "is not",
    "ではない",
    "The particle に combines with あら, the imperfective form of あり, and the negative auxiliary ず.",
  ],
  [
    "ずして",
    "without doing",
    "ないで",
    "The negative auxiliary ず connects to the next clause through して.",
  ],
  [
    "ざるべし",
    "probably will not, should not",
    "ないだろう／ないはずだ",
    "ざる is the attributive form of the negative auxiliary ず. The following べし can express expectation or obligation.",
  ],
  [
    "なかれ",
    "do not",
    "するな",
    "なかれ is the imperative form of なし. After a verb or a nominalized action it expresses a prohibition.",
  ],
  [
    "なれば",
    "because it is, when it is",
    "なので／であれば",
    "In a copular construction, なれ is the realis form of なり. The particle ば connects the reason or circumstance to what follows.",
  ],
]) {
  grammar[form] = {
    lemma: form,
    reading: form,
    pos: "Classical grammar",
    senses: [meaning],
    source: "note",
    jisho: form,
    note: `${note} Modern Japanese · ${modern}`,
  };
}
const forms = new RegExp(`(${Object.keys(grammar).join("|")})`, "g");
export function annotatedTokens(tokens: CompactToken[]): CompactToken[] {
  return tokens.flatMap<CompactToken>((token) =>
    typeof token === "string"
      ? token
          .split(forms)
          .filter(Boolean)
          .map(
            (part): CompactToken =>
              Object.hasOwn(grammar, part) ? [part, `grammar:${part}`] : part,
          )
      : [token],
  );
}

export function surface(token: CompactToken) {
  return typeof token === "string" ? token : token[0];
}

export function wordContext(verse: CompactVerse | undefined, key: string) {
  if (!verse?.t.some((t) => typeof t !== "string" && t[1] === key)) return;
  return {
    sentence: verse.t.map(surface).join(""),
    prompt: verse.t
      .map((t) => (typeof t !== "string" && t[1] === key ? "＿＿" : surface(t)))
      .join(""),
  };
}
