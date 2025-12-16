# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build Commands

```bash
npm install          # Install dependencies
npm run build        # Compile TypeScript to dist/
npm test             # Run tests with vitest
node dist/index.js   # Run the CLI
```

## Project Overview

SpecLink is a CLI tool that links documentation to code by answering "what code implements this spec section?"

## Core Concepts

- **Section**: A markdown heading with ID attribute (e.g., `## Auth {#auth}`)
- **Binding**: A code comment referencing a section (e.g., `// @spec:auth.login`)
- **Reference**: A markdown link between sections (e.g., `[Login](#auth.login)`)

## Architecture

```
src/
├── index.ts              # Entry point (#!/usr/bin/env node)
├── cli.ts                # Commander.js setup
├── core/
│   ├── types.ts          # Section, Binding, Reference, Config interfaces
│   ├── config.ts         # Loads .speclink.yaml with defaults
│   ├── discovery.ts      # Finds spec files (md with spec: frontmatter) and code files
│   └── parser.ts         # Extracts sections, references, and @spec: bindings
└── commands/
    ├── list.ts           # Lists all sections from spec files
    ├── query.ts          # Finds bindings matching a section pattern (supports globs)
    └── verify.ts         # Validates all bindings and references exist
```

## CLI Commands

```bash
speclink list [dir]              # List all sections in spec files
speclink query <id> [dir]        # Find code bindings (supports globs like "auth.*")
speclink verify [dir]            # Validate all @spec: bindings and markdown links
```

## Exit Codes

- 0: Success
- 1: Broken links (verify) or no matches (query)
- 2: Invalid arguments or config

## Configuration

Optional `.speclink.yaml`:
```yaml
specs: ./specs           # Where to find spec files
code: ./src              # Where to find code files
extensions: [.ts, .py]   # File extensions to scan
ignore: ["*.test.ts"]    # Additional ignore patterns
```

Default extensions: `.ts`, `.js`, `.py`, `.go`, `.rs`, `.c`, `.cpp`, `.h`, `.java`, `.rb`, `.swift`, `.kt`

Default ignores: `.gitignore` patterns, `node_modules`, `vendor`, `.git`, `dist`, `build`
