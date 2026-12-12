# Web App Builder: technical documentation

This document explains how the builder works inside: its architecture, data model, storage, export, AI assistant and tests. It is for developers who want to run, understand, extend or review the code. For a short introduction and setup, start with the [README](../README.md).

## Contents

1. [Overview](#1-overview)
2. [Technology stack](#2-technology-stack)
3. [Architecture](#3-architecture)
4. [Repository layout](#4-repository-layout)
5. [The Project Document](#5-the-project-document)
6. [Change sets and validation](#6-change-sets-and-validation)
7. [Section contracts](#7-section-contracts)
8. [Storage, history, undo and redo](#8-storage-history-undo-and-redo)
9. [Data: collections and entries](#9-data-collections-and-entries)
10. [Preview](#10-preview)
11. [Export and the no-loss round trip](#11-export-and-the-no-loss-round-trip)
12. [AI assistant](#12-ai-assistant)
13. [API reference](#13-api-reference)
14. [Security and privacy](#14-security-and-privacy)
15. [Testing](#15-testing)
16. [Configuration](#16-configuration)
17. [Extending the builder](#17-extending-the-builder)
18. [Known limitations](#18-known-limitations)

---

## 1. Overview

Web App Builder lets non-technical users build data-driven web apps visually, optionally with help from an AI assistant, and export them as ordinary Next.js projects that a developer can continue without lock-in.

The design rests on three rules:

1. **One model.** Every app is described by one JSON document, the *Project Document*. The editor, the AI assistant, the preview and the code generator all read it.
2. **One way to change it.** Every change, whether from the editor or the AI, is a *change set* of typed operations that passes the same validation (`applyOps`).
3. **No lost work.** Nothing in the builder silently overwrites work done elsewhere. Exported files that a developer changed are detected and kept.

The builder runs locally, for one user, with no login. Projects are folders on disk.

## 2. Technology stack

| Concern | Choice | Why |
|---|---|---|
| Framework | Next.js 16.5 (App Router), React 19 | One TypeScript codebase for the builder UI, its API and the exported apps |
| Language | TypeScript, strict mode | Shared types between editor, server, generator and tests |
| Validation | Zod 4 | One schema gives runtime checks, TypeScript types and AI output formats |
| Styling | Tailwind CSS 4, theme colours as CSS variables | Fast to write; exported sites are themed only through the variables |
| Database | SQLite through better-sqlite3 | One file per project, no server, easy to copy into the export |
| AI | Anthropic Claude through `@anthropic-ai/sdk` | Structured output validated against our own schemas |
| ZIP | fflate | Small, pure JavaScript |
| Tests | Vitest (unit), Playwright (end to end) | Fast unit tests on the pure core, one browser test of the main path |

## 3. Architecture

```
 Editor (React)            AI side chat                   Visitor (preview or exported app)
      │ change set               │ request                           │ form POST
      ▼                          ▼                                   ▼
 POST /api/projects/[id]/changes  POST …/ai ── Claude ─┐   POST …/submit/[cid]
      │                          │  (proposal)          │        │ visitors can't submit → 403
      ▼                          ▼                      │        ▼ invalid entry → 422
 store.applyChangeSet ◄── applyOps (dry run on a copy) ─┘   createEntry → SQLite (201)
      │ ok?
      ├─ project.json            atomic write (.tmp, then rename)
      ├─ history/000NNN.json     full copy, for undo
      └─ history/redo/ cleared

 Export: generateFiles(doc) ─► write.ts compares SHA-256 hashes with .builder/manifest.json
         file changed by a developer → kept; the builder's version → .builder/pending/
         data/app.db and .env → created once, never replaced
```

The code is layered so that each layer only depends on the ones below it:

| Layer | Folder | Depends on |
|---|---|---|
| Core model | `lib/core/` | Zod only; no React, Next.js or Node APIs |
| Section contracts and components | `lib/sections/` | Core |
| Data access | `lib/data/`, `lib/admin/` | Core, better-sqlite3 |
| Server services | `lib/server/`, `lib/export/`, `lib/ai/` | All of the above, Node APIs |
| HTTP and UI | `app/`, `components/` | Everything |

Two parts are deliberately pure functions with no file access: `lib/core/ops.ts` (applying and validating changes) and `lib/export/generate.ts` (turning a document into file contents). They are the most important logic and the easiest to unit-test.

## 4. Repository layout

| Path | Contents |
|---|---|
| `app/page.tsx` | Projects dashboard and the new-project form |
| `app/projects/[id]/page.tsx` | The editor page |
| `app/preview/[id]/[[...path]]/` | Preview of a project's pages, shown in the editor's iframe |
| `app/api/projects/…` | The builder's API (see [section 13](#13-api-reference)) |
| `components/editor/` | Editor UI: `Editor`, `PagesTab`, `DataTab`, `ThemeTab`, `ExportTab`, `SettingsPanel`, `AiPanel`, `Preview`, and the `useProject` hook |
| `lib/core/schema.ts` | Project Document schema |
| `lib/core/ops.ts` | Operations, `applyOps`, `validateDoc` |
| `lib/core/entries.ts` | Entry validation against a collection's fields |
| `lib/core/ids.ts`, `lib/core/routes.ts` | ID generation; route matching and theme fonts |
| `lib/sections/catalog.ts` | Section contracts (`SECTION_DEFS`) |
| `lib/sections/*.tsx` | The 7 section components |
| `lib/data/entries.ts` | SQLite access for entries |
| `lib/admin/CollectionAdmin.tsx` | Entry manager, used in the builder and in exported apps |
| `lib/server/store.ts` | Project folders, history, undo, redo, drafts |
| `lib/server/http.ts` | Shared helpers for API routes |
| `lib/export/generate.ts` | Code generator (pure) |
| `lib/export/write.ts` | Writes the export without losing developer edits; ZIP |
| `lib/export/run.ts` | **Run full site**: installs and starts the export on port 3100 |
| `lib/ai/assistant.ts` | AI assistant |
| `tests/` | Unit tests: `core`, `export`, `history`, `ai` |
| `e2e/main-path.e2e.ts` | End-to-end test of the main path |
| `workspace/` | Users' projects (ignored by git) |

## 5. The Project Document

Defined in [lib/core/schema.ts](../lib/core/schema.ts). Each project is one document:

```ts
ProjectDoc {
  formatVersion: 1
  id, name
  description?        // what the app is for; the AI reads it
  aiInstructions?     // standing instructions for the AI; only the owner can set them
  lang, dir: "ltr" | "rtl"
  theme: { primary, background, text, font: "sans" | "serif" | "mono", radius }
  pages: Page[]               // at least one
  collections: Collection[]
}

Page       { id, title, route, sections: Section[] }
Section    { id, type, settings }                 // settings are checked by the section's contract
Collection { id, name, fields: Field[], publicRead, publicSubmit }
Field      { id, key, label, type, required, options? }
```

**Rules enforced by the schema:**
- **IDs** use lowercase letters, digits and dashes, start with a letter, and are 2–41 characters long, for example `hero-sz46`. They are stable: they never change after creation, and exported code carries them as `data-node` attributes.
- **Routes** look like `/`, `/about` or `/products/[id]`. A route ending in `/[id]` is a detail page that shows one entry. Routes starting with `/admin` or `/api` are reserved for the exported app.
- **Field types:** `text`, `longtext`, `number`, `boolean`, `date`, `image`, `choice`. A `choice` field has `options`.
- **Field keys** start with a letter and use letters, digits or `_`. They are generated from the label; non-Latin labels such as Arabic become `field`, `field2`, `field3` and so on.

Data entries are **not** part of the document. They live in SQLite (see [section 9](#9-data-collections-and-entries)), which keeps the document small and keeps visitors' data away from the AI.

## 6. Change sets and validation

Defined in [lib/core/ops.ts](../lib/core/ops.ts). A change set is:

```ts
{ source: "user" | "ai" | "import", summary: string, ops: Op[] }   // 1 to 200 ops
```

**The 13 operations:**

| Area | Operations |
|---|---|
| Project | `setProject` (name, language, direction, description, AI instructions), `setTheme` |
| Pages | `addPage`, `updatePage`, `removePage`, `movePage` |
| Sections | `addSection`, `updateSection`, `removeSection`, `moveSection` |
| Collections | `addCollection`, `updateCollection`, `removeCollection` |

New items may be given an ID by the caller, so later operations in the same change set can refer to them (the AI uses this, for example to add a page and then a link to it). Without one, an ID is generated. New sections start from their contract's defaults; a new Navbar copies the brand and links of an existing one.

**`applyOps(doc, ops)`** is the only function that changes a document:
1. It works on a copy (`structuredClone`), so the original is never touched.
2. Each operation is parsed with `opSchema` and applied by `applyOne`.
3. All errors are collected, not only the first, so the user or the AI can fix everything at once.
4. The result is checked as a whole by `validateDoc`.
5. It returns `{ ok, doc, errors, warnings }`. If anything failed, `doc` is the original. A change set applies completely or not at all.

**`validateDoc`** separates errors from warnings:

| Errors (block the change) | Warnings (shown, allowed) |
|---|---|
| Document doesn't match the schema | An image without a description |
| Duplicate IDs or routes | A list or details section without a collection |
| Unknown section type | A Form on a collection that doesn't accept submissions |
| Section settings that break their contract, including unknown keys | |
| References to a missing page, section or collection | |

Accessibility problems are warnings on purpose: the builder never holds the user's work hostage.

## 7. Section contracts

Defined in [lib/sections/catalog.ts](../lib/sections/catalog.ts). Each of the 7 section types (`Navbar`, `Hero`, `Features`, `CollectionList`, `CollectionItem`, `Form`, `Footer`) has one contract in `SECTION_DEFS`:
- its label and description;
- its settings, each with a key, a label and a type (`text`, `textarea`, `url`, `image`, `select`, `boolean`, `number`, `collection`, `field`, `list`);
- its default settings.

`settingsSchema(type)` turns a contract into a strict Zod schema, so unknown keys are rejected.

One contract drives four things, so they cannot drift apart:

| Consumer | Uses the contract to… |
|---|---|
| `SettingsPanel` | build the settings form (each setting type maps to an input) |
| `validateDoc` | check settings |
| AI system prompt | describe the available sections and settings |
| Code generator | write each section's props |

The section components in `lib/sections/*.tsx` are plain React components. The same files render the preview and are copied unchanged into every export. Each puts `data-node={id}` on its root element.

## 8. Storage, history, undo and redo

Defined in [lib/server/store.ts](../lib/server/store.ts). Each project is a folder in `workspace/` (or in `WORKSPACE_DIR` if that is set):

```
workspace/<project-id>/
  project.json        the current Project Document
  data.db             SQLite entries
  draft.json          an AI proposal being previewed (not applied)
  history/000001.json, 000002.json, …   a full copy after every change set
  history/redo/       copies moved here by Undo
  export/             the exported app
```

- **Atomic saves:** `writeJson` writes to `<file>.tmp` and then renames it. A crash leaves either the old file or the new one, never a half-written file.
- **`applyChangeSet`:** runs `applyOps`; on success it saves `project.json`, writes the next history copy (with its source and summary) and clears `history/redo/`.
- **Undo:** moves the newest history copy into `history/redo/` and restores the one before it. It needs at least two copies.
- **Redo:** moves the oldest copy in `history/redo/` back and restores it.
- **Drafts:** `saveDraft` validates an AI proposal on a copy and writes `draft.json`. It never touches `project.json`. Each new preview replaces the previous draft.

**Why full copies instead of reversible operations?** Documents are about 10 KB, so copies are cheap, simple and cannot be reversed wrongly. The cost is disk space: about 10 MB per 1,000 changes.

The editor autosaves: `SettingsPanel` sends a change about 600 ms after the user stops typing. Ctrl+Z, and Ctrl+Y or Ctrl+Shift+Z, trigger Undo and Redo outside text boxes.

## 9. Data: collections and entries

A **collection** (defined in the document) describes a kind of data, such as products or bookings, with typed fields and two switches:
- `publicRead`: visitors can view its entries (lists and detail pages);
- `publicSubmit`: visitors can add entries through a Form section.

**Entries** (the actual records) are stored in SQLite by [lib/data/entries.ts](../lib/data/entries.ts):

```sql
CREATE TABLE entries (
  id TEXT PRIMARY KEY,
  collection_id TEXT NOT NULL,
  data TEXT NOT NULL,          -- field values as JSON, keyed by field key
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX entries_collection ON entries(collection_id, created_at);
```

All collections share this one table, with values stored as JSON. Adding, renaming or removing fields therefore needs no database migration. The cost is weaker typing and harder relations and reports. The database uses WAL mode, and every query uses prepared statements.

Entries are validated by `validateEntry` ([lib/core/entries.ts](../lib/core/entries.ts)) against the collection's fields: required fields, numbers, dates and choice options. The builder's entry manager, the builder's submit route and the exported app all use it.

## 10. Preview

The editor shows the app in an iframe pointing at `/preview/<project-id>/<route>` at desktop, tablet or mobile width.

The preview page ([app/preview/[id]/[[...path]]/page.tsx](../app/preview/[id]/[[...path]]/page.tsx)):
1. finds the page with `matchRoute`, including detail pages such as `/products/[id]`;
2. renders its sections with the same components that the export uses, reading public entries from the project's SQLite file;
3. renders `draft.json` instead of `project.json` when the URL has a `draft` parameter, so the editor can show an AI proposal before it is applied.

`PreviewBridge` keeps links inside the preview, and the editor reloads the iframe after each change.

## 11. Export and the no-loss round trip

### What an export contains

**Export** writes a standard Next.js app to `workspace/<id>/export/`:

```
app/page.tsx, app/<route>/page.tsx, app/<list>/[id]/page.tsx   one readable file per page
app/layout.tsx, app/globals.css                                 theme as CSS variables, lang and dir
app/admin/…, app/api/admin/…, lib/auth.ts                       password-protected entry manager
app/api/submit/[cid]/route.ts                                   visitor form submissions
lib/sections/*.tsx, lib/core/schema.ts, lib/core/entries.ts,
lib/data/entries.ts, lib/admin/CollectionAdmin.tsx              copied unchanged from the builder
lib/site.ts                                                     collections and site settings
data/app.db                                                     SQLite data (created once)
.env (ADMIN_PASSWORD, created once), .env.example
README.md, EXTENDING.md, AGENTS.md                              instructions for developers and AI coding tools
.builder/manifest.json, .builder/project.json                   builder's record, for change detection
.builder/pending/                                               builder versions of files a developer changed
```

Generated page files are ordinary code. Each starts with a comment saying it may be edited, imports the section components, calls `await connection()` so lists always show fresh data, and renders one JSX element per section:

```tsx
<Hero id="hero-sz46" heading="Fresh bread every morning" buttonLabel="Order now" buttonHref="/contact" />
```

The `id` is the section's stable ID; the component renders it as `data-node`.

**Download ZIP** builds the same files in memory (`exportZip`), without `node_modules`, `.env` or build output. **Run full site** ([lib/export/run.ts](../lib/export/run.ts)) exports, runs `npm install`, and starts `next dev` on port 3100 as a child process. Only one site runs at a time.

### How developer edits are preserved

`exportProject` in [lib/export/write.ts](../lib/export/write.ts):

1. `generateFiles(doc)` produces every generated file in memory. The `COPIED_FILES` list adds the shared builder files.
2. It reads `.builder/manifest.json`, which maps each path to the SHA-256 hash of what the builder last wrote.
3. For each file:
   - **missing** → written;
   - **unchanged since the last export** → replaced with the new version;
   - **changed by someone else** (hash differs from the manifest) → **kept**. If the builder's new version differs, it goes to `.builder/pending/<path>` so a developer can compare and merge.
4. A file the builder no longer generates, for example after a page was deleted, is removed only if nobody changed it.
5. `data/app.db` is created once from the builder's database with `VACUUM INTO`, which copies a live database consistently. `.env` is created once with a random admin password. Neither is ever replaced.
6. Hashes ignore line endings (`\r\n` becomes `\n` first), so Windows line endings don't count as edits.

`detectChanges` uses the same comparison to show, in the Export tab, which files a developer changed since the last export.

### Round-trip levels

| Level | Meaning | Status |
|---|---|---|
| 1 | Export once; the code is ordinary and readable | Built |
| 2 | Re-export detects developer edits and never overwrites them | **Built** |
| 3 | Developer edits are read back into the visual editor | Designed; not built |
| 4 | Builder and developer changes to the same file are merged automatically | Future work |

Level 3 is hard because a JSX file can contain any JavaScript. Stable IDs (`data-node`) are in place so it can be added later. EXTENDING.md in each export tells developers to prefer adding new components or files over editing generated pages, so most custom work keeps visual editing intact.

## 12. AI assistant

Implemented in [lib/ai/assistant.ts](../lib/ai/assistant.ts) and called by `POST /api/projects/[id]/ai`. The AI only proposes change-set operations, the same ones the editor uses. It never writes code.

**Request flow:**
1. The side chat (`AiPanel`) sends the message, the open page's ID and the chat history. The route keeps only the last 10 turns.
2. `proposeChanges` builds the request:
   - **System prompt** (cached): the 13 operations, the section catalogue generated from `SECTION_DEFS`, and the rules (use only listed operations, write real text in the app's language, describe every image, keep forms that collect personal details private, reply in the user's language, and so on).
   - **Message:** the Project Document as JSON without `aiInstructions`; the owner's AI instructions in a separate block; the page the user is looking at; then the request.
3. Claude replies with structured output: `reply`, `summary`, and `operations`. Each operation is `{ op, json }`, where `json` is a JSON string, because section settings are free-form objects that a strict output schema can't describe.
4. `toOps` parses the operations and removes `aiInstructions` from any `setProject`, so the AI can't change its own instructions.
5. The operations are dry-run with `applyOps` on a copy. If they fail, the errors go back to Claude once for a fix; a second failure returns a clear message and changes nothing.
6. The panel lists the planned changes in plain words. **Preview** saves a draft; **Apply** sends the same operations to `/changes` with `source: "ai"`, so they enter history and Undo works; **Reject** discards them.

**Model and settings:** the model is `claude-sonnet-5-5` unless `ANTHROPIC_MODEL` is set. The request uses Anthropic's server-side fallback, so if the model declines a request it is retried once on another model. Without a key the AI panel shows setup steps, and the rest of the builder works normally.

**What the AI receives:** the document (structure, text and settings) and the chat history. It never receives data entries.

## 13. API reference

All routes are under `/api/projects`. Request and response bodies are JSON. Errors have the form `{ "errors": ["…"] }`.

| Method and path | Purpose |
|---|---|
| `GET /api/projects` | List projects |
| `POST /api/projects` | Create a project (name, optional description and AI instructions) |
| `GET /api/projects/[id]` | Get the document, its warnings, the history and the redo count |
| `DELETE /api/projects/[id]` | Delete a project |
| `POST /api/projects/[id]/changes` | Apply a change set; returns the document, warnings and history, or 400 with errors |
| `POST /api/projects/[id]/undo` | Undo the last change set |
| `POST /api/projects/[id]/redo` | Redo the last undone change set |
| `POST /api/projects/[id]/draft` | Validate a proposal and save it as a draft for preview (422 if invalid) |
| `POST /api/projects/[id]/ai` | Ask the AI for a proposal |
| `GET /api/projects/[id]/collections/[cid]/entries` | List entries |
| `POST /api/projects/[id]/collections/[cid]/entries` | Add an entry |
| `PUT /api/projects/[id]/collections/[cid]/entries/[eid]` | Update an entry |
| `DELETE /api/projects/[id]/collections/[cid]/entries/[eid]` | Delete an entry |
| `POST /api/projects/[id]/submit/[cid]` | Visitor form submission: 403 if the collection doesn't accept submissions, 422 if invalid, 201 if saved |
| `GET /api/projects/[id]/export` | Export status: files changed by developers since the last export, and the run state |
| `POST /api/projects/[id]/export` | Export to `workspace/<id>/export/` |
| `GET /api/projects/[id]/export/zip` | Download the export as a ZIP |
| `POST /api/projects/[id]/run` | Export, install and start the site on port 3100 |
| `DELETE /api/projects/[id]/run` | Stop the running site |

The exported app has its own smaller API: `POST /api/submit/[cid]` for visitors, and `/api/admin/login` plus `/api/admin/collections/[cid]/entries[/eid]` for the owner.

## 14. Security and privacy

- **Validation everywhere:** every API input is parsed with Zod; every change goes through `applyOps`; section settings are strict.
- **SQL:** all queries use prepared statements. The one statement built as a string, `VACUUM INTO`, uses a server-generated path with quotes escaped.
- **Paths:** project IDs are checked against the ID pattern before any file access, so a request can't reach outside the workspace.
- **AI key:** read on the server only, from `.env.local` or `ant auth login`. `.env.local` is ignored by git.
- **AI privacy:** the AI receives the app's structure, never data entries. Its proposals change nothing until the user presses Apply.
- **Visitor access:** visitors can only read collections with `publicRead` and only submit to collections with `publicSubmit`. Collections created in the Data tab start private.
- **Exported admin panel:** a password from `.env`; on success an httpOnly, SameSite=Lax cookie holds a SHA-256 of the password. It is a single shared password with no expiry or rate limiting, suitable for a local MVP only.
- **Builder:** no login. It is designed to run on the owner's own machine and should not be exposed to a network.

## 15. Testing

| Command | What it runs |
|---|---|
| `npm test` | 24 Vitest unit tests (about 1 s) |
| `npm run test:e2e` | Playwright end-to-end test of the main path |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Type check |

**Unit tests** (`tests/`):
- `core.test.ts` (11 tests): default settings, atomic change sets, unknown sections and settings, duplicate and reserved routes, stable field keys (including Arabic labels), accessibility warnings, entry validation, navigation-bar defaults;
- `history.test.ts` (3): undo and redo order, redo cleared by a new change, drafts that leave the project unchanged;
- `export.test.ts` (6): one file per route, stable IDs, safe escaping of text, data read only from public collections, form submissions to the app's own API, admin panel, RTL layout and extension guide;
- `ai.test.ts` (4): the request names the open page and the owner's instructions, sends the instructions outside the document, and describes changes with the editor's labels. These tests don't call the Anthropic API.

**End-to-end test** (`e2e/main-path.e2e.ts`): creates a project, adds data, shows it on a page, checks the preview, exports, and downloads the ZIP; it then checks that the exported page, `data/app.db` and `.builder/manifest.json` exist. It starts the builder on port 3000 if it isn't running, and uses Microsoft Edge (set `E2E_BROWSER=chromium` to use Playwright's Chromium instead).

**Not covered by automated tests:** preserving developer edits on re-export (`.builder/pending/`, removal rules, line endings) and the live AI. Both were checked by hand, as described in the project report.

## 16. Configuration

Set in `.env.local` (ignored by git):

| Variable | Default | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | none | Enables the AI assistant. Alternatively sign in with `ant auth login`. |
| `ANTHROPIC_MODEL` | `claude-sonnet-5-5` | The Claude model, for example `claude-opus-5-5` |
| `WORKSPACE_DIR` | `./workspace` | Where projects are stored |

Exported apps read `ADMIN_PASSWORD` from their own `.env`, created on the first export.

## 17. Extending the builder

**Add a section type**, for example Testimonials:
1. Add its contract to `SECTION_DEFS` in `lib/sections/catalog.ts`.
2. Write `lib/sections/Testimonials.tsx`, putting `data-node={id}` on the root element.
3. Add its case to the preview page (`app/preview/[id]/[[...path]]/page.tsx`). The generator writes its settings as props automatically; it needs its own case in `sectionJsx` only if the section reads data.
4. Add the file to `COPIED_FILES` in `lib/export/generate.ts`.

The settings panel, validation and AI catalogue pick it up from the contract.

**Add an operation:**
1. Add a Zod object to `opSchema` in `lib/core/ops.ts`.
2. Handle it in `applyOne`.
3. Describe it for users in `describeOp` (also in `ops.ts`).
4. Add it to the AI system prompt's operation list.
5. Add unit tests.

**Add a field type:** add it to `FIELD_TYPES`, handle it in `validateEntry`, and give it an input in the Data tab and the entry manager (`CollectionAdmin`).

Keep `lib/core/` free of React, Next.js and Node APIs, and keep `generate.ts` free of file access, so the core stays easy to test.

## 18. Known limitations

| Limitation | Notes |
|---|---|
| Round trip at Level 2 | Developer edits are kept, but not read back into the visual editor |
| Manual merging | Builder versions of developer-edited files go to `.builder/pending/` |
| Deleted generated files return | The next export recreates a generated file that a developer deleted |
| One entries table | No migrations needed, but weaker typing and no relations between collections |
| Basic exported admin login | One password, no expiry, no rate limiting |
| No drag and drop | Sections are reordered with buttons |
| Images are URLs | No image upload |
| AI-created collections | The `addCollection` operation defaults `publicRead` to true; the AI is instructed to make forms that collect personal data private, and the owner reviews the proposal before applying |
| Local, single user | No accounts, hosting or real-time collaboration |
| No Docker | Runs with plain Node.js |
