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
  const entries = report.entries ?? [];
  const keyToUrl = new Map<string, string>();
  for (const e of entries) {
    if (!keyToUrl.has(e.key)) keyToUrl.set(e.key, e.primaryUrl);
  }

  const entryRows = entries
    .map((e, idx) => {
      const statusBadge =
        e.maxSeverity === "clean"
          ? `<span class="badge clean">通过</span>`
          : `<span class="badge ${e.maxSeverity}">${e.maxSeverity === "error" ? "报错" : e.maxSeverity === "warning" ? "警告" : "提示"} (${e.issueCount})</span>`;
      const btns: string[] = [];
      if (e.doiUrl) {
        btns.push(`<a class="btn btn-primary" href="${esc(e.doiUrl)}" target="_blank" rel="noopener noreferrer">DOI 原文 ↗</a>`);
      }
      if (e.arxivUrl) {
        btns.push(`<a class="btn btn-arxiv" href="${esc(e.arxivUrl)}" target="_blank" rel="noopener noreferrer">arXiv ↗</a>`);
      }
      if (e.url && e.url !== e.doiUrl && e.url !== e.arxivUrl) {
        btns.push(`<a class="btn btn-primary" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">直达链接 ↗</a>`);
      }
      btns.push(`<a class="btn btn-scholar" href="${esc(e.scholarUrl)}" target="_blank" rel="noopener noreferrer">Scholar 核验 ↗</a>`);
      const citeHtml =
        e.citedIn && e.citedIn.length > 0
          ? `<div class="cite-list">${e.citedIn
              .map((c) => {
                const locBadge = c.absPath
                  ? `<a class="loc-link" href="vscode://file/${esc(c.absPath)}:${c.line}" title="在编辑器中跳转该行">${esc(c.file)}:L${c.line} ↗</a>`
                  : `<span class="loc-badge">${esc(c.file)}:L${c.line}</span>`;
                const snippet = c.context ? `<span class="cite-ctx">“${esc(c.context)}”</span>` : "";
                return `<div class="cite-item">${locBadge} ${snippet}</div>`;
              })
              .join("")}</div>`
          : `<div class="cite-none">正文未检测到引用位置（如无需引用可考虑删去）</div>`;
      const metaCheckHtml = e.onlineCheck
        ? e.onlineCheck.status === "verified"
          ? `<div class="meta-ok">Crossref 已核验：作者(${esc(e.onlineCheck.matchedAuthors || "一致")}) · 年份(${esc(e.onlineCheck.matchedYear || e.year)}) 一致</div>`
          : `<div class="meta-bad">元数据核验异常：${esc(e.onlineCheck.mismatches.join("；"))}</div>`
        : "";
      return `<tr class="entry-row">
        <td style="text-align:center"><input type="checkbox" class="chk" data-idx="${idx}" /></td>
        <td>${statusBadge}</td>
        <td><div class="title-txt">${esc(e.title)}</div><div class="meta-txt"><code>${esc(e.key)}</code> · 作者：${esc(e.author)} · 期刊/会议：${esc(e.venue || "—")} · 年份：${esc(e.year)}</div>${metaCheckHtml}${citeHtml}</td>
        <td><div class="btn-group">${btns.join("")}</div></td>
      </tr>`;
    })
    .join("\n");

  const findingRows = report.findings
    .map((f) => {
      const openUrl = keyToUrl.get(f.key) || `https://scholar.google.com/scholar?q=${encodeURIComponent(f.key)}`;
      return `<tr>
        <td><span class="badge ${f.severity}">${esc(f.severity.toUpperCase())}</span></td>
        <td><code>${esc(f.rule)}</code></td>
        <td><code>${esc(f.key)}</code></td>
        <td><code>${esc(f.file)}:${f.line}</code></td>
        <td>${esc(f.message)}</td>
        <td><a class="btn btn-mini" href="${esc(openUrl)}" target="_blank" rel="noopener noreferrer">打开原文 ↗</a></td>
      </tr>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8" /><title>bibcheck 论文参考文献排雷与一键核验台</title>
<style>
  *{box-sizing:border-box}
  body{font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Segoe UI",sans-serif;background:#0b1120;color:#e2e8f0;margin:0;padding:28px 20px}
  .wrap{max-width:1120px;margin:0 auto}
  .hero{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:18px;flex-wrap:wrap;gap:12px}
  h1{margin:0 0 6px;font-size:24px;color:#fff}
  .sub{margin:0;font-size:13px;color:#94a3b8}
  .kpis{display:flex;gap:12px;margin-bottom:18px;flex-wrap:wrap}
  .kpi{flex:1;min-width:140px;background:#162033;border:1px solid #26344d;border-radius:12px;padding:12px 16px}
  .kpi-num{font-size:24px;font-weight:800;color:#fff}
  .kpi-lab{font-size:12px;color:#94a3b8;margin-top:2px}
  .kpi.err .kpi-num{color:#f87171}.kpi.warn .kpi-num{color:#fbbf24}.kpi.ok .kpi-num{color:#34d399}
  .card{background:#162033;border:1px solid #26344d;border-radius:14px;padding:20px;margin-bottom:18px}
  h2{margin:0 0 12px;font-size:16px;color:#38bdf8}
  table{width:100%;border-collapse:collapse;font-size:13px}
  th,td{text-align:left;padding:11px 10px;border-bottom:1px solid #24324a;vertical-align:middle}
  th{color:#94a3b8;font-weight:600;font-size:12px}
  .title-txt{font-weight:700;color:#f8fafc;margin-bottom:4px}
  .meta-txt{font-size:12px;color:#94a3b8}
  .badge{display:inline-block;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap}
  .error{background:#dc2626;color:#fff}.warning{background:#d97706;color:#fff}.info{background:#2563eb;color:#fff}.clean{background:#059669;color:#fff}
  code{background:#0b1120;color:#cbd5e1;padding:2px 6px;border-radius:4px;font-size:12px}
  .btn-group{display:flex;gap:6px;flex-wrap:wrap}
  .btn{display:inline-block;text-decoration:none;padding:5px 10px;border-radius:8px;font-size:12px;font-weight:700;white-space:nowrap}
  .btn-primary{background:#2563eb;color:#fff}
  .btn-arxiv{background:#b91c1c;color:#fff}
  .btn-scholar{background:#1e293b;color:#fde047;border:1px solid #475569}
  .btn-mini{background:#1e293b;color:#7dd3fc;border:1px solid #334155;padding:4px 8px}
  .cite-list{margin-top:8px;padding:8px 10px;background:#0f172a;border-left:3px solid #38bdf8;border-radius:6px;display:flex;flex-direction:column;gap:5px}
  .cite-item{font-size:12px;line-height:1.5;color:#cbd5e1}
  .loc-link,.loc-badge{display:inline-block;background:#1e3a5f;color:#7dd3fc;padding:1px 6px;border-radius:4px;font-family:Menlo,monospace;font-size:11px;font-weight:700;text-decoration:none;margin-right:6px}
  .cite-ctx{color:#e2e8f0}
  .cite-none{margin-top:6px;font-size:11px;color:#fbbf24}
  .meta-ok{margin-top:6px;font-size:12px;color:#34d399;font-weight:600}
  .meta-bad{margin-top:6px;font-size:12px;color:#f87171;font-weight:700}
  .chk{width:16px;height:16px;cursor:pointer}
  tr.checked td{opacity:0.5}
</style></head><body><div class="wrap">
  <div class="hero">
    <div>
      <h1>bibcheck · 论文参考文献排雷 &amp; 一键直达原文核验台</h1>
      <p class="sub">100% 本地离线扫描 · 每条文献自动生成 DOI / arXiv / Google Scholar 一键直达链接，亲自核对防 AI 假引用</p>
    </div>
  </div>
  <div class="kpis">
    <div class="kpi"><div class="kpi-num">${report.totalEntries}</div><div class="kpi-lab">扫描文献总数</div></div>
    <div class="kpi err"><div class="kpi-num">${report.bySeverity.error}</div><div class="kpi-lab">严重报错 (Error)</div></div>
    <div class="kpi warn"><div class="kpi-num">${report.bySeverity.warning}</div><div class="kpi-lab">格式警告 (Warning)</div></div>
    <div class="kpi ok"><div class="kpi-num" id="verifiedCount">0 / ${entries.length}</div><div class="kpi-lab">已亲自点开核验</div></div>
  </div>
  <div class="card">
    <h2>1. 全部参考文献一键核验（点击按钮直接打开原文）</h2>
    <table>
      <thead><tr><th style="width:52px;text-align:center">已核</th><th style="width:92px">状态</th><th>文献标题 / Key / 作者年份</th><th style="width:270px">一键打开原文</th></tr></thead>
      <tbody>${entryRows || '<tr><td colspan="4">未检测到 BibTeX 文献条目。</td></tr>'}</tbody>
    </table>
  </div>
  <div class="card">
    <h2>2. 自动排雷问题明细</h2>
    <table>
      <thead><tr><th>级别</th><th>规则</th><th>Key</th><th>位置</th><th>问题描述</th><th>核对</th></tr></thead>
      <tbody>${findingRows || '<tr><td colspan="6">全部参考文献与正文引用均无报错！</td></tr>'}</tbody>
    </table>
  </div>
</div>
<script>
  document.querySelectorAll('.chk').forEach(function(cb){
    cb.addEventListener('change', function(){
      cb.closest('tr').classList.toggle('checked', cb.checked);
      var total = document.querySelectorAll('.chk').length;
      var done = document.querySelectorAll('.chk:checked').length;
      document.getElementById('verifiedCount').textContent = done + ' / ' + total;
    });
  });
</script>
</body></html>`;
}
