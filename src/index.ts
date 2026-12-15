export {
  parseBibtex,
  sortAndDedupeBibtex,
  protectTitleAcronyms,
  extractTexCitations,
  auditBibliography,
  auditPath,
  buildDemoReport,
  type AcronymProtectionResult,
  type Severity,
  type BibEntry,
  type BibFinding,
  type BibReport,
} from "./auditor.js";

export { formatTable, formatMarkdown, formatHtml, formatSarif } from "./reporter.js";
export {
  findingFingerprint,
  saveBaseline,
  loadBaseline,
  filterReportWithBaseline,
  loadConfig,
  type BibcheckConfig,
  type BaselineFile,
} from "./baseline.js";
