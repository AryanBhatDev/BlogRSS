/** Matched characters of a name, as [start, end) positions. Sorted, never touching. */
export type Ranges = [start: number, end: number][];

export interface Match {
  /** Higher is a better match. Comparable between names for the same query. */
  score: number;
  ranges: Ranges;
}

const START_OF_NAME = 3;
const START_OF_WORD = 2;
const ELSEWHERE = 1;
const WHOLE_NAME = 4;

/**
 * Matches a name against what was typed in the command palette, or returns
 * null. Every word typed has to be in the name: as part of it, or as the
 * first letters of its words ("wd" finds "Weekly Digest"). Case and accents
 * don't count.
 */
export function match(text: string, query: string): Match | null {
  const terms = fold(query).text.split(/\s+/).filter(Boolean);
  if (terms.length === 0) return { score: 0, ranges: [] };
  const name = fold(text);

  let score = 0;
  const matched = new Set<number>();
  for (const term of terms) {
    const found = findTerm(name, term);
    if (!found) return null;
    score += found.score;
    for (const index of found.indexes) matched.add(index);
  }
  return {
    score: name.text.trim() === terms.join(" ") ? WHOLE_NAME : score / terms.length,
    ranges: toRanges(name, matched),
  };
}

/** Splits a name into its matched and unmatched parts, in order. */
export function emphasise(text: string, ranges: Ranges) {
  const parts: { start: number; text: string; matched: boolean }[] = [];
  const add = (start: number, end: number, matched: boolean) => {
    if (end > start) parts.push({ start, text: text.slice(start, end), matched });
  };
  let at = 0;
  for (const [start, end] of ranges) {
    add(at, start, false);
    add(start, end, true);
    at = end;
  }
  add(at, text.length, false);
  return parts;
}

interface Folded {
  text: string;
  /** Where each folded character starts in the original. */
  starts: number[];
  length: number;
}

/** Lower case without accents, remembering where each character came from. */
function fold(original: string): Folded {
  let text = "";
  const starts: number[] = [];
  let at = 0;
  for (const char of original) {
    const plain = char.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    text += plain;
    for (let i = 0; i < plain.length; i++) starts.push(at);
    at += char.length;
  }
  return { text, starts, length: original.length };
}

function findTerm({ text }: Folded, term: string) {
  const places: number[] = [];
  for (let i = text.indexOf(term); i !== -1; i = text.indexOf(term, i + 1)) places.push(i);
  const words = [...text.matchAll(/[\p{L}\p{N}]+/gu)].map((word) => word.index);

  const run = (start: number) => Array.from({ length: term.length }, (_, i) => start + i);
  if (places[0] === 0) return { score: START_OF_NAME, indexes: run(0) };
  const atWord = places.find((place) => words.includes(place));
  if (atWord !== undefined) return { score: START_OF_WORD, indexes: run(atWord) };
  if (places[0] !== undefined) return { score: ELSEWHERE, indexes: run(places[0]) };

  const initials = words.map((word) => text[word]).join("");
  const first = initials.indexOf(term);
  if (first === -1) return null;
  return { score: ELSEWHERE, indexes: words.slice(first, first + term.length) };
}

function toRanges({ starts, length }: Folded, matched: Set<number>): Ranges {
  const ranges: Ranges = [];
  for (const index of [...matched].sort((a, b) => a - b)) {
    const start = starts[index] ?? length;
    // Up to the next character, so an accent stored on its own comes along.
    const end = starts.find((next) => next > start) ?? length;
    const last = ranges.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else ranges.push([start, end]);
  }
  return ranges;
}
