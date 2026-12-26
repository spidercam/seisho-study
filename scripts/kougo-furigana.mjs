import { fileURLToPath } from "node:url";
import kuromoji from "kuromoji";

const han = /[\p{Script=Han}々]/u;
const kana = /^[ぁ-ゖー]+$/u;

function hiragana(text) {
  return text.replace(/[ァ-ヶ]/gu, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60),
  );
}

export function loadKougoTokenizer() {
  const dicPath = fileURLToPath(
    new URL("./dict/", import.meta.resolve("kuromoji/package.json")),
  );
  return new Promise((resolve, reject) => {
    kuromoji
      .builder({ dicPath })
      .build((error, tokenizer) =>
        error ? reject(error) : resolve(tokenizer),
      );
  });
}

// IPADIC gives the whole inflected word. Match kana literally, leaving
// only the readings for kanji runs (e.g. 取り出した → と / だ).
function wordReadings(surface, reading) {
  if (!reading || !han.test(surface)) return [];
  const runs = [...surface.matchAll(/[\p{Script=Han}々]+/gu)];
  const pattern = hiragana(surface).replace(
    /[\p{Script=Han}々]+/gu,
    "([ぁ-ゖー]+?)",
  );
  if (!/^[ぁ-ゖー\p{Script=Han}々]+$/u.test(hiragana(surface))) return [];
  const match = new RegExp(`^${pattern}$`, "u").exec(hiragana(reading));
  if (!match) return [];
  return runs.map((run, i) => [run.index, run[0], match[i + 1]]);
}

// Readings where a general-purpose dictionary commonly chooses a different
// sense. Apply only to whole gloss spans, never inside a longer compound.
const biblical = {
  琴: "こと",
  聖所: "せいじょ",
  聖別: "せいべつ",
  聖会: "せいかい",
  聖句: "せいく",
  素祭: "そさい",
  罪祭: "ざいさい",
  火祭: "かさい",
  過越: "すぎこし",
  陰府: "よみ",
  御座: "みくら",
  御顔: "みかお",
  御心: "みこころ",
  御手: "みて",
  御足: "みあし",
  御声: "みこえ",
  御怒: "みいか",
  御告: "みつ",
  罪人: "つみびと",
  箱舟: "はこぶね",
  取税人: "しゅぜいにん",
  安息日: "あんそくにち",
  立琴: "たてごと",
  公義: "こうぎ",
  代々: "よよ",
  荒布: "あらぬの",
  歴代志: "れきだいし",
  香柏: "こうはく",
  獣: "けもの",
  務: "つとめ",
  道: "みち",
  大能: "たいのう",
  洗盤: "せんばん",
  一人: "ひとり",
  二人: "ふたり",
  四人: "よにん",
  一千: "いっせん",
  三百: "さんびゃく",
  六百: "ろっぴゃく",
  八百: "はっぴゃく",
  三千: "さんぜん",
  八千: "はっせん",
  二日: "ふつか",
  三日: "みっか",
  四日: "よっか",
  五日: "いつか",
  六日: "むいか",
  七日: "なのか",
  八日: "ようか",
  九日: "ここのか",
  十日: "とおか",
  二十日: "はつか",
  主: "しゅ",
  神: "かみ",
  民: "たみ",
  僕: "しもべ",
  聖: "せい",
  御: "み",
  御国: "みくに",
  御名: "みな",
  御旨: "みむね",
  御子: "みこ",
  御霊: "みたま",
  御言: "みことば",
  御言葉: "みことば",
  御使: "みつかい",
  聖霊: "せいれい",
  律法: "りっぽう",
  永遠: "えいえん",
  燔祭: "はんさい",
  嗣業: "しぎょう",
  救主: "すくいぬし",
  預言者: "よげんしゃ",
  祭司: "さいし",
  牧者: "ぼくしゃ",
  荒野: "あらの",
  杯: "さかずき",
  万軍: "ばんぐん",
};

