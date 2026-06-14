# SCOPE.md — Anomaly Log & Database Schema

## Project Summary

This application is a **Shared Expenses Terminal** built for a flatmate group (Aisha, Rohan, Priya, Meera, Sam, Dev, Kabir). It ingests a CSV of 43 historical expense rows, detects data quality issues, stages them for review, and reconciles them into a clean relational ledger with balance tracking and settlement calculation.

---

## CSV Anomaly Log

The following anomalies were detected in `expenses_export.csv` during analysis and system design. Each anomaly code maps to a detection handler in `src/lib/importer.ts`.

### Row-by-Row Anomaly Inventory

| Row | Description | Anomaly Code(s) | What Was Found | How Handled |
|-----|-------------|-----------------|----------------|-------------|
| 6 | `dinner - marina bites` | `DUPLICATE` | Exact same date (2026-02-08), payer (Dev), and amount (3200) as Row 5 (`Dinner at Marina Bites`). Minor description variation (lowercase, dash). | Flagged as `PENDING`. Reviewer can reject the duplicate via Staged Buffer UI. |
| 7 | `Electricity Feb` | *(amount formatting)* | Amount was `"1,200"` with comma separator inside quotes. Not a blocking anomaly but required cleaning. | Commas stripped, parsed as `1200`. Auto-approved. |
| 9 | `Movie night snacks` | *(name casing)* | Payer written as `priya` (lowercase). | Fuzzy matched to `Priya` (case-insensitive). Auto-approved. |
| 10 | `Cylinder refill` | *(precision)* | Amount was `899.995` — three decimal places. | Rounded to `900.00` (2 decimal places). Auto-approved. |
| 11 | `Groceries DMart` | *(name abbreviation)* | Payer recorded as `Priya S` instead of `Priya`. | Prefix fuzzy-matched to `Priya`. Auto-approved. |
| 13 | `House cleaning supplies` | `MISSING_PAYER` | `paid_by` field is empty — person who paid is unknown. | Flagged `PENDING`. Reviewer must assign payer before approving. |
| 14 | `Rohan paid Aisha back` | `SETTLEMENT_LOGGED_AS_EXPENSE` | Description says "paid back", notes say "settlement not an expense??". This is a cash transfer, not a shared group expense. | Flagged `PENDING`. Reviewer can reject or re-classify as settlement via Cash Settlements tab. |
| 15 | `Pizza Friday` | `INVALID_SPLIT_DETAILS` | Percentage split: `Aisha 30% + Rohan 30% + Priya 30% + Meera 20% = 110%`. Total exceeds 100%. | Flagged `PENDING`. Reviewer must correct percentages before approval. |
| 23 | `Parasailing` | `UNKNOWN_USER` | `split_with` includes `"Dev's friend Kabir"` — name doesn't match database user `Kabir`. | Flagged `PENDING`. Reviewer must correct the split member name. |
| 25 | `Thalassa dinner` | `DUPLICATE` | Same date (11/03/2026), similar description to Row 24 (`Dinner at Thalassa`). Notes say "Aisha also logged this I think hers is wrong". | Flagged `PENDING`. One of the two rows should be rejected. |
| 26 | `Parasailing refund` | `NEGATIVE_AMOUNT` | Amount is `-30 USD`. Represents a refund when one slot was cancelled. | Flagged with `NEGATIVE_AMOUNT`. Treated as a negative expense (refund). Not a blocker by itself but kept `PENDING` for reviewer awareness. |
| 27 | `Airport cab` | `AMBIGUOUS_DATE` | Date is `Mar 14` — month-day-only format with no year. Year 2026 assumed by context. | Flagged `PENDING` — reviewer can confirm or correct the date. |
| 27 | `Airport cab` | *(trailing whitespace)* | Payer written as `rohan ` (trailing space). | Trimmed and case-matched to `Rohan`. |
| 28 | `Groceries DMart` | `MISSING_CURRENCY` | Currency field is empty. | Defaulted to group base currency `INR`. Logged in `anomalyDetails`. |
| 31 | `Dinner order Swiggy` | `ZERO_AMOUNT` | Amount is `0`. Notes say "counted twice earlier - fixing later". | Flagged `PENDING`. Zero-amount rows are treated as errors. |
| 34 | `Deep cleaning service` | `AMBIGUOUS_DATE` | Date `04/05/2026` could be April 5 or May 4. The note itself says "format is a mess". | Flagged `PENDING`. Reviewer must confirm the intended date. |
| 36 | `Groceries BigBasket` | `MEMBERSHIP_OUT_OF_BOUNDS` | Split list includes `Meera` but the expense date (2026-04-02) is after Meera's departure (2026-03-31). Note says "oops Meera still in the group list". | Flagged `PENDING`. Reviewer must remove Meera from split_with. |
| 38 | `Sam deposit share` | `SETTLEMENT_LOGGED_AS_EXPENSE` | Sam pays Aisha 15,000 as a deposit. This is a one-to-one transfer (Sam → Aisha), not a shared group expense. | Flagged `PENDING`. Should be reclassified as a settlement or cleared. |
| 42 | `Furniture for common room` | *(split_type mismatch)* | `split_type` is `equal` but `split_details` contains share ratios `Aisha 1; Rohan 1; Priya 1; Sam 1`. With equal shares of 1 each, the result is numerically the same, so this is a no-op inconsistency. | Logged in `anomalyDetails` but auto-approved since the math is equivalent. |
| Multiple | Various date formats | `AMBIGUOUS_DATE` / `INVALID_FORMAT` | Dates appear in four different formats: `YYYY-MM-DD`, `DD/MM/YYYY`, `MM/DD/YYYY`, and `Mon DD` (e.g., `Mar 14`). | Multi-format parser handles all cases; ambiguous cases (where both D and M ≤ 12) flagged as `AMBIGUOUS_DATE`. |

