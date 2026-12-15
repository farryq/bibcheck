import { describe, expect, it } from "vitest";
import { protectTitleAcronyms } from "../src/index.js";

describe("bibcheck v0.6.0 protectTitleAcronyms", () => {
  it("wraps unprotected uppercase acronyms in BibTeX titles so LaTeX never lowercases them", () => {
    const bib = `@article{smith2026,\n  title = {Scaling LLM Inference on CUDA GPUs with GPT-4},\n  year = {2026}\n}\n`;
    const res = protectTitleAcronyms(bib);
    expect(res.protectedCount).toBe(3);
    expect(res.protectedBib).toContain("{LLM}");
    expect(res.protectedBib).toContain("{CUDA}");
    expect(res.protectedBib).toContain("{GPT-4}");
  });
});
