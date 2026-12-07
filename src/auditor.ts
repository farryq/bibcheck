import fs from "node:fs";
import path from "node:path";

export type Severity = "error" | "warning" | "info";

export interface BibEntry {
  type: string;
  key: string;
  file: string;
  line: number;
  raw: string;
  fields: Record<string, string>;
}

export interface BibFinding {
  file: string;
  line: number;
  rule: string;
  severity: Severity;
  key: string;
  message: string;
}

export interface BibReport {
  bibFiles: number;
  texFiles: number;
  totalEntries: number;
  totalCitations: number;
  totalFindings: number;
  bySeverity: Record<Severity, number>;
  findings: BibFinding[];
}

const SKIP_DIRS = new Set([".git", "node_modules", "dist", "build", ".venv", "__pycache__"]);

const REQUIRED_FIELDS: Record<string, string[]> = {
  article: ["author", "title", "journal", "year"],
  inproceedings: ["author", "title", "booktitle", "year"],
  conference: ["author", "title", "booktitle", "year"],
  book: ["title", "publisher", "year"],
  incollection: ["author", "title", "booktitle", "publisher", "year"],
  phdthesis: ["author", "title", "school", "year"],
  mastersthesis: ["author", "title", "school", "year"],
  techreport: ["author", "title", "institution", "year"],
};

export function parseBibtex(content: string, fileLabel = "references.bib"): BibEntry[] {
  const entries: BibEntry[] = [];
  const len = content.length;
  let i = 0;

  while (i < len) {
    const at = content.indexOf("@", i);
    if (at === -1) break;
    const line = content.slice(0, at).split("\n").length;

    const headerMatch = content.slice(at + 1).match(/^([A-Za-z]+)\s*([{(])/);
    if (!headerMatch) {
      i = at + 1;
      continue;
    }

    const rawType = headerMatch[1].toLowerCase();
    const openDelim = headerMatch[2];
    const closeDelim = openDelim === "{" ? "}" : ")";
    const bodyStart = at + 1 + headerMatch[0].length;

    let depth = 1;
    let pos = bodyStart;
    while (pos < len && depth > 0) {
      const ch = content[pos];
      if (ch === openDelim) depth++;
      else if (ch === closeDelim) depth--;
      pos++;
    }
    i = pos;

    if (rawType === "comment" || rawType === "preamble" || rawType === "string") {
      continue;
    }

    const rawEntry = content.slice(at, pos).trim();
    const body = content.slice(bodyStart, pos - 1);
    const firstComma = body.indexOf(",");
    if (firstComma === -1) continue;

    const key = body.slice(0, firstComma).trim();
    const fieldsStr = body.slice(firstComma + 1);
    const fields: Record<string, string> = {};

    let fp = 0;
    while (fp < fieldsStr.length) {
      while (fp < fieldsStr.length && /[\s,]/.test(fieldsStr[fp])) fp++;
      if (fp >= fieldsStr.length) break;

      const nameMatch = fieldsStr.slice(fp).match(/^([A-Za-z0-9_-]+)\s*=\s*/);
      if (!nameMatch) break;
      const fieldName = nameMatch[1].toLowerCase();
      fp += nameMatch[0].length;

      let value = "";
      if (fieldsStr[fp] === "{") {
        let d = 1;
        fp++;
        const vStart = fp;
        while (fp < fieldsStr.length && d > 0) {
          if (fieldsStr[fp] === "{") d++;
          else if (fieldsStr[fp] === "}") d--;
          fp++;
        }
        value = fieldsStr.slice(vStart, fp - 1).trim();
      } else if (fieldsStr[fp] === '"') {
        fp++;
        const vStart = fp;
        while (fp < fieldsStr.length && fieldsStr[fp] !== '"') {
          if (fieldsStr[fp] === "\\" && fp + 1 < fieldsStr.length) fp++;
          fp++;
        }
        value = fieldsStr.slice(vStart, fp).trim();
        fp++;
      } else {
        const vStart = fp;
        while (fp < fieldsStr.length && fieldsStr[fp] !== "," && fieldsStr[fp] !== "\n") fp++;
        value = fieldsStr.slice(vStart, fp).trim();
      }

      fields[fieldName] = value;
    }

    entries.push({ type: rawType, key, file: fileLabel, line, raw: rawEntry, fields });
  }

  return entries;
}

export function sortAndDedupeBibtex(content: string): {
  formatted: string;
  totalEntries: number;
  removedDuplicates: number;
} {
  const entries = parseBibtex(content);
  const seen = new Set<string>();
  const unique: BibEntry[] = [];
  let removedDuplicates = 0;

  for (const e of entries) {
    if (seen.has(e.key)) {
      removedDuplicates++;
      continue;
    }
    seen.add(e.key);
    unique.push(e);
  }

  unique.sort((a, b) => a.key.localeCompare(b.key));
  return {
    formatted: unique.map((e) => e.raw).join("\n\n") + (unique.length > 0 ? "\n" : ""),
    totalEntries: unique.length,
    removedDuplicates,
  };
}

export function extractTexCitations(
  texContent: string,
  fileLabel = "main.tex"
): Array<{ key: string; file: string; line: number }> {
  const citations: Array<{ key: string; file: string; line: number }> = [];
  const lines = texContent.split(/\r?\n/);
  const citeRegex = /\\(?:[a-zA-Z]*cite[a-zA-Z]*\*?)(?:\[[^\]]*\]){0,2}\{([^}]+)\}/g;

  lines.forEach((raw, idx) => {
    const noComment = raw.replace(/(^|[^\\])%.*/, "$1");
    let m: RegExpExecArray | null;
    const re = new RegExp(citeRegex.source, "g");
    while ((m = re.exec(noComment)) !== null) {
      const keys = m[1]
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean);
      for (const k of keys) {
        citations.push({ key: k, file: fileLabel, line: idx + 1 });
      }
    }
  });

  return citations;
}

