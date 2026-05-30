<!--
  Sync Impact Report
  ==================
  Version change: N/A (new) → 1.0.0
  Modified principles: N/A (new constitution)
  Added sections:
    - Core Principle I: Google Coding Standards Compliance
    - Core Principle II: Code Quality & Review
    - Core Principle III: Testing & Verification
    - Coding Standards — Detailed Reference (Python, TypeScript/JavaScript, HTML, CSS/SCSS)
    - Development Workflow
    - Governance
  Removed sections: N/A
  Templates requiring updates:
    - .specify/templates/spec-template.md ✅ (no changes needed)
    - .specify/templates/plan-template.md ✅ (no changes needed)
    - .specify/templates/tasks-template.md ✅ (no changes needed)
    - .specify/templates/checklist-template.md ✅ (no changes needed)
  Follow-up TODOs: None
-->

# AI Resume Constitution

## Core Principles

### I. Google Coding Standards Compliance (NON-NEGOTIABLE)

All code MUST adhere to Google Style Guide conventions for the respective
language. This covers naming conventions, code structure, comment
requirements, and prohibited practices as detailed in the Coding Standards
section below. Exceptions MUST be documented and approved in code review.

### II. Code Quality & Review

- Every PR MUST be reviewed by at least one other team member before merging.
- Linters and formatters MUST pass before commit (no `--no-verify`).
- Code complexity MUST be justified; prefer flat over nested, clear over clever.
- Dead code, commented-out code, and debug artifacts MUST NOT be committed.

### III. Testing & Verification

- Tests MUST be written for all new features and bug fixes.
- Tests MUST pass before merging.
- Edge cases and error paths MUST be covered alongside happy paths.

---

## Coding Standards — Detailed Reference

