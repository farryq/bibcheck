# bibcheck

**Zero-dependency local BibTeX & LaTeX citation auditor.**

Catch duplicate citation keys, duplicate DOIs/titles, missing required BibTeX fields, malformed years, unescaped `&` / `%` in titles, broken `\cite{}` references in `.tex` files, and uncited `.bib` entries before submitting to Nature, NeurIPS, ICML, or IEEE.

## Quick Start

```bash
# Instant zero-config demo
npx @farryq/bibcheck --demo

# Audit a LaTeX paper directory (.bib + .tex)
npx @farryq/bibcheck ./paper

# Audit a single .bib file
npx @farryq/bibcheck references.bib

# CI gate on Error-level citation bugs
npx @farryq/bibcheck ./paper --fail-on-error --format markdown

# Generate standalone HTML audit report
npx @farryq/bibcheck ./paper --format html --out bibcheck-report.html
```

## Rules Checked

- `BIB001-DUPLICATE-KEY` (Error)
- `BIB002-MISSING-FIELD` (Warning)
- `BIB003-INVALID-YEAR` (Warning)
- `BIB004-UNESCAPED-LATEX` (Warning)
- `BIB005-DUPLICATE-TITLE` (Warning)
- `BIB006-DUPLICATE-DOI` (Error)
- `BIB007-UNDEFINED-CITE` (Error)
- `BIB008-UNCITED-ENTRY` (Info)

## GitHub Actions

```yaml
- uses: farryq/bibcheck@v0.1.0
  with:
    path: ./paper
    fail-on-error: "true"
    format: markdown
```

## License

MIT © [farryq](https://github.com/farryq)
