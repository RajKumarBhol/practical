# Shared Expenses Terminal v1.0

A full-stack shared expenses management application for flatmates, built with **Next.js 16**, **Prisma ORM**, and **SQLite**. Features a sophisticated CSV import pipeline that detects and resolves 12+ categories of data quality anomalies.

**Live Demo:** https://practical-app.vercel.app  
**GitHub:** https://github.com/RajKumarBhol/practical

---

## Features

- **CSV Import with Anomaly Detection** — Ingests expense CSV files and detects: duplicates, missing payers, unknown users, ambiguous dates, membership out-of-bounds, settlement misclassifications, invalid split percentages, zero amounts, negative amounts, and more
- **Two-Phase Staging Buffer** — All imported rows pass through a staging table; clean rows auto-approve, flagged rows await human review
- **Ledger Audit** — Full searchable ledger of committed expenses with per-user filterable audit trail
- **Cash Settlements** — Debt minimisation algorithm calculates the minimum number of cash transfers to clear all balances
- **Membership Timeline** — Per-flatmate residency windows with date-range validation on all expense assignments
- **Multi-currency** — INR and USD support with configurable exchange rates

---

## AI Tools Used

This project was built in collaboration with **Antigravity** (Google DeepMind AI assistant) using Gemini and Claude models. See [AI_USAGE.md](./AI_USAGE.md) for full details including three documented cases where the AI produced errors and how they were corrected.

---

## Setup Instructions

### Prerequisites

- **Node.js** v18.0.0 or higher — [Download](https://nodejs.org/)
- **Git** — [Download](https://git-scm.com/)

### Local Development

```bash
# 1. Clone the repository
git clone https://github.com/RajKumarBhol/practical.git
cd practical

# 2. Install dependencies
npm install

# 3. Generate Prisma client
npx prisma generate

# 4. Create SQLite database and apply schema
npx prisma db push

# 5. Seed flatmate users and membership timelines
node prisma/seed.js

# 6. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Using the Application

1. **Import CSV** — Click "IMPORT CSV" in the header to load `expenses_export.csv`, or paste CSV content into the Staged Buffer tab
2. **Review Anomalies** — In the "Staged Buffer" tab, click "Review" on any PENDING row to inspect anomalies and approve/reject/edit
3. **View Ledger** — In "Ledger Audit", see all committed transactions with search and per-user filtering
4. **Settle Debts** — In "Cash Settlements", view optimised debt flows and click "MARK PAID" to record payments
5. **Manage Timelines** — In "Timeline", view and edit each flatmate's join/leave dates
6. **Reset** — Click "RESET" in the header to wipe and re-seed the database

---

## Project Documentation

| File | Description |
|------|-------------|
| [SCOPE.md](./SCOPE.md) | Full anomaly log for the CSV and complete database schema |
| [DECISIONS.md](./DECISIONS.md) | Architecture decision log with options considered and rationale |
| [IMPORT_REPORT.md](./IMPORT_REPORT.md) | Row-by-row import report with all detected anomalies |
| [AI_USAGE.md](./AI_USAGE.md) | AI tools used, key prompts, and 3 documented error cases |
| [GUIDE.md](./GUIDE.md) | Detailed operational guide for all application modules |

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16.2.9 (App Router, Server Actions) |
| Database | SQLite via Prisma ORM 6.19.3 |
| Language | TypeScript 5 |
| Styling | Tailwind CSS 4 |
| Deployment | Vercel |