All rules below are derived from the
[Google Style Guide](https://zh-google-styleguide.readthedocs.io/en/latest/index.html).

### Python (Google Python Style Guide)

#### Naming Conventions

| Category           | Convention                          | Example                  |
|--------------------|-------------------------------------|--------------------------|
| Module / Package   | `short_lower_snake_case`            | `resume_parser.py`       |
| Class              | `PascalCase`                        | `ResumeParser`           |
| Function / Method  | `lower_snake_case`                  | `parse_resume()`         |
| Variable           | `lower_snake_case`                  | `file_path`              |
| Constant           | `UPPER_SNAKE_CASE`                  | `MAX_FILE_SIZE`          |
| Private member     | `_leading_underscore`               | `_internal_cache`        |
| Strongly private   | `__double_leading_underscore`       | `__internal_cache`       |
| Exception          | `PascalCase` (suffix `Error`)       | `ParseError`             |
| Type variable      | `ShortPascalCase`                   | `T`, `StrOrBytes`        |

#### Code Structure

- **Imports order**: standard library → third-party → local, each group
  separated by a blank line.
- **Line length**: maximum 80 characters (text), 99 characters (docstrings).
- **Indentation**: 4 spaces per level (MUST NOT use tabs).
- **Shebang**: `#!/usr/bin/env python3` ONLY for executable files.
- **Blank lines**: 2 between top-level definitions; 1 between methods.
- **`__init__.py`**: MUST be empty or only expose public API via `__all__`.

#### Comment Requirements

- **Docstrings**: ALL public modules, classes, methods, and functions MUST
  have docstrings in Google-style format:
  ```python
  def parse_resume(file_path: str) -> dict:
      """Parse a resume file and extract structured data.

      Args:
          file_path: Absolute path to the resume file.

      Returns:
          A dict with keys: name, skills, experience.

      Raises:
          FileNotFoundError: If file_path does not exist.
          ParseError: If the file cannot be parsed.
      """
  ```
- **Inline comments**: Explain WHY, not WHAT. Use sparingly for non-obvious
  logic. MUST be separated by at least 2 spaces from code, starting with `# `.
- **TODO comments**: Format as `# TODO(#issue): message`.

#### Prohibited Practices

- Wildcard imports (`from module import *`).
- Mutable default arguments (`def foo(x=[])`).
- `import` inside functions (except for lazy loading with explicit
  justification).
- Comparison to `True`/`False`/`None` via `==` (use `is` / `is not`).
- `except:` without specifying exception type.
- Using `type()` for type checking (use `isinstance()`).
- `print()` in production code (use `logging`).

---

### TypeScript / JavaScript (Google JS/TS Style Guide)

#### Naming Conventions

| Category            | Convention                          | Example                    |
|---------------------|-------------------------------------|----------------------------|
| Class / Interface   | `PascalCase`                        | `ResumeParser`             |
| Interface prefix    | **No `I` prefix**                   | `ResumeData` (not `IResumeData`) |
| Type alias          | `PascalCase`                        | `ParsedResume`             |
| Enum                | `PascalCase` (members also `PascalCase`) | `FileFormat.Pdf`      |
| Function / Method   | `camelCase`                         | `parseResume()`            |
| Variable            | `camelCase`                         | `filePath`                 |
| Constant (module-level) | `UPPER_SNAKE_CASE` or `camelCase` | `MAX_FILE_SIZE`          |
| Private member      | `#` prefix (native private fields)  | `#internalCache`           |
| File name           | `kebab-case` or `camelCase`         | `resume-parser.ts`         |
| Generic type param  | `SinglePascalCase`                  | `T`, `Response<T>`         |
| Enum value          | `PascalCase`                        | `Pdf`, `Docx`              |

#### Code Structure

- **Indentation**: 2 spaces (MUST NOT use tabs).
- **Line length**: maximum 80 characters (TypeScript), 100 (JavaScript).
- **Quotes**: single quotes `'` preferred; double quotes for strings with
  single quotes inside.
- **Semicolons**: REQUIRED at end of every statement.
- **`var`**: MUST NOT be used. Use `const` by default, `let` only when
  reassignment is necessary.
- **Imports**: Organize as: standard library → third-party → local. No
  side-effect imports unless explicitly justified.
- **Exports**: Use named exports (`export function`) over default exports for
  better tooling support.
- **Declarations**: One variable per declaration (`const a = 1; const b = 2;`
  NOT `const a = 1, b = 2;`).

#### Comment Requirements

- **JSDoc**: Public APIs, exported functions, and complex logic MUST have
  JSDoc:
  ```typescript
  /**
   * Parses a resume buffer and extracts structured profile data.
   *
   * @param buffer - Raw file buffer from upload.
   * @param format - File format enum.
   * @returns Parsed profile object.
   * @throws {ParseError} When format is unsupported.
   */
  export function parseResume(buffer: Buffer, format: FileFormat): Profile {
  ```
- **Inline comments**: Explain WHY, not WHAT. Use `//` syntax.
- **TODO comments**: Format as `// TODO(#issue): message`.
- **TypeScript-specific**: Type annotations ARE documentation; prefer precise
  types over verbose comments.

#### Prohibited Practices

- `var` keyword.
- `any` type in TypeScript (use `unknown` if type truly unknown).
- `null` in TypeScript (prefer `undefined` or optional chaining `?.`).
- `==` / `!=` (use `===` / `!==`).
- `eval()` or `new Function()`.
- Modifying built-in prototypes (`Array.prototype.foo = ...`).
- Implicit type coercion (use `String()`, `Number()`, `Boolean()`).
- `console.log()` in production code (use structured logging).
- `with()` statement.
- `delete` on array elements (use `splice()` or `filter()`).

---

### HTML (Google HTML Style Guide)

#### Naming Conventions

| Category              | Convention                          | Example                       |
|-----------------------|-------------------------------------|-------------------------------|
| HTML attributes       | `kebab-case`                        | `data-resume-id`              |
| `class` names         | `kebab-case`                        | `resume-card`                 |
| `id` attributes       | `kebab-case`                        | `resume-editor`               |
| Custom elements       | `kebab-case` (MUST have hyphen)     | `<resume-uploader>`           |
| Data attributes       | `data-kebab-case`                   | `data-file-type`              |

#### Code Structure

- **Indentation**: 2 spaces per level.
- **Doctype**: `<!DOCTYPE html>` MUST be first line.
- **Encoding**: `<meta charset="utf-8">` REQUIRED.
- **Quotes**: Double quotes for all attribute values.
- **Self-closing tags**: DO NOT include trailing slash (`<br>` NOT `<br />`).
- **Optional tags**: Omit when possible per HTML5 spec (`<head>`, `<body>`,
  `<li>`, `<p>` closure).
- **Semantic HTML**: Use semantic elements (`<header>`, `<nav>`, `<main>`,
  `<section>`, `<article>`, `<aside>`, `<footer>`) over `<div>` where
  appropriate.
- **Forms**: Every `<input>` MUST have an associated `<label>`.

#### Comment Requirements

- **Section comments**: Use before major sections:
  ```html
  <!-- ========== Resume Editor Section ========== -->
  ```
- **Conditional comments**: MUST NOT be used (IE-specific).
- **Template comments**: Inline with `{# #}` syntax for template engines.
- **Keep it minimal**: Prefer self-documenting markup over excessive HTML
  comments.

#### Prohibited Practices

- Inline event handlers (`onclick="..."`, `onchange="..."`).
- `<font>`, `<center>`, `<marquee>`, `<blink>`, `<strike>` — use CSS.
- Table-based layouts (use CSS Grid / Flexbox).
- Mixed double and single quotes for attributes.
- Block elements inside inline elements (e.g., `<div>` inside `<span>`).
- Missing `alt` attributes on `<img>` tags.
- Duplicate `id` attributes (MUST be unique per document).
- Deprecated attributes (`bgcolor`, `align`, `border` on non-table elements).

---

### CSS / SCSS (Google CSS Style Guide)

#### Naming Conventions

| Category              | Convention                          | Example                       |
|-----------------------|-------------------------------------|-------------------------------|
| Selector / class      | `kebab-case`                        | `.resume-card-header`         |
| Custom properties     | `kebab-case` with `--` prefix       | `--color-primary`             |
| Sass/SCSS variables   | `kebab-case` or `$kebab-case`       | `$font-size-base`             |
| Mixins                | `kebab-case`                        | `@mixin respond-to`           |
| BEM convention        | Recommended for component systems   | `.block__element--modifier`   |

#### Code Structure

- **Indentation**: 2 spaces.
- **Line length**: maximum 80 characters.
- **Declaration order**: Group by type — positioning → box model → typography →
  visual → misc (POP order). Use a linter to enforce.
- **Shorthand**: Use shorthand properties where possible
  (`margin: 10px 20px;` over individual properties).
- **Colors**: Use lowercase hex (`#f00` over `#F00` or `rgb()`), or CSS custom
  properties for semantic colors.
- **Zero values**: Omit unit (`margin: 0;` NOT `margin: 0px;`).
- **Leading zeros**: REQUIRED for values < 1
  (`opacity: 0.8;` NOT `opacity: .8;`).
- **Selectors**: One selector per line in comma-separated groups.

#### Comment Requirements

- **Section comments**: Use dividers for major sections:
  ```css
  /* ========== Layout ========== */
  ```
- **Context comments**: Explain non-obvious hacks, browser workarounds, or
  magic numbers.
- **Preprocessor comments**: Use `//` in SCSS for private comments that don't
  output to compiled CSS.

#### Prohibited Practices

- `!important` (unless overriding third-party styles with documented
  justification).
- ID selectors for styling (`#header`) — use classes.
- `@import` (use SCSS `@use` instead).
- Browser-specific hacks (`_property`, `\9` etc.); use autoprefixer.
- `*` universal selector in production CSS.
- Inline `style` attributes in HTML (prefer external stylesheets).
- Overly specific selectors — keep specificity flat.
- `@extend` in SCSS (prefer mixins).

---

## Development Workflow

### Branch Strategy

- **Feature branches**: Naming pattern `[###]-feature-name` branched from `main`.
- **Commit convention**: Conventional Commits:
  - `feat: add resume upload endpoint`
  - `fix: handle empty PDF gracefully`
  - `docs: update API reference`
  - `refactor: extract parser service`
  - `test: add parser contract tests`
- **No direct pushes to `main`**. All changes MUST go through PR.

### Quality Gates

Before raising a PR:
1. Linter MUST pass (`ruff` for Python, `eslint` for TS/JS, `stylelint` for CSS).
2. Formatter MUST pass (`ruff format` for Python, `prettier` for web).
3. Type checker MUST pass (`mypy` / `pyright` for Python, `tsc --noEmit` for TS).
4. Tests MUST pass (`pytest` for Python, `vitest`/`jest` for web).
5. All tasks from `tasks.md` with status `completed` MUST be verified.

### Environment Configuration

- Secrets and credentials MUST NOT be hardcoded or committed.
- Use environment variables (`.env` files with `.env.example` as template).
- `.env` MUST be in `.gitignore`.

---

## Governance

This constitution is the authoritative source for coding standards and
development practices in this project. All PRs and code reviews MUST verify
compliance with these standards. Any amendment requires documented reasoning,
approval from at least one other team member, and an update to this file.

**Complexity must be justified.** Every non-trivial abstraction, dependency
introduction, or pattern choice that deviates from these standards must be
explicitly called out in the PR description with the rationale.

This document is versioned using semantic versioning:
- **MAJOR**: Backward-incompatible removal or redefinition of a core principle.
- **MINOR**: New principle or materially expanded guidance.
- **PATCH**: Clarifications, wording fixes, typo corrections.

**Version**: 1.0.0 | **Ratified**: 2026-05-30 | **Last Amended**: 2026-05-30
