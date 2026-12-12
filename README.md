# Web App Builder

An open-source, AI-assisted builder for data-driven web apps, made for non-technical users.
Build pages and data visually, optionally let an AI assistant make changes for you, and export a
clean, self-contained Next.js app that a developer can extend **without losing work**.

TM471 Final Year Project, Arab Open University. Author: Ahmad Nidal.

## Run

Requires Node.js 20 or later.

```bash
npm install
npm run dev        # builder at http://localhost:3000
npm test           # unit tests
```

Projects are stored in `workspace/` (one folder per project).

### AI assistant (optional)

The builder works fully without AI. To enable the assistant (Anthropic Claude), either sign in with
`ant auth login`, or create `.env.local` with `ANTHROPIC_API_KEY=...`, then restart the builder.
The model is Claude Sonnet 5.5 by default; set `ANTHROPIC_MODEL` in `.env.local` to use another one,
for example `ANTHROPIC_MODEL=claude-opus-5-5` for the most capable model.

## What it does

- **Pages and sections:** add pages and configure 7 sections (Navbar, Hero, Features, Collection list,
  Collection item, Form, Footer) through settings panels, with a live preview at three widths.
- **Data:** collections with typed fields, an entry manager, list and details pages, and visitor forms,
  controlled by "visitors can view" and "visitors can submit" switches.
- **AI assistant:** turns a plain-language request into a list of proposed changes. Changes are
  validated like manual edits and applied only when you press Apply; Undo works as usual.
- **Export:** writes a standard Next.js app with an SQLite database and a password-protected admin
  panel. **Run full site** installs and starts it locally on port 3100.
- **No lock-in:** files a developer changes after export are detected and never overwritten.

## Structure

| Path | Contents |
|---|---|
| `lib/core/` | Project Document schema, change-set operations and validation |
| `lib/sections/` | Section components and their contracts |
| `lib/data/`, `lib/admin/` | SQLite data access and the entry manager (also copied into exports) |
| `lib/export/` | Code generator, no-loss file writer, Run full site |
| `lib/ai/` | AI assistant |
| `app/`, `components/` | Builder UI, API routes and preview |
| `tests/` | Unit tests |

For architecture, data model, export, AI and API details, see [docs/TECHNICAL.md](docs/TECHNICAL.md).
