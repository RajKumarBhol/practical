# DECISIONS.md — Decision Log

A record of each significant architectural and design decision made during development of the Shared Expenses Terminal.

---

## Decision 1: SQLite over PostgreSQL for local development

**Options considered:**
- A. SQLite with Prisma (file-based, zero-config)
- B. PostgreSQL with Prisma (networked, production-grade)
- C. In-memory data store (no persistence)

**Decision:** SQLite (Option A)

**Rationale:** The assignment is a self-contained practical task assessed on a single machine. SQLite requires zero external services and is fully supported by Prisma ORM. It means any reviewer can clone the repo and run `npx prisma db push` without setting up a database server. All schema and relations are identical to what would be used in PostgreSQL — switching is a one-line change in `schema.prisma`. The trade-off is that SQLite cannot handle concurrent writes in production, but this is acceptable for the assessment context.

---

## Decision 2: Two-Phase Import with a StagedExpense buffer

**Options considered:**
- A. Parse CSV → directly insert into Expense table, skip bad rows
- B. Parse CSV → write all rows to a `StagedExpense` staging table, flag anomalies, allow reviewer to resolve before committing

**Decision:** Option B (staging buffer)

**Rationale:** A direct import loses the original bad data forever. The staging approach is audit-ready: every original CSV row is preserved verbatim in `rawRowData` (JSON), anomalies are recorded with machine-readable codes and human-readable detail strings, and the reviewer can correct values via the dashboard UI before committing. Rows with no blocking anomalies are auto-approved and immediately converted to real `Expense` records. Rows with blocking anomalies sit in `PENDING` status for human review. This mirrors real-world ETL (Extract-Transform-Load) practices.

---

## Decision 3: Classifying anomalies as "blocking" vs. "auto-cleanable"

**Options considered:**
- A. All anomalies block import and require manual review
- B. Some anomalies are auto-cleaned (safe transformations), others block until reviewed

**Decision:** Option B

**Rationale:** Treating every anomaly as blocking would make the reviewer's job impractical for large imports. Transformations that are unambiguous (stripping comma separators from `"1,200"`, trimming trailing whitespace from `rohan `, case-normalising `priya` to `Priya`, rounding `899.995` to `900.00`) are safe to apply silently. These are logged in `anomalyDetails` for auditability but do not set status to `PENDING`. Genuinely ambiguous issues (duplicate rows, missing payer, ambiguous dates, percentage totals not equaling 100%) require a human decision and remain `PENDING`.

**Blocking anomaly codes:** `DUPLICATE`, `MISSING_PAYER`, `UNKNOWN_USER`, `MEMBERSHIP_OUT_OF_BOUNDS`, `INVALID_SPLIT_DETAILS`, `AMBIGUOUS_DATE`, `INVALID_FORMAT`, `ZERO_AMOUNT`

**Auto-cleaned (non-blocking):** comma formatting, whitespace trimming, case normalisation, three-decimal rounding, `MISSING_CURRENCY` (defaults to group base currency), `NEGATIVE_AMOUNT` (treated as refund)

---

## Decision 4: Name resolution via fuzzy/prefix matching

**Options considered:**
- A. Exact string match only — reject anything that doesn't match perfectly
- B. Case-insensitive exact match + prefix fuzzy match
- C. Full edit-distance (Levenshtein) fuzzy matching

**Decision:** Option B

**Rationale:** The CSV data contains three types of name variations: different casing (`priya` vs `Priya`), abbreviations (`Priya S` vs `Priya`), and trailing whitespace (`rohan `). All three are handled by: (1) trim + lowercase exact match, (2) prefix/suffix substring matching. Full Levenshtein would risk false positives — e.g., matching `Priya` to `Meera` on a typo — which is dangerous in a financial context. The prefix approach is conservative enough to be safe while covering the actual variations in the CSV.

---

## Decision 5: Date parser supporting four formats

**Options considered:**
- A. Only accept ISO 8601 (`YYYY-MM-DD`) and reject all other formats
- B. Accept ISO 8601 + `DD/MM/YYYY` + `Mon DD` (e.g., `Mar 14`), flag ambiguous cases

**Decision:** Option B

**Rationale:** The CSV contained dates in at least four distinct formats, which is a real-world data quality problem. Rejecting non-ISO dates would have blocked 60%+ of the rows unnecessarily. The parser handles `YYYY-MM-DD`, `DD/MM/YYYY` (disambiguated when day > 12), and `Mon DD` (year assumed as 2026 from context). When a date like `04/05/2026` appears where both parts ≤ 12, it is flagged `AMBIGUOUS_DATE` and sent to the staging buffer for human confirmation. This is the safest approach: resolve what is unambiguous automatically, and escalate genuine ambiguity.

---

## Decision 6: Settlement detection heuristic

**Options considered:**
- A. Only flag as settlement if `isSettlement` column is explicitly set
- B. Heuristically detect settlement transactions based on description keywords and split pattern
- C. Treat all single-recipient expenses as settlements

**Decision:** Option B

**Rationale:** The CSV had no `isSettlement` column. The data contained at least two rows that were semantically settlements (a repayment and a deposit transfer) but were formatted as regular expenses. Detection uses a combination of: description keywords (`paid back`, `settle`), notes keywords (`settlement`), and structural pattern (single recipient, no split_type specified). This heuristic catches the known cases without flagging legitimate single-recipient expenses. Borderline cases are sent to `PENDING` for the reviewer to reclassify.

---

## Decision 7: Hardcoded exchange rate for USD (83.5 INR/USD)

**Options considered:**
- A. Call a live currency API at import time
- B. Use a hardcoded representative rate for the assessment period
- C. Store amounts only in original currency, convert at display time

**Decision:** Option B

**Rationale:** The practical scope does not require live FX data, and adding an external API dependency introduces network failure modes. A hardcoded rate of `83.5 INR/USD` (approximate mid-2026 rate) is sufficient for balance calculations in this assessment context. The `exchangeRate` column exists in the schema precisely so this can be swapped for a live rate without schema changes.

---

## Decision 8: Next.js Server Actions for all data mutations

**Options considered:**
- A. Separate REST API routes (`/api/import`, `/api/expenses`, etc.)
- B. Next.js Server Actions (inline async functions called from components)
- C. tRPC

**Decision:** Option B

**Rationale:** Server Actions are the idiomatic, modern approach in Next.js 15+. They colocate the server-side logic with the UI that triggers it, eliminate the need for explicit API route files, and benefit from automatic type-safety between client and server. They also simplify the `revalidatePath()` cache invalidation pattern. For a single-group MVP, the complexity of a REST API or tRPC is unnecessary.

---

## Decision 9: Membership date validation on import and on manual approval

**Options considered:**
- A. Validate membership dates only at import time
- B. Validate at both import time AND when a reviewer manually approves a staged expense
- C. No membership validation — flag as informational only

**Decision:** Option B

**Rationale:** A reviewer might manually change the expense date when approving a `PENDING` row. If validation only runs at import time, the reviewer could accidentally approve a corrected date that still falls outside a member's residency window. Double-validation (in `detectAnomalies` and in `resolveStagedExpenseAction`) prevents this class of data corruption.
