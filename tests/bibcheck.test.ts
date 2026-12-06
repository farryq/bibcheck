import { describe, expect, it } from "vitest";
import {
  auditBibliography,
  buildDemoReport,
  extractTexCitations,
  formatSarif,
  parseBibtex,
  sortAndDedupeBibtex,
} from "../src/index.js";

describe("bibcheck v0.2.0", () => {
  it("detects duplicate keys, missing fields, invalid years, unescaped LaTeX, unbraced acronyms, missing misc IDs, undefined cites & uncited entries", () => {
    const report = buildDemoReport();
    const rules = report.findings.map((f) => f.rule);

    expect(rules).toContain("BIB001-DUPLICATE-KEY");
    expect(rules).toContain("BIB002-MISSING-FIELD");
    expect(rules).toContain("BIB003-INVALID-YEAR");
    expect(rules).toContain("BIB004-UNESCAPED-LATEX");
    expect(rules).toContain("BIB007-UNDEFINED-CITE");
    expect(rules).toContain("BIB008-UNCITED-ENTRY");
    expect(rules).toContain("BIB009-MISC-MISSING-ID");
    expect(rules).toContain("BIB010-UNBRACED-ACRONYM");
  });

  it("sorts BibTeX entries alphabetically and removes exact duplicate keys", () => {
    const raw = `
@article{zebra2025,
  author = {Zebra, A.},
  title = {Zebra Study},
  journal = {Nature},
  year = {2025}
}

@article{alpha2024,
  author = {Alpha, B.},
  title = {Alpha Study},
  journal = {Science},
  year = {2024}
}

@article{zebra2025,
  author = {Zebra, A.},
  title = {Zebra Study},
  journal = {Nature},
  year = {2025}
}
`;
    const res = sortAndDedupeBibtex(raw);
    expect(res.totalEntries).toBe(2);
    expect(res.removedDuplicates).toBe(1);
    expect(res.formatted.indexOf("alpha2024")).toBeLessThan(res.formatted.indexOf("zebra2025"));
  });

  it("passes clean BibTeX + LaTeX paper with braced acronyms and emits valid SARIF 2.1.0", () => {
    const bib = `
@article{clean2025,
  author = {Ada Lovelace},
  title = {Analytical {LLM} Notes \\& Benchmarks},
  journal = {Science},
  year = {2025}
}
`;
    const tex = `We build on \\cite{clean2025}.`;
    const report = auditBibliography(parseBibtex(bib), extractTexCitations(tex), 1, 1);
    expect(report.totalFindings).toBe(0);

    const sarif = JSON.parse(formatSarif(buildDemoReport()));
    expect(sarif.version).toBe("2.1.0");
    expect(sarif.runs[0].tool.driver.name).toBe("bibcheck");
  });
});