function normalizeTitle(title: string): string {
  return title
    .replace(/[{}]/g, "")
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function findUnbracedAcronym(title: string): string | null {
  // Remove braced groups like {LLM} or {DNA} before checking for bare ALL-CAPS acronyms
  const unbraced = title.replace(/\{[^{}]*\}/g, " ");
  const m = unbraced.match(/\b([A-Z]{2,6})\b/);
  if (!m) return null;
  const word = m[1];
  if (["II", "III", "IV", "VI"].includes(word)) return null;
  return word;
}

export function auditBibliography(
  entries: BibEntry[],
  citations: Array<{ key: string; file: string; line: number }> = [],
  bibFiles = 1,
  texFiles = 0
): BibReport {
  const findings: BibFinding[] = [];
  const seenKeys = new Map<string, BibEntry>();
  const seenTitles = new Map<string, BibEntry>();
  const seenDois = new Map<string, BibEntry>();

  for (const entry of entries) {
    if (seenKeys.has(entry.key)) {
      const first = seenKeys.get(entry.key)!;
      findings.push({
        file: entry.file,
        line: entry.line,
        rule: "BIB001-DUPLICATE-KEY",
        severity: "error",
        key: entry.key,
        message: `Duplicate citation key "${entry.key}" (first defined at ${first.file}:${first.line}).`,
      });
    } else {
      seenKeys.set(entry.key, entry);
    }

    const req = REQUIRED_FIELDS[entry.type];
    if (req) {
      for (const field of req) {
        if (!entry.fields[field] || !entry.fields[field].trim()) {
          findings.push({
            file: entry.file,
            line: entry.line,
            rule: "BIB002-MISSING-FIELD",
            severity: "warning",
            key: entry.key,
            message: `@${entry.type} "${entry.key}" is missing required field "${field}".`,
          });
        }
      }
    }

    if (entry.type === "misc" && !entry.fields.eprint && !entry.fields.doi && !entry.fields.url) {
      findings.push({
        file: entry.file,
        line: entry.line,
        rule: "BIB009-MISC-MISSING-ID",
        severity: "warning",
        key: entry.key,
        message: `@misc "${entry.key}" has no eprint, doi, or url identifier.`,
      });
    }

    if (entry.fields.year && !/^\d{4}$/.test(entry.fields.year.trim())) {
      findings.push({
        file: entry.file,
        line: entry.line,
        rule: "BIB003-INVALID-YEAR",
        severity: "warning",
        key: entry.key,
        message: `Malformed year "${entry.fields.year}" (expected 4-digit YYYY).`,
      });
    }

    if (entry.fields.title && /(^|[^\\])[&%]/.test(entry.fields.title)) {
      findings.push({
        file: entry.file,
        line: entry.line,
        rule: "BIB004-UNESCAPED-LATEX",
        severity: "warning",
        key: entry.key,
        message: `Unescaped "&" or "%" in title of "${entry.key}" can break LaTeX compilation.`,
      });
    }

    if (entry.fields.title) {
      const acr = findUnbracedAcronym(entry.fields.title);
      if (acr) {
        findings.push({
          file: entry.file,
          line: entry.line,
          rule: "BIB010-UNBRACED-ACRONYM",
          severity: "info",
          key: entry.key,
          message: `Unbraced acronym "${acr}" in title may be lowercased by BibTeX styles; wrap as {${acr}}.`,
        });
      }

      const norm = normalizeTitle(entry.fields.title);
      if (norm.length >= 12) {
        if (seenTitles.has(norm)) {
          const prev = seenTitles.get(norm)!;
          if (prev.key !== entry.key) {
            findings.push({
              file: entry.file,
              line: entry.line,
              rule: "BIB005-DUPLICATE-TITLE",
              severity: "warning",
              key: entry.key,
              message: `Possible duplicate paper: title matches "${prev.key}" (${prev.file}:${prev.line}).`,
            });
          }
        } else {
          seenTitles.set(norm, entry);
        }
      }
    }

    if (entry.fields.doi) {
      const normDoi = entry.fields.doi.trim().toLowerCase().replace(/^https?:\/\/doi\.org\//, "");
      if (!/^10\.\d{4,9}\/\S+$/.test(normDoi)) {
        findings.push({
          file: entry.file,
          line: entry.line,
          rule: "BIB011-INVALID-DOI-FORMAT",
          severity: "warning",
          key: entry.key,
          message: `Malformed DOI "${entry.fields.doi}" (expected format 10.xxxx/...).`,
        });
      }
      if (seenDois.has(normDoi)) {
        const prev = seenDois.get(normDoi)!;
        if (prev.key !== entry.key) {
          findings.push({
            file: entry.file,
            line: entry.line,
            rule: "BIB006-DUPLICATE-DOI",
            severity: "error",
            key: entry.key,
            message: `Duplicate DOI "${normDoi}" already used by "${prev.key}".`,
          });
        }
      } else {
        seenDois.set(normDoi, entry);
      }
    }

    if (entry.fields.pages && /^\d+-\d+$/.test(entry.fields.pages.trim())) {
      findings.push({
        file: entry.file,
        line: entry.line,
        rule: "BIB012-SINGLE-DASH-PAGES",
        severity: "info",
        key: entry.key,
        message: `Page range "${entry.fields.pages}" uses a single hyphen; use LaTeX en-dash ("--") instead.`,
      });
    }
  }

  if (texFiles > 0) {
    const citedKeys = new Set<string>();
    for (const c of citations) {
      citedKeys.add(c.key);
      if (!seenKeys.has(c.key)) {
        findings.push({
          file: c.file,
          line: c.line,
          rule: "BIB007-UNDEFINED-CITE",
          severity: "error",
          key: c.key,
          message: `Citation "\\cite{${c.key}}" not found in any .bib file.`,
        });
      }
    }

    for (const entry of entries) {
      if (!citedKeys.has(entry.key)) {
        findings.push({
          file: entry.file,
          line: entry.line,
          rule: "BIB008-UNCITED-ENTRY",
          severity: "info",
          key: entry.key,
          message: `Entry "${entry.key}" is never cited in any scanned .tex file.`,
        });
      }
    }
  }

  const bySeverity: Record<Severity, number> = { error: 0, warning: 0, info: 0 };
  for (const f of findings) bySeverity[f.severity]++;

  return {
    bibFiles,
    texFiles,
    totalEntries: entries.length,
    totalCitations: citations.length,
    totalFindings: findings.length,
    bySeverity,
    findings,
  };
}

export function auditPath(targetPath: string): BibReport {
  const abs = path.resolve(targetPath);
  const stat = fs.statSync(abs);
  const bibPaths: string[] = [];
  const texPaths: string[] = [];

  if (stat.isFile()) {
    if (abs.toLowerCase().endsWith(".bib")) bibPaths.push(abs);
    else if (abs.toLowerCase().endsWith(".tex")) texPaths.push(abs);
  } else {
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (SKIP_DIRS.has(entry.name)) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.isFile()) {
          const lower = entry.name.toLowerCase();
          if (lower.endsWith(".bib")) bibPaths.push(full);
          else if (lower.endsWith(".tex")) texPaths.push(full);
        }
      }
    };
    walk(abs);
  }

  const baseDir = stat.isDirectory() ? abs : path.dirname(abs);
  const entries: BibEntry[] = [];
  const citations: Array<{ key: string; file: string; line: number }> = [];

  for (const bp of bibPaths.sort()) {
    const rel = path.relative(baseDir, bp) || path.basename(bp);
    entries.push(...parseBibtex(fs.readFileSync(bp, "utf8"), rel));
  }
  for (const tp of texPaths.sort()) {
    const rel = path.relative(baseDir, tp) || path.basename(tp);
    citations.push(...extractTexCitations(fs.readFileSync(tp, "utf8"), rel));
  }

  return auditBibliography(entries, citations, bibPaths.length, texPaths.length);
}

export function buildDemoReport(): BibReport {
  const demoBib = `
@article{vaswani2017attention,
  author = {Vaswani, Ashish and Shazeer, Noam},
  title = {Attention Is All You Need},
  journal = {NeurIPS},
  year = {2017},
  doi = {10.48550/arXiv.1706.03762}
}

@article{vaswani2017attention,
  author = {Vaswani, Ashish},
  title = {Attention Is All You Need},
  journal = {NeurIPS},
  year = {2017}
}

@inproceedings{smith2025scaling,
  author = {Smith, Jane},
  title = {Scaling LLM & 100% Sparse Models},
  year = {2025a}
}

@misc{preprint2026draft,
  author = {Chen, Wei},
  title = {Unpublished Notes},
  year = {2026}
}
`;
  const demoTex = `
\\section{Introduction}
Transformers changed sequence modeling~\\cite{vaswani2017attention, missing2026ref}.
Recent scaling studies~\\citep{smith2025scaling} confirm this trend.
`;
  const entries = parseBibtex(demoBib, "references.bib");
  const citations = extractTexCitations(demoTex, "paper.tex");
  return auditBibliography(entries, citations, 1, 1);
}
