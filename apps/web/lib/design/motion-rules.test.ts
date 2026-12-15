import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const web = fileURLToPath(new URL("../..", import.meta.url));
const sources = ["app", "components"].flatMap((dir) =>
  readdirSync(join(web, dir), { recursive: true, encoding: "utf8" })
    .filter((file) => /\.(css|tsx?)$/.test(file))
    .map((file) => ({
      file: join(dir, file),
      text: readFileSync(join(web, dir, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, ""),
    })),
);

/** DESIGN-DIRECTIONS.md section 7: what no animation in the app may use. */
describe("motion rules", () => {
  it.each([
    ["transition: all", /transition(-property)?:\s*all\b|\btransition-all\b/],
    ["ease-in", /\bease-in\b(?!-out)|\beaseIn\b(?!Out)/],
    ["scale(0)", /scale(3d|X|Y)?\(\s*0?\.?0*\s*[,)]|\bscale:\s*["']?0?\.?0*\s*[;,"'}]|\bscale-0\b/],
  ])("nothing uses %s", (_name, banned) => {
    expect(sources.filter(({ text }) => banned.test(text)).map(({ file }) => file)).toEqual([]);
  });
});
