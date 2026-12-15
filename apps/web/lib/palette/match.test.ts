import { describe, expect, test } from "vitest";
import { emphasise, match } from "./match";

/** The text with its matched characters in brackets. */
function marked(text: string, query: string) {
  const found = match(text, query);
  if (!found) return null;
  return emphasise(text, found.ranges)
    .map((part) => (part.matched ? `[${part.text}]` : part.text))
    .join("");
}

/** Which of the names the palette would put first. */
function best(query: string, ...names: string[]) {
  return names
    .map((name) => ({ name, score: match(name, query)?.score ?? -1 }))
    .sort((a, b) => b.score - a.score)[0]?.name;
}

describe("match", () => {
  test.each([
    ["Field Notes", "field", "[Field] Notes"],
    ["Field Notes", "NOTES", "Field [Notes]"],
    ["Field Notes", "note fi", "[Fi]eld [Note]s"],
    ["Daring Fireball", "ball", "Daring Fire[ball]"],
    ["Field Notes", "  field  ", "[Field] Notes"],
    // Initials.
    ["Weekly Digest", "wd", "[W]eekly [D]igest"],
    ["The Old Reader", "or", "The [O]ld [R]eader"],
    // Accents don't have to be typed, whichever way the name stores them.
    ["Café Culture", "cafe", "[Café] Culture"],
    ["Café Culture", "cafe", "[Café] Culture"],
    // Marks land on the right characters after ones that change length.
    ["🦊 İstanbul Eats", "eats", "🦊 İstanbul [Eats]"],
    ["日本語ブログ", "ブログ", "日本語[ブログ]"],
    ["Field Notes", "", "Field Notes"],
  ])("%s, searched for “%s”", (text, query, expected) => {
    expect(marked(text, query)).toBe(expected);
  });

  test("every word has to be there", () => {
    expect(match("Field Notes", "field guide")).toBeNull();
    expect(match("Field Notes", "fxn")).toBeNull();
  });

  test("the start of a name beats the start of a word, which beats the middle", () => {
    expect(best("go", "Algorithms", "Let's Go", "Go Blog")).toBe("Go Blog");
    expect(best("go", "Algorithms", "Let's Go")).toBe("Let's Go");
    // The word start is marked, not the earlier middle.
    expect(marked("Algo Go", "go")).toBe("Algo [Go]");
  });

  test("a whole name beats one that only starts with it", () => {
    expect(best("design", "Design Matters", "Design")).toBe("Design");
  });
});
