export {
  parseBibtex,
  sortAndDedupeBibtex,
  extractTexCitations,
  auditBibliography,
  auditPath,
  buildDemoReport,
  type Severity,
  type BibEntry,
  type BibFinding,
  type BibReport,
} from "./auditor.js";

export { formatTable, formatMarkdown, formatHtml, formatSarif } from "./reporter.js";
