# Launchroom Promo Kit Agent

An evidence-grounded promotion kit and social media campaign planner built with Next.js and the OpenAI Responses API.

## What it does

- Turns a structured product brief into a 7-stage promo kit: **Sources**, **Strategy**, **Platforms**, **30-Day Calendar**, **Posts**, **Assets**, and **Launch & Analytics**.
- Requires your explicit approval at each stage before advancing; editing or regenerating an earlier stage marks downstream stages stale while keeping locked items intact.
- Checks platform character limits, required CTAs, source citations, and prohibited guarantee claims before output is accepted.
- Generates downloadable PNG social graphics (card, banner, thumbnail, and vertical story) in the browser using your brand colour, logo, and real screenshots.
- Stores campaigns locally in your browser (IndexedDB) and exports a complete kit ZIP (`campaign.md`, `calendar.csv`, `calendar.ics`, per-platform posts, PNG graphics, `completeness.txt`, and `backup.json`).

## Generate a brief from a website

On **New campaign → Product**, enter a public website URL and select **Generate from website**. Review the extracted name, description, audience, features and existing call to action alongside their source quotes, then select **Apply selected fields**. Existing inputs start unchecked; choosing one explicitly replaces it. Features append to notes. Your campaign goals, budget, capacity and channels are never inferred or changed.

This reads a single HTML/plain-text page (supporting standard redirects and compressed responses), not a full crawl or a browser-rendered site. Only the first 24,000 characters of cleaned text are sent to the AI. Missing facts stay blank. A valid server-side `OPENAI_API_KEY` enables AI extraction; if the provider is unavailable, deterministic metadata/content extraction is used as a fallback and manual entry always works.

## Requirements

- Node.js 20 or newer
- An OpenAI API key (`OPENAI_API_KEY`)

## Install and run

From the `promo-kit` directory:

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

For a production build and server:

```bash
npm run build
npm start
```

## Configuration

Copy `.env.example` to `.env.local` for local development, or add the environment variable in Vercel (**Project → Settings → Environment Variables**):

```env
OPENAI_API_KEY=sk-proj-example-do-not-commit-real-keys
```

Set a monthly project spend limit in the OpenAI dashboard and keep Vercel Deployment Protection enabled if you share the deployment URL.

## Tests and verification

Run the unit tests, TypeScript check, and production build:

```bash
npm test
npm run verify
```

Browser regression tests use mocked website-generation responses (no API key or paid requests). After a production build, run:

```bash
npm run test:browser
```

The tests start a production server on port 3100. On Windows they use installed Microsoft Edge by default; elsewhere they use Playwright Chromium. `PLAYWRIGHT_CHANNEL` can select another installed browser. They cover review/apply, preservation of manual inputs, missing credentials, retries and loading states. Live OpenAI extraction requires a valid local key and is not covered by these mocked tests.
