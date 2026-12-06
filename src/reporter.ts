import type { BibReport } from "./auditor.js";

function pad(str: string, width: number): string {
  return str.length >= width ? str.slice(0, width) : str + " ".repeat(width - str.length);
}

export function formatTable(report: BibReport): string {
  const lines: string[] = [];
  lines.push("");
  lines.push("  bibcheck v0.2.0 — BibTeX & LaTeX Citation Auditor");
  lines.push("");
  lines.push(
    `  .bib files: ${report.bibFiles} · .tex files: ${report.texFiles} · Entries: ${report.totalEntries} · Citations: ${report.totalCitations}`
  );
  lines.push(
    `  Errors: ${report.bySeverity.error} · Warnings: ${report.bySeverity.warning} · Info: ${report.bySeverity.info}`
  );

  if (report.findings.length === 0) {
    lines.push("");
    lines.push("  All BibTeX entries and LaTeX citations are clean.");
    lines.push("");
    return lines.join("\n");
  }

  const c1 = 8;
  const c2 = 24;
  const c3 = 20;
  const c4 = 50;
  lines.push("");
  lines.push(`┌${"─".repeat(c1 + 2)}┬${"─".repeat(c2 + 2)}┬${"─".repeat(c3 + 2)}┬${"─".repeat(c4 + 2)}┐`);
  lines.push(`│ ${pad("Level", c1)} │ ${pad("Rule", c2)} │ ${pad("Location", c3)} │ ${pad("Message", c4)} │`);
  lines.push(`├${"─".repeat(c1 + 2)}┼${"─".repeat(c2 + 2)}┼${"─".repeat(c3 + 2)}┼${"─".repeat(c4 + 2)}┤`);

  for (const f of report.findings) {
    const loc = `${f.file}:${f.line}`;
    lines.push(
      `│ ${pad(f.severity.toUpperCase(), c1)} │ ${pad(f.rule, c2)} │ ${pad(loc, c3)} │ ${pad(f.message, c4)} │`
    );
  }
  lines.push(`└${"─".repeat(c1 + 2)}┴${"─".repeat(c2 + 2)}┴${"─".repeat(c3 + 2)}┴${"─".repeat(c4 + 2)}┘`);
  lines.push("");
  return lines.join("\n");
}

export function formatMarkdown(report: BibReport): string {
  const lines: string[] = [
    "## bibcheck — BibTeX & LaTeX Citation Audit",
    "",
    `- **.bib files**: ${report.bibFiles} | **.tex files**: ${report.texFiles} | **Entries**: ${report.totalEntries} | **Citations**: ${report.totalCitations}`,
    `- **Errors**: ${report.bySeverity.error} | **Warnings**: ${report.bySeverity.warning} | **Info**: ${report.bySeverity.info}`,
    "",
  ];
  if (report.findings.length === 0) {
    lines.push("All BibTeX entries and LaTeX citations are clean.");
    return lines.join("\n");
  }
  lines.push("| Level | Rule | Key | Location | Message |");
  lines.push("| --- | --- | --- | --- | --- |");
  for (const f of report.findings) {
    lines.push(
      `| ${f.severity.toUpperCase()} | \`${f.rule}\` | \`${f.key}\` | \`${f.file}:${f.line}\` | ${f.message} |`
    );
  }
  return lines.join("\n");
}

export function formatSarif(report: BibReport): string {
  const sarif = {
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [
      {
        tool: {
          driver: {
            name: "bibcheck",
            version: "0.2.0",
            informationUri: "https://github.com/farryq/bibcheck",
          },
        },
        results: report.findings.map((f) => ({
          ruleId: f.rule,
          level: f.severity === "error" ? "error" : f.severity === "warning" ? "warning" : "note",
          message: { text: f.message },
          locations: [
            {
              physicalLocation: {
                artifactLocation: { uri: f.file },
                region: { startLine: f.line },
              },
            },
          ],
        })),
      },
    ],
  };
  return JSON.stringify(sarif, null, 2);
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function formatHtml(report: BibReport): string {
  const rows = report.findings
    .map(
      (f) =>
        `<tr><td><span class="badge ${f.severity}">${esc(f.severity.toUpperCase())}</span></td><td><code>${esc(f.rule)}</code></td><td><code>${esc(f.key)}</code></td><td><code>${esc(f.file)}:${f.line}</code></td><td>${esc(f.message)}</td></tr>`
    )
    .join("\n");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><title>bibcheck Audit Report</title>
<style>
  body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#0f172a;color:#e2e8f0;margin:0;padding:32px}
  .card{max-width:1080px;margin:0 auto;background:#1e293b;border-radius:12px;padding:24px}
  table{width:100%;border-collapse:collapse;font-size:13px;margin-top:16px}
  th,td{text-align:left;padding:10px;border-bottom:1px solid #334155}
  .badge{padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700}
  .error{background:#dc2626;color:#fff}.warning{background:#ca8a04;color:#fff}.info{background:#2563eb;color:#fff}
  code{background:#0f172a;padding:2px 5px;border-radius:4px}
</style></head><body><div class="card">
<h1>bibcheck — BibTeX &amp; LaTeX Citation Report</h1>
<p>Entries: <strong>${report.totalEntries}</strong> · Citations: <strong>${report.totalCitations}</strong> · Errors: <strong>${report.bySeverity.error}</strong> · Warnings: <strong>${report.bySeverity.warning}</strong></p>
<table><thead><tr><th>Level</th><th>Rule</th><th>Key</th><th>Location</th><th>Message</th></tr></thead>
<tbody>${rows || '<tr><td colspan="5">All citations clean.</td></tr>'}</tbody></table>
</div></body></html>`;
}
