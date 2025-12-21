# SpecLink

A CLI tool that links documentation to code. It answers: "what code implements this spec section?"

**Works with any language** - TypeScript, JavaScript, Python, Go, Rust, C/C++, Java, Ruby, Swift, Kotlin, and more.

## Installation

### npm (recommended for Node.js projects)

```bash
# Install globally
npm install -g speclink

# Or as a dev dependency
npm install --save-dev speclink
```

### npx (no install required)

```bash
npx speclink verify
```

### From GitHub (latest development version)

```bash
npm install --save-dev github:onajourney/speclink
```

### Standalone Binary (no Node.js required)

Download from [GitHub Releases](https://github.com/onajourney/speclink/releases):

| Platform | Binary |
|----------|--------|
| Linux x64 | `speclink-linux-x64` |
| macOS x64 | `speclink-macos-x64` |
| macOS ARM | `speclink-macos-arm64` |
| Windows x64 | `speclink-win-x64.exe` |

```bash
# Linux/macOS
chmod +x speclink-linux-x64
./speclink-linux-x64 verify

# Or move to PATH
sudo mv speclink-linux-x64 /usr/local/bin/speclink
speclink verify
```

### Homebrew (macOS/Linux)

```bash
brew install onajourney/tap/speclink
```

### For Python Projects

Even though speclink is built with Node.js, it works great with Python projects:

```bash
# Option 1: Use npx (if Node.js is available)
npx speclink verify

# Option 2: Download the standalone binary (no Node.js needed)
curl -L https://github.com/onajourney/speclink/releases/latest/download/speclink-linux-x64 -o speclink
chmod +x speclink
./speclink verify
```

### For Go, Rust, or Other Projects

Same as Python - use npx or download the standalone binary.

## Quick Start

1. Create a spec file with sections:

```markdown
---
spec: my-feature
version: 1.0.0
---

# My Feature {#feature}

## Authentication {#feature.auth}

Users must be authenticated to access this feature.
```

2. Reference sections in your code:

```typescript
// @spec:feature.auth
function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).send('Unauthorized');
  }
  next();
}
```

3. Verify all links are valid:

```bash
npx speclink verify
```

## Commands

### `speclink list [dir]`

List all sections found in spec files.

```bash
$ npx speclink list
specs/auth.md: auth
specs/auth.md: auth.login
specs/auth.md: auth.logout
```

### `speclink query <section-id> [dir]`

Find all code bindings for a section. Supports glob patterns.

```bash
$ npx speclink query auth.login
src/auth.ts:24: // @spec:auth.login
src/handlers/login.py:18: # @spec:auth.login

$ npx speclink query "auth.*"
src/auth.ts:24: // @spec:auth.login
src/auth.ts:45: // @spec:auth.logout
```

### `speclink verify [dir]`

Validate that all `@spec:` bindings and markdown references point to existing sections.

```bash
$ npx speclink verify
All links valid.

$ npx speclink verify
ERROR: Binding references unknown section
  src/auth.ts:24: // @spec:auth.nonexistent
  Section "auth.nonexistent" does not exist

Found 1 broken link.
```

Options:
- `--offline` - Skip external URL verification
- `--require-coverage` - Fail if any spec section has no code bindings

### `speclink coverage [dir]`

Show which spec sections have code implementations.

```bash
$ npx speclink coverage
✗ auth.logout
    specs/auth.md:45
✗ api.delete
    specs/api.md:28
✓ auth.login (3 bindings)
✓ api.users (2 bindings)

Coverage: 2/4 sections (50%)
```

Use `--require-coverage` with verify to enforce 100% coverage in CI:

```bash
$ npx speclink verify --require-coverage
ERROR: Section has no code bindings
  specs/auth.md:45: auth.logout

Found 1 issue.
```

## Spec File Format

Spec files are markdown files with:

1. **YAML frontmatter** with `spec:` field (required)
2. **Headings with ID attributes** using `{#id}` syntax

```markdown
---
spec: my-api
version: 1.0.0
---

# API Reference {#api}

## Users {#api.users}

### Create User {#api.users.create}

POST /users - Creates a new user.

See [Authentication](#api.auth) for required headers.

## Authentication {#api.auth}

All requests require a Bearer token.
```

Section IDs are hierarchical by convention: `api`, `api.users`, `api.users.create`.

## Code Bindings

Add `@spec:<section-id>` in any comment to link code to a spec section:

```typescript
// @spec:api.users.create
async function createUser(data: UserInput) { }
```

```python
# @spec:api.users.create
def create_user(data):
    pass
```

```go
// @spec:api.users.create
func CreateUser(data UserInput) { }
```

## External Documentation References

Reference external documentation (API docs, library docs, etc.) and verify they haven't changed:

```markdown
## Payment Processing {#payments}

Implements [Stripe Charges API](external:https://stripe.com/docs/api/charges/create).
```

### Workflow

1. **Add external references** using the `external:` prefix:
   ```markdown
   See [Stripe Docs](external:https://stripe.com/docs/api/charges/create)
   ```

2. **Update the lockfile** to record the current state:
   ```bash
   npx speclink update
   ```
   This creates/updates `.speclink.lock` with content hashes.

3. **Verify on commit/CI** - speclink will fetch and compare hashes:
   ```bash
   npx speclink verify
   ```
   Fails if external docs have changed since last update.

4. **When docs change**, review and update:
   ```bash
   # Review what changed, then update the lockfile
   npx speclink update https://stripe.com/docs/api/charges/create
   ```

### Commands

```bash
speclink update                    # Update all external references
speclink update <url>              # Update specific URL
speclink verify                    # Verify all (including external)
speclink verify --offline          # Skip external URL checks
```

### Lockfile (`.speclink.lock`)

```yaml
external:
  "https://stripe.com/docs/api/charges/create":
    hash: sha256:a1b2c3d4e5f6...
    fetched: 2025-01-15T10:30:00Z
```

Commit this file to track when external docs were last verified.

## Configuration

Create `.speclink.yaml` in your project root (optional):

```yaml
specs: ./specs        # Where to find spec files (default: .)
code: ./src           # Where to find code files (default: .)
extensions:           # File extensions to scan
  - .ts
  - .js
  - .py
ignore:               # Additional ignore patterns
  - "*.test.ts"
  - "*.spec.ts"
```

### Multiple Code Paths

You can specify multiple directories to scan for code bindings:

```yaml
specs: ./specs
code:                 # Array of paths to scan
  - ./src
  - ./tests
  - ./.github/workflows
extensions:
  - .ts
  - .js
  - .yml
  - .yaml
```

This is useful for:
- Including CI/CD configs (`.github/workflows`) for spec bindings
- Scanning both `src/` and `tests/` directories
- Monorepos with multiple packages

### Custom Fetcher for JS-Rendered Pages

Some documentation sites use JavaScript to render content (e.g., developer portals).
Configure a custom fetcher command to handle these:

```yaml
specs: ./docs
code: ./src
fetcher:
  command: "npx tsx my-fetcher.ts"  # Receives URL as argument
  domains:                           # Domains that require this fetcher
    - developers.usps.com
    - developer.fedex.com
```

The custom fetcher command:
- Receives the URL as a command-line argument
- Should print the page content to stdout
- Should exit with 0 on success, non-zero on failure
- Speclink hashes the output to detect changes

Example fetcher using Puppeteer:

```typescript
// my-fetcher.ts
import puppeteer from 'puppeteer';

const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();
await page.goto(process.argv[2], { waitUntil: 'networkidle0' });
console.log(await page.evaluate(() => document.body.innerText));
await browser.close();
```

**Defaults:**
- Extensions: `.ts`, `.js`, `.py`, `.go`, `.rs`, `.c`, `.cpp`, `.h`, `.java`, `.rb`, `.swift`, `.kt`
- Ignores: `.gitignore` patterns, `node_modules`, `vendor`, `.git`, `dist`, `build`

## Exit Codes

| Code | Meaning |
|------|---------|
| 0 | Success |
| 1 | Broken links found (verify) or no matches (query) |
| 2 | Invalid arguments or config |

## Git Hooks with Husky

Run `speclink verify` automatically on every commit:

```bash
npm install --save-dev husky
npx husky init
echo "npx speclink verify" > .husky/pre-commit
```

Now `speclink verify` runs before each commit, preventing commits with broken spec links.

## CI Integration

Add to your CI pipeline:

```yaml
# GitHub Actions
- name: Verify spec links
  run: npx speclink verify
```

```yaml
# GitLab CI
verify-specs:
  script:
    - npx speclink verify
```

## Why SpecLink?

- **Traceability**: Know exactly what code implements each part of your spec
- **Validation**: Catch broken links before they reach production
- **Discovery**: Find all code related to a feature with a single command
- **Language agnostic**: Works with any language that has comments