// The gloss lookup sometimes has two separate buttons for a single word.
// Keep both lookup targets and assign their portions of the word reading.
const compounds = {
  指揮: "し き",
  病人: "びょう にん",
  大空: "おお ぞら",
  裏切: "うら ぎ",
  東風: "ひがし かぜ",
  族長: "ぞく ちょう",
  長男: "ちょう なん",
  出発: "しゅっ ぱつ",
  出産: "しゅっ さん",
  出身: "しゅっ しん",
  実行: "じっ こう",
  行動: "こう どう",
  行列: "ぎょう れつ",
  行程: "こう てい",
  貸主: "かし ぬし",
  飼主: "かい ぬし",
  取引: "とり ひき",
  刈入: "かり い",
  建物: "たて もの",
  持物: "もち もの",
  力強: "ちから づよ",
  有力: "ゆう りょく",
  従者: "じゅう しゃ",
  祭日: "さい じつ",
  日数: "にっ すう",
  花婿: "はな むこ",
  花嫁: "はな よめ",
  自分: "じ ぶん",
  彼女: "かの じょ",
  一緒: "いっ しょ",
  部族: "ぶ ぞく",
  自身: "じ しん",
  宿営: "しゅく えい",
  青銅: "せい どう",
  会見: "かい けん",
  場所: "ば しょ",
  城壁: "じょう へき",
  着物: "き もの",
  放牧: "ほう ぼく",
  住民: "じゅう みん",
  寄留: "き りゅう",
  悪霊: "あく りょう",
  同様: "どう よう",
  場合: "ば あい",
  人間: "にん げん",
  手紙: "て がみ",
  病気: "びょう き",
  主君: "しゅ くん",
  先生: "せん せい",
  宮殿: "きゅう でん",
  仕事: "し ごと",
  牧場: "まき ば",
  御力: "み ちから",
  御手: "み て",
  御顔: "み かお",
};

function stem(gloss) {
  const ending = gloss.lemma.match(/[ぁ-ゖ]+$/u)?.[0];
  const reading = gloss.reading;
  if (!reading || !kana.test(reading)) return;
  return ending && reading.endsWith(ending) && reading !== ending
    ? reading.slice(0, -ending.length)
    : reading;
}

function contextReading(surface, following, previous) {
  if (surface === "言") {
    if (/^[いうえおわっ]/u.test(following)) return "い";
    if (!han.test(previous) && !han.test(following[0] ?? "")) return "ことば";
  }
  if (surface === "下" && following.startsWith("さ")) return "くだ";
  if (surface === "照" && /^[さしすせそ]/u.test(following)) return "てら";
  if (surface === "日" && following.startsWith("ごと")) return "ひ";
  if (surface === "間" && previous === "の") return "あいだ";
  if (surface === "別" && following.startsWith("た")) return "わか";
  if (surface === "汚" && /^[れさしす]/u.test(following)) return "けが";
  if (surface === "者" && (!han.test(previous) || following.startsWith("たち")))
    return "もの";
  if (surface === "命" && !/^[じずぜ]/u.test(following) && !han.test(previous))
    return "いのち";
  if (surface === "生" && following.startsWith("れ")) return "うま";
  if (surface === "悪" && following.startsWith("し")) return "あ";
  return biblical[surface];
}

// Prefer known stem boundaries. When the glosses use kun readings for
// both halves of an on-reading compound, retain the analyzer's whole
// reading and split at a likely syllable boundary (計画 → けい / かく).
function splitReading(reading, left, right) {
  const morae = reading.match(/[^ゃゅょぁぃぅぇぉ][ゃゅょぁぃぅぇぉ]?/gu);
  if (!morae || morae.length < 2) return;
  if (right && reading.endsWith(right) && reading !== right)
    return [reading.slice(0, -right.length), right];
  if (left && reading.startsWith(left) && reading !== left)
    return [left, reading.slice(left.length)];
  const cut =
    morae.length === 3 && !/^[いうくきちつっん]$/u.test(morae[1])
      ? 1
      : Math.ceil(morae.length / 2);
  return [morae.slice(0, cut).join(""), morae.slice(cut).join("")];
}

export function addKougoReadings(text, spans, tokenizer) {
  const readings = new Map();
  let offset = 0;
  for (const word of tokenizer.tokenize(text)) {
    for (const [index, surface, reading] of wordReadings(
      word.surface_form,
      word.reading,
    )) {
      readings.set(offset + index, { surface, reading });
    }
    offset += word.surface_form.length;
  }
  for (let i = 0; i < spans.length; i++) {
    const { token, start, gloss } = spans[i];
    const surface = token[0];
    if (!han.test(surface)) continue;
    const end = start + surface.length;
    const word = readings.get(start);
    if (spans[i + 1]?.start === end) {
      const next = spans[i + 1];
      const pair = surface + next.token[0];
      const split = compounds[pair];
      if (split || pair === word?.surface) {
        const parts =
          split?.split(" ") ??
          splitReading(word.reading, stem(gloss), stem(next.gloss));
        if (parts?.every((part) => kana.test(part))) {
          token.push(parts[0]);
          next.token.push(parts[1]);
          i++;
          continue;
        }
      }
    }
    let pos = start;
    let reading = "";
    while (pos < end) {
      const part = readings.get(pos);
      if (!part) break;
      reading += part.reading;
      pos += part.surface.length;
    }
    const ruby =
      contextReading(surface, text.slice(end), text[start - 1] ?? "") ??
      (pos === end ? reading : stem(gloss));
    if (ruby) token.push(ruby);
  }
}
