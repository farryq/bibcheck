#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { auditPath, buildDemoReport, sortAndDedupeBibtex, verifyReportOnline } from "./auditor.js";
import { filterReportWithBaseline, loadBaseline, loadConfig, saveBaseline } from "./baseline.js";
import { formatHtml, formatMarkdown, formatSarif, formatTable } from "./reporter.js";

function printHelp(): void {
  console.log(`
bibcheck v0.3.0 — Zero-dependency BibTeX & LaTeX citation auditor

Usage:
  bibcheck [path] [options]

Options:
  --sort-bib              Sort .bib file alphabetically by key and remove exact duplicate keys (writes .bak)
  --config <file>         Path to .bibcheckrc.json config file
  --save-baseline <file>  Save current findings as a baseline JSON file
  --baseline <file>       Only report new findings not present in baseline JSON
  --format <fmt>          Output format: table | json | markdown | html | sarif (default: table)
  --out <file>            Write report to file
  --fail-on-error         Exit with code 1 if any error-level issue is detected
  --fail-on-warning       Exit with code 1 if any error or warning is detected
  --verify-online         Verify author, title, year & venue against Crossref API (opt-in)
  --demo                  Run a zero-config synthetic demo
  -h, --help              Show help
`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.includes("-h") || args.includes("--help")) {
    printHelp();
    process.exit(0);
  }

  let target = ".";
  let sortBib = false;
  let format: "table" | "json" | "markdown" | "html" | "sarif" = "table";
  let outFile: string | undefined;
  let configPath: string | undefined;
  let saveBaselinePath: string | undefined;
  let baselinePath: string | undefined;
  let failOnError = false;
  let failOnWarning = false;
  let verifyOnline = false;
  let demo = false;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--sort-bib") sortBib = true;
    else if (a === "--fail-on-error") failOnError = true;
    else if (a === "--fail-on-warning") failOnWarning = true;
    else if (a === "--verify-online") verifyOnline = true;
    else if (a === "--demo") demo = true;
    else if (a === "--config" && args[i + 1]) configPath = args[++i];
    else if (a === "--save-baseline" && args[i + 1]) saveBaselinePath = args[++i];
    else if (a === "--baseline" && args[i + 1]) baselinePath = args[++i];
    else if (a === "--format" && args[i + 1]) {
      const f = args[++i];
      if (f === "table" || f === "json" || f === "markdown" || f === "html" || f === "sarif") {
        format = f;
      }
    } else if (a === "--out" && args[i + 1]) outFile = args[++i];
    else if (!a.startsWith("-")) target = a;
  }

  if (sortBib) {
    const abs = path.resolve(target);
    const original = fs.readFileSync(abs, "utf8");
    const res = sortAndDedupeBibtex(original);
    fs.writeFileSync(`${abs}.bak`, original, "utf8");
    fs.writeFileSync(abs, res.formatted, "utf8");
    console.log(
      `Sorted ${res.totalEntries} entries in ${target} (removed ${res.removedDuplicates} duplicate key(s), backup saved to ${target}.bak).`
    );
    process.exit(0);
  }

  let report = demo
    ? buildDemoReport()
    : (() => {
        const baseDir = fs.statSync(path.resolve(target)).isDirectory()
          ? path.resolve(target)
          : path.dirname(path.resolve(target));
        const cfg = loadConfig(baseDir, configPath);
        if (cfg.failOnError) failOnError = true;
        if (cfg.failOnWarning) failOnWarning = true;
        if (!baselinePath && cfg.baseline) baselinePath = cfg.baseline;
        return auditPath(target);
      })();

  if (!demo && saveBaselinePath) {
    const saved = saveBaseline(saveBaselinePath, report.findings);
    console.log(`Saved baseline with ${saved.count} finding(s) to ${saveBaselinePath}`);
  }

  if (!demo && baselinePath && fs.existsSync(baselinePath)) {
    report = filterReportWithBaseline(report, loadBaseline(baselinePath)).report;
  }

  if (verifyOnline) {
    report = await verifyReportOnline(report);
  }

  const rendered =
    format === "json"
      ? JSON.stringify(report, null, 2)
      : format === "markdown"
        ? formatMarkdown(report)
        : format === "html"
          ? formatHtml(report)
          : format === "sarif"
            ? formatSarif(report)
            : formatTable(report);

  if (outFile) {
    fs.writeFileSync(outFile, rendered, "utf8");
    console.log(`Wrote report to ${outFile}`);
  } else {
    console.log(rendered);
  }

  if (!demo) {
    if (failOnError && report.bySeverity.error > 0) process.exit(1);
    if (failOnWarning && (report.bySeverity.error > 0 || report.bySeverity.warning > 0)) {
      process.exit(1);
    }
  }
}

main();
