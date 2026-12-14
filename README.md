# Spiro Spero

A private writing studio for a small group of invited authors: a Google Docs–style chapter editor, co-authoring, reusable formatting presets, and a publishing guide that tells you how long your book should be and what trim size fits its genre.

## Features

- **Chapter editor (Google Docs–style):** menus (File, Edit, View, Insert, Format, Tools, Help), toolbar with fonts, sizes, colors, highlight, alignment, line & paragraph spacing, lists/checklists, indent, tables, images (upload, paste or drop), links, special characters, page breaks and scene breaks, paint format, find & replace, word count, document outline, print layout or pageless view, zoom, spell check, voice typing, focus mode, keyboard shortcuts, import (.docx/.txt/.md) and export (Word, HTML, text, PDF via print).
- **Autosave & version history:** saves as you type, keeps a version every 10 minutes and on Ctrl+S, named versions, preview and restore.
- **Co-authoring:** share a project with editors, commenters or viewers; see who else is in a chapter; threaded comments on selected text; conflict-safe saving when two people edit the same chapter.
- **Streamlined chapters:** one-click new chapter, outline mode (create many from a list), import a whole manuscript and split it into chapters, reorder, duplicate, statuses (outline/draft/revising/final), word counts.
- **Formatting presets:** page size & margins, fonts, spacing, indents, headings, drop caps, scene-break symbol. Save as presets, apply to one chapter, selected chapters or the whole project, and share presets with specific people or everyone.
- **Publishing guide:** typical word counts, chapter lengths, trim sizes and font sizes by book type and genre; your project's printed page count and manuscript (US Letter) page count, chapter by chapter.
- **Admin dashboard:** invite-only sign-up, search people, change roles, disable accounts, sign people out everywhere, view their projects.
- **AI assistant:** Gemini, called from the server so the API key stays private.

## Tech stack

React 19, Vite, Tailwind CSS + daisyUI, TipTap 3 (ProseMirror), Convex (database, functions, file storage) with Convex Auth 2.x.

## Setup and deployment

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for the full guide: creating the Convex project, environment variables, production on Vercel, and a go-live checklist.

Quick start for local development:

```bash
npm install
npx convex dev            # creates/links the Convex project, writes .env.local, pushes the backend
npx convex env set ADMIN_EMAIL you@example.com
npm run dev               # in a second terminal
```

Sign-up is invite-only. The account whose email matches `ADMIN_EMAIL` becomes the admin automatically; invite everyone else from **Admin → Invites**. Authentication uses Convex Auth 2.x (email + password via its password component; see `convex/auth.js` and `convex/convex.config.js`).
