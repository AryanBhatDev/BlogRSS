import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const stylesheetPath = fileURLToPath(new URL("../../app/globals.css", import.meta.url));

/** The global stylesheet with comments removed. */
export function readStylesheet(): string {
  return readFileSync(stylesheetPath, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
}

/** Custom properties declared in a block, keyed by name without the leading dashes. */
export type Declarations = Map<string, string>;

/**
 * Every innermost `selector { declarations }` block, in source order.
 * Blocks nested in an at-rule are returned with the at-rule's prelude joined
 * to the selector, e.g. `@media (prefers-reduced-motion: reduce) :root`.
 */
export function readBlocks(css: string): { selector: string; decls: Declarations }[] {
  const blocks: { selector: string; decls: Declarations }[] = [];
  const stack: string[] = [];
  let buffer = "";
  for (const char of css) {
    if (char === "{") {
      stack.push((buffer.split(";").pop() ?? "").replace(/\s+/g, " ").trim());
      buffer = "";
    } else if (char === "}") {
      const selector = stack.join(" ");
      const decls: Declarations = new Map();
      for (const match of buffer.matchAll(/--([\w-]+)\s*:\s*([^;]+);?/g)) {
        decls.set(match[1] as string, (match[2] as string).trim());
      }
      if (decls.size > 0) blocks.push({ selector, decls });
      stack.pop();
      buffer = "";
    } else {
      buffer += char;
    }
  }
  return blocks;
}

/** The declarations of every block whose selector matches exactly, merged in source order. */
export function declarationsFor(css: string, selector: string): Declarations {
  const merged: Declarations = new Map();
  for (const block of readBlocks(css)) {
    if (block.selector === selector) {
      for (const [name, value] of block.decls) merged.set(name, value);
    }
  }
  return merged;
}
