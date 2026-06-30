# Job Matcher Engine

A personal CLI tool that scrapes Workday-based career pages, scores each job
description against my resume using keyword matching, and surfaces only the
roles worth applying to. Built for personal use, not a polished product.

## What it does

- Scrapes job listings from configured company career pages (Workday ATS only, for now)
- Tracks which jobs have already been seen, so re-runs only show new postings
- Fetches the full job description for each new posting
- Scores each JD against my resume using a weighted skill dictionary
  (strong-stack skills count double, weak/generic skills count once)
- Flags titles suggesting a seniority mismatch (Lead/Staff/Principal/etc.)
- Lets me log which jobs I actually applied to, for tracking over time

## Setup

\`\`\`
npm install
\`\`\`

Place your resume PDF in the project root as `resume.pdf` (gitignored, not committed).

## Usage

Run a full scan across all active targets in `targets.json`:
\`\`\`
node index.js
\`\`\`

Scan a single company only:
\`\`\`
node index.js --company=pwc
\`\`\`

Force a full re-scan, ignoring previously-seen jobs:
\`\`\`
node index.js --force
\`\`\`

Combine both:
\`\`\`
node index.js --company=salesforce --force
\`\`\`

## Files

- `targets.json` — company configs (Workday tenant, site, location/filter GUIDs)
- `skillsDictionary.json` — skill list used for scoring, split into strong/weak weight
- `seenJobs.json` — local state, tracks already-seen job IDs (gitignored)
- `appliedJobs.json` — local log of jobs applied to (gitignored)
- `matchedJobs.json` — output of the most recent run (gitignored)

## Known limitations

- Workday ATS only — Greenhouse, Lever, and other ATS platforms aren't supported yet
- Scoring is keyword/dictionary-based, not semantic — it can miss skills phrased
  differently than the dictionary entry, and dictionary terms not yet added
  won't be detected as gaps even if relevant
- Score threshold (50%) is an arbitrary starting point, not calibrated against
  real outcomes yet
- Does not auto-apply to jobs — output is a shortlist for manual review and application
