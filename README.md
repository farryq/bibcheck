# bibcheck

**Zero-dependency local BibTeX & LaTeX citation auditor.**

## What's New in v0.2.0

- **Auto-Sort & Deduplicate (`--sort-bib`)**: Alphabetically sort `.bib` entries by key and remove exact duplicate keys (with automatic `.bak` backup).
- **SARIF 2.1.0 Output (`--format sarif`)**: Native GitHub Code Scanning integration.
- **2 New Academic Rules**: `BIB009-MISC-MISSING-ID` (catches `@misc`/preprints missing `eprint`/`doi`/`url`) and `BIB010-UNBRACED-ACRONYM` (catches bare `LLM`/`GPU`/`DNA` acronyms that BibTeX styles lowercase).

## Quick Start

```bash
# Instant zero-config demo
npx @farryq/bibcheck --demo

# Audit a LaTeX paper directory (.bib + .tex)
npx @farryq/bibcheck ./paper --fail-on-error

# Sort & deduplicate references.bib in-place
npx @farryq/bibcheck references.bib --sort-bib
```

## License

MIT © [farryq](https://github.com/farryq)
