# Poriksha Room — Exam App

Online MCQ exam rooms. Students join with a room code, take timed exams, and see leaderboards.

## Deploy

This repo is connected to Vercel. Push to `main` → auto deploy (~40 seconds).

- Build command: `node build.js` (verifies files, no downloads)
- Output directory: `public`
- API: `api/**` stubs → `built/handler.js`

## Editing index.html

1. Open this file on GitHub (phone or computer).
2. Tap ✎ (pencil) → edit → **Commit changes**.
3. Vercel deploys automatically.

## Project layout

- `public/` — frontend (index.html, app.js, style.css, sw.js, icons)
- `built/handler.js` — packed backend (all API routes)
- `api/` — Vercel function stubs
- `vercel.json` — headers + functions config
- `build.js` — build step (verify only)
