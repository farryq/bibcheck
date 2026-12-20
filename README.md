# bibcheck

[![npm version](https://img.shields.io/npm/v/@farryq/bibcheck.svg)](https://www.npmjs.com/package/@farryq/bibcheck)
[![CI](https://github.com/farryq/bibcheck/actions/workflows/ci.yml/badge.svg)](https://github.com/farryq/bibcheck/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Zero-dependency local BibTeX & LaTeX citation auditor.**

## What's New in v0.5.0

- **Interactive HTML Verification Console (`--format html`)**: Every BibTeX entry gets 1-click **`DOI` / `arXiv` / `Google Scholar`** buttons, exact `.tex` citation line & surrounding sentence context (with `vscode://` jump links), and personal "verified" checkboxes to inspect every reference with your own eyes.
- **Online Metadata Verification (`--verify-online`)**: Opt-in zero-dependency Crossref API verification checking real published **author, title, year & venue** against your `.bib` entries to catch AI-hallucinated or mismatched citations (`BIB013-METADATA-MISMATCH`, `BIB014-UNVERIFIED-PAPER`).
- **Auto-Sort & Deduplicate (`--sort-bib`)**: Alphabetically sort `.bib` entries by key and remove exact duplicate keys (with automatic `.bak` backup).
- **SARIF 2.1.0 Output (`--format sarif`)**: Native GitHub Code Scanning integration.

## Quick Start

```bash
# Generate interactive HTML audit + 1-click open-paper report with Crossref verification
npx @farryq/bibcheck ./paper --verify-online --format html --out report.html

# Instant zero-config demo
npx @farryq/bibcheck --demo --format html --out demo.html

# Audit a LaTeX paper directory (.bib + .tex)
npx @farryq/bibcheck ./paper --fail-on-error

# Sort & deduplicate references.bib in-place
npx @farryq/bibcheck references.bib --sort-bib
```

## License

MIT © [farryq](https://github.com/farryq)
