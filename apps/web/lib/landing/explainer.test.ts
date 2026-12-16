import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { EXPLAINER, posterFor } from "./explainer";

const pub = join(__dirname, "../../public");

describe("the explainer's files", () => {
  it("ship the Rive file", () => {
    expect(existsSync(join(pub, EXPLAINER.src))).toBe(true);
  });

  it("ship the Rive file as binary, not base64 or JSON", () => {
    const riv = readFileSync(join(pub, EXPLAINER.src));
    expect(riv.subarray(0, 4).toString("latin1")).toBe("RIVE");
  });

  it("serve the installed runtime's own wasm", () => {
    const fromReact = createRequire(require.resolve("@rive-app/react-canvas"));
    const canvas = join(fromReact.resolve("@rive-app/canvas/package.json"), "..");
    const pairs: [string, string][] = [
      [EXPLAINER.wasm, "rive.wasm"],
      [EXPLAINER.wasmFallback, "rive_fallback.wasm"],
    ];
    for (const [served, file] of pairs) {
      const ours = readFileSync(join(pub, served));
      expect(
        ours.equals(readFileSync(join(canvas, file))),
        `${served} is stale: copy it again from @rive-app/canvas`,
      ).toBe(true);
    }
  });

  it.each([1, 2, 3] as const)("have a poster for step %i in every layout and scheme", (step) => {
    for (const layout of ["desktop", "phone"] as const) {
      for (const dark of [false, true]) {
        expect(
          existsSync(join(pub, posterFor(step, layout, dark))),
          posterFor(step, layout, dark),
        ).toBe(true);
      }
    }
  });

  it("use the light phone poster in dark mode, since there is no dark one", () => {
    expect(posterFor(2, "phone", true)).toBe("/landing/rive/poster-phone-step2-light.png");
    expect(posterFor(2, "desktop", true)).toBe("/landing/rive/poster-desktop-step2-dark.png");
  });
});
