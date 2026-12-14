import { describe, expect, it } from "vitest";
import { auditBibliography, parseBibtex } from "../src/auditor.js";

describe("bibcheck v0.5.0 rules", () => {
  it("flags BIB013-IMPLAUSIBLE-YEAR and BIB014-ONLINE-MISSING-URL", () => {
    const bib = `
@online{docs2099,
  author = {Team},
  title = {Future Spec},
  year = {2099}
}
`;
    const rep = auditBibliography(parseBibtex(bib, "refs.bib"), [], 1, 0);
    expect(rep.findings.some((f) => f.rule === "BIB013-IMPLAUSIBLE-YEAR")).toBe(true);
    expect(rep.findings.some((f) => f.rule === "BIB014-ONLINE-MISSING-URL")).toBe(true);
  });
});
