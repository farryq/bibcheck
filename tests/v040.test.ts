import { describe, expect, it } from "vitest";
import { auditBibliography, parseBibtex } from "../src/auditor.js";

describe("bibcheck v0.4.0 rules", () => {
  it("flags BIB011-INVALID-DOI-FORMAT and BIB012-SINGLE-DASH-PAGES", () => {
    const bib = `
@article{doe2025test,
  author = {Doe, Jane},
  title = {Reliable Citation Pipelines},
  journal = {Science},
  year = {2025},
  pages = {101-118},
  doi = {not-a-valid-doi}
}
`;
    const report = auditBibliography(parseBibtex(bib, "refs.bib"), [], 1, 0);
    expect(report.findings.some((f) => f.rule === "BIB011-INVALID-DOI-FORMAT")).toBe(true);
    expect(report.findings.some((f) => f.rule === "BIB012-SINGLE-DASH-PAGES")).toBe(true);
  });
});
