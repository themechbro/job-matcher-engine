# Job Matcher Engine

A personal CLI tool that scrapes Workday-based career pages, scores each job description against my resume using keyword matching, and surfaces only the roles worth applying to.

> **Note:** Built for personal use, not intended as a polished product.

---

## Features

- Scrapes job listings from configured company career pages (currently supports **Workday ATS** only)
- Tracks previously discovered jobs, so subsequent runs only show new postings
- Fetches the complete job description for every new listing
- Scores each job description against a resume using a weighted skill dictionary
  - **Strong-stack skills** receive higher weight
  - **Weak/generic skills** receive standard weight
- Flags roles with likely seniority mismatches (e.g. **Lead**, **Staff**, **Principal**, etc.)
- Keeps a local record of submitted job applications for tracking

---

## Installation

Install dependencies:

```bash
npm install
```

Place your resume PDF in the project root as:

```text
resume.pdf
```

> The resume file is gitignored and should not be committed.

---

## Usage

### Scan all configured companies

```bash
node index.js
```

### Scan a single company

```bash
node index.js --company=pwc
```

### Force a full re-scan

Ignores previously seen jobs.

```bash
node index.js --force
```

### Scan a single company and force a full re-scan

```bash
node index.js --company=salesforce --force
```

---

## Project Files

| File | Purpose |
|------|---------|
| `targets.json` | Company configurations (Workday tenant, site, location/filter GUIDs) |
| `skillsDictionary.json` | Weighted skill dictionary used for resume matching |
| `seenJobs.json` | Stores IDs of previously discovered jobs *(gitignored)* |
| `appliedJobs.json` | Tracks jobs that have been applied to *(gitignored)* |
| `matchedJobs.json` | Output from the latest scan *(gitignored)* |

---

## Known Limitations

- Supports **Workday ATS** only. Other ATS platforms (Greenhouse, Lever, Ashby, etc.) are not currently supported.
- Matching is **keyword/dictionary-based**, not semantic.
  - Skills phrased differently from the dictionary may not be detected.
  - Missing dictionary entries won't be identified as relevant skills.
- The current **50% score threshold** is an initial heuristic and has not been calibrated against real-world application outcomes.
- The tool **does not automatically apply** to jobs. It simply generates a shortlist for manual review.
