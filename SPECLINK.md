---
spec: speclink
version: 1.0.0
---

# SpecLink {#speclink}

A CLI tool that links documentation to code. It answers: "what code implements this spec section?"

## Data Model {#model}

### Section {#model.section}

A heading in a markdown file with an ID attribute.

```markdown
## Authentication {#auth}
### Login {#auth.login}
```

Section IDs are hierarchical by convention: `auth`, `auth.login`, `auth.login.oauth`.

### Binding {#model.binding}

A code comment that references a section.

```
// @spec:auth.login
```

Works in any language. The tool scans for the pattern `@spec:` followed by a section ID.

### Reference {#model.ref}

A markdown link between sections.

```markdown
See [Login](#auth.login) for details.
See [External Spec](other.md#section) for cross-file refs.
```

## Spec File Format {#format}

Standard markdown with:

1. YAML frontmatter (required: `spec`, `version`)
2. Headings with ID attributes (`{#id}`)
3. Standard markdown links for references

```markdown
---
spec: my-feature
version: 1.0.0
---

# My Feature {#feature}

Overview of the feature.

## Subfeature {#feature.sub}

Details here. See [Other Section](#feature.other).

## Other Section {#feature.other}

More details.
```

## CLI {#cli}

### speclink verify {#cli.verify}

```
speclink verify [dir]
```

Scans the directory for:
- Spec files (`.md` with `spec:` frontmatter)
- Code files (configurable extensions)

Checks:
- Every `@spec:X` in code references an existing section
- Every `[text](#X)` link points to an existing section

Exit 0 if valid. Exit 1 if broken links. Prints each broken link to stderr.

### speclink query {#cli.query}

```
speclink query <section-id> [dir]
```

Finds all code bindings for a section.

Output format (one per line):
```
<file>:<line>: <matching line content>
```

Example:
```
$ speclink query auth.login
src/auth.ts:24: // @spec:auth.login
src/auth.py:18: # @spec:auth.login
```

Supports glob patterns:
```
speclink query "auth.*"
```

### speclink list {#cli.list}

```
speclink list [dir]
```

Lists all sections found in spec files.

Output format (one per line):
```
<spec-file>: <section-id>
```

Example:
```
$ speclink list
specs/auth.md: auth
specs/auth.md: auth.login
specs/auth.md: auth.logout
specs/api.md: api
specs/api.md: api.users
```

## File Discovery {#discovery}

### Spec Files {#discovery.specs}

Any `.md` file with YAML frontmatter containing `spec:` field.

### Code Files {#discovery.code}

Default extensions: `.ts`, `.js`, `.py`, `.go`, `.rs`, `.c`, `.cpp`, `.h`, `.java`, `.rb`, `.swift`, `.kt`

Override via `--ext` flag or config file.

### Ignore Patterns {#discovery.ignore}

Respects `.gitignore`. Also ignores `node_modules`, `vendor`, `.git`, `dist`, `build` by default.

## Config File {#config}

Optional `.speclink.yaml` in project root:

```yaml
specs: ./specs           # where to find spec files
code: ./src              # where to find code files
extensions:              # file extensions to scan
  - .ts
  - .py
ignore:                  # additional ignore patterns
  - "*.test.ts"
  - "*.spec.ts"
```

All fields optional. CLI flags override config.

## Exit Codes {#exit}

| Code | Meaning |
|------|---------|
| 0 | Success |
| 1 | Broken links found (verify) or no matches (query) |
| 2 | Invalid arguments or config |

---

*This document is a valid SpecLink spec. After building the tool, run `speclink verify` on it.*