---

## Summary of Anomaly Types Detected

| Anomaly Code | Count | Description |
|---|---|---|
| `DUPLICATE` | 2 | Same date + payer + amount + similar description |
| `SETTLEMENT_LOGGED_AS_EXPENSE` | 2 | Cash transfer recorded as shared group expense |
| `MISSING_PAYER` | 1 | `paid_by` column empty |
| `INVALID_SPLIT_DETAILS` | 1 | Percentages sum to 110% |
| `UNKNOWN_USER` | 1 | Split member name not found in database |
| `MEMBERSHIP_OUT_OF_BOUNDS` | 1 | Expense date outside member's residency window |
| `AMBIGUOUS_DATE` | 2 | Date format ambiguous (DD/MM vs MM/DD) |
| `ZERO_AMOUNT` | 1 | Amount is zero |
| `NEGATIVE_AMOUNT` | 1 | Negative amount (refund) |
| `MISSING_CURRENCY` | 1 | Currency field blank |
| Auto-cleaned (non-blocking) | ~5 | Comma formatting, trailing whitespace, casing, rounding, split_type mismatch |

---

## Database Schema

**Provider:** SQLite (via Prisma ORM)  
**Schema file:** `prisma/schema.prisma`

### Entity Relationship Overview

```
User ──< GroupMembership >── Group
User ──< Expense (as payer)
User ──< ExpenseSplit
Expense ──< ExpenseSplit
Group ──< Expense
Group ──< StagedExpense
StagedExpense ──? Expense (resolvedExpense)
StagedExpense ──? User (resolvedBy)
```

### Tables

#### `User`
| Column | Type | Notes |
|--------|------|-------|
| id | String (UUID) | Primary key |
| name | String | Unique display name |
| email | String? | Optional, unique |
| passwordHash | String? | Not used in MVP |
| createdAt | DateTime | Auto-set |
| updatedAt | DateTime | Auto-set |

#### `Group`
| Column | Type | Notes |
|--------|------|-------|
| id | String (UUID) | Primary key |
| name | String | Group display name |
| baseCurrency | String | Default `INR` |
| createdAt | DateTime | Auto-set |
| updatedAt | DateTime | Auto-set |

#### `GroupMembership`
| Column | Type | Notes |
|--------|------|-------|
| id | String (UUID) | Primary key |
| groupId | String | FK → Group |
| userId | String | FK → User |
| joinedAt | DateTime | When the member joined |
| leftAt | DateTime? | When the member left (null = still active) |
| createdAt | DateTime | Auto-set |
| updatedAt | DateTime | Auto-set |
**Unique:** `(groupId, userId)` — one membership record per user per group  
**Index:** `(groupId, joinedAt, leftAt)` — for date-range membership queries

#### `Expense`
| Column | Type | Notes |
|--------|------|-------|
| id | String (UUID) | Primary key |
| groupId | String | FK → Group |
| description | String | Free text |
| amount | Decimal | Canonical amount in the stored currency |
| currency | String | `INR`, `USD`, etc. |
| exchangeRate | Decimal | Conversion rate to base currency; default 1.0 |
| dateIncurred | DateTime | Date the expense occurred |
| paidById | String | FK → User |
| splitType | String | `EQUAL`, `UNEQUAL`, `PERCENTAGE`, `SHARE` |
| notes | String? | Optional free text |
| isSettlement | Boolean | True if this is a cash settlement transfer |
| createdAt | DateTime | Auto-set |
| updatedAt | DateTime | Auto-set |

#### `ExpenseSplit`
| Column | Type | Notes |
|--------|------|-------|
| id | String (UUID) | Primary key |
| expenseId | String | FK → Expense |
| userId | String | FK → User |
| amount | Decimal | Amount this user owes for this expense |
| splitValue | Decimal? | Raw split value (percentage, share count, or fixed amount) |
| createdAt | DateTime | Auto-set |
| updatedAt | DateTime | Auto-set |
**Unique:** `(expenseId, userId)` — one split row per user per expense

#### `StagedExpense`
| Column | Type | Notes |
|--------|------|-------|
| id | String (UUID) | Primary key |
| groupId | String | FK → Group |
| rawRowData | String | JSON-serialized original CSV row |
| dateRaw | String | Raw date string from CSV |
| description | String | As parsed from CSV |
| paidByRaw | String | Raw payer name from CSV |
| amountRaw | String | Raw amount string from CSV |
| currencyRaw | String? | Raw currency from CSV |
| splitTypeRaw | String? | Raw split type from CSV |
| splitWithRaw | String? | Raw split_with value from CSV |
| splitDetailsRaw | String? | Raw split_details from CSV |
| notesRaw | String? | Raw notes from CSV |
| anomalies | String | JSON array of anomaly codes |
| anomalyDetails | String | JSON object with anomaly detail messages |
| status | String | `PENDING`, `APPROVED`, `REJECTED`, `RESOLVED_EDITED` |
| resolvedExpenseId | String? | FK → Expense (once approved) |
| resolvedById | String? | FK → User (reviewer) |
| resolvedAt | DateTime? | When resolution happened |
| createdAt | DateTime | Auto-set |
| updatedAt | DateTime | Auto-set |
