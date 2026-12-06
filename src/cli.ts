#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { auditPath, buildDemoReport, sortAndDedupeBibtex } from "./auditor.js";
import { formatHtml, formatMarkdown, formatSarif, formatTable } from "./reporter.js";

function printHelp(): void {
  console.log(`
bibcheck v0.2.0 — Zero-dependency BibTeX & LaTeX citation auditor

Usage:
  bibcheck [path] [options]

Options:
  --sort-bib          Sort .bib file alphabetically by key and remove exact duplicate keys (writes .bak)
  --format <fmt>      Output format: table | json | markdown | html | sarif (default: table)
  --out <file>        Write report to file
  --fail-on-error     Exit with code 1 if any error-level issue is detected
  --fail-on-warning   Exit with code 1 if any error or warning is detected
  --demo              Run a zero-config synthetic demo
  -h, --help          Show help
`);
}

function main(): void {
  const args = process.argv.slice(2);
  if (args.includes("-h") || args.includes("--help")) {
    printHelp();
    process.exit(0);
  }

  let target = ".";
  let sortBib = false;
  let format: "table" | "json" | "markdown" | "html" | "sarif" = "table";
  let outFile: string | undefined;
  let failOnError = false;
  let failOnWarning = false;
  let demo = false;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--sort-bib") sortBib = true;
    else if (a === "--fail-on-error") failOnError = true;
    else if (a === "--fail-on-warning") failOnWarning = true;
    else if (a === "--demo") demo = true;
    else if (a === "--format" && args[i + 1]) {
      const f = args[++i];
      if (f === "table" || f === "json" || f === "markdown" || f === "html" || f === "sarif") {
        format = f;
      }
    } else if (a === "--out" && args[i + 1]) {
      outFile = args[++i];
    } else if (!a.startsWith("-")) {
      target = a;
    }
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

  const report = demo ? buildDemoReport() : auditPath(target);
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
