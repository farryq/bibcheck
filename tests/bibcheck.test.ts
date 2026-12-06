import { describe, expect, it } from "vitest";
import {
  auditBibliography,
  buildDemoReport,
  extractTexCitations,
  parseBibtex,
} from "../src/index.js";

describe("bibcheck", () => {
  it("detects duplicate keys, missing fields, invalid years, unescaped LaTeX, undefined cites, and uncited entries", () => {
    const report = buildDemoReport();
    const rules = report.findings.map((f) => f.rule);

    expect(rules).toContain("BIB001-DUPLICATE-KEY");
    expect(rules).toContain("BIB002-MISSING-FIELD");
    expect(rules).toContain("BIB003-INVALID-YEAR");
    expect(rules).toContain("BIB004-UNESCAPED-LATEX");
    expect(rules).toContain("BIB007-UNDEFINED-CITE");
    expect(rules).toContain("BIB008-UNCITED-ENTRY");
  });

  it("detects duplicate DOIs and duplicate titles across different keys", () => {
    const bib = `
@article{k1,
  author = {Doe, Jane},
  title = {A Clean Benchmark Paper for Testing},
  journal = {ICML},
  year = {2025},
  doi = {10.1000/xyz123}
}
@article{k2,
  author = {Doe, Jane},
  title = {A Clean Benchmark Paper for Testing},
  journal = {ICML},
  year = {2025},
  doi = {https://doi.org/10.1000/xyz123}
}
`;
    const entries = parseBibtex(bib);
    const report = auditBibliography(entries, [], 1, 0);
    const rules = report.findings.map((f) => f.rule);
    expect(rules).toContain("BIB005-DUPLICATE-TITLE");
    expect(rules).toContain("BIB006-DUPLICATE-DOI");
  });

  it("passes clean BibTeX + LaTeX paper with zero findings", () => {
    const bib = `
@article{clean2025,
  author = {Ada Lovelace},
  title = {Analytical Engine Notes \\& Benchmarks},
  journal = {Science},
  year = {2025}
}
`;
    const tex = `We build on \\cite{clean2025}. % \\cite{ignored_comment}`;
    const report = auditBibliography(parseBibtex(bib), extractTexCitations(tex), 1, 1);
    expect(report.totalFindings).toBe(0);
  });
});
