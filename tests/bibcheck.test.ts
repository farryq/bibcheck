import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildDemoReport,
  filterReportWithBaseline,
  formatSarif,
  loadBaseline,
  loadConfig,
  saveBaseline,
  sortAndDedupeBibtex,
} from "../src/index.js";

describe("bibcheck v0.3.0", () => {
  it("detects duplicate keys, missing fields, acronyms, misc IDs & undefined cites", () => {
    const report = buildDemoReport();
    const rules = report.findings.map((f) => f.rule);

    expect(rules).toContain("BIB001-DUPLICATE-KEY");
    expect(rules).toContain("BIB007-UNDEFINED-CITE");
    expect(rules).toContain("BIB009-MISC-MISSING-ID");
    expect(rules).toContain("BIB010-UNBRACED-ACRONYM");
  });

  it("supports baseline diffing, .bibcheckrc.json config, and --sort-bib", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bibcheck-v3-"));
    fs.writeFileSync(
      path.join(tmp, ".bibcheckrc.json"),
      JSON.stringify({ failOnError: true }),
      "utf8"
    );
    expect(loadConfig(tmp).failOnError).toBe(true);

    const demo = buildDemoReport();
    const bl = path.join(tmp, "baseline.json");
    saveBaseline(bl, demo.findings);
    const diff = filterReportWithBaseline(demo, loadBaseline(bl));
    expect(diff.suppressedByBaseline).toBe(demo.totalFindings);
    expect(diff.report.totalFindings).toBe(0);

    const sorted = sortAndDedupeBibtex("@article{z, title={Z}}\n@article{a, title={A}}\n@article{z, title={Z}}");
    expect(sorted.totalEntries).toBe(2);
    expect(sorted.removedDuplicates).toBe(1);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it("emits valid SARIF 2.1.0", () => {
    const sarif = JSON.parse(formatSarif(buildDemoReport()));
    expect(sarif.version).toBe("2.1.0");
    expect(sarif.runs[0].tool.driver.name).toBe("bibcheck");
  });
});
