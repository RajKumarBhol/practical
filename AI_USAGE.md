# AI_USAGE.md — AI Tool Usage Log

## Tools Used

| Tool | Version | Purpose |
|------|---------|---------|
| Antigravity (Google DeepMind AI assistant) | Gemini / Claude (multiple sessions) | Full-stack code generation, debugging, deployment, documentation |

---

## How AI Was Used in This Project

The AI assistant (Antigravity) was used throughout the entire development lifecycle:

1. **Architecture planning** — designing the two-phase staging system, entity relationships, and anomaly classification strategy
2. **Code generation** — writing `importer.ts`, `actions.ts`, `db.ts`, schema definitions, and the UI components
3. **Debugging** — diagnosing the Vercel 500 error caused by SQLite's read-only filesystem constraint
4. **Deployment** — configuring `next.config.ts` for `outputFileTracingIncludes`, updating `db.ts` to copy the SQLite database to `/tmp` on Vercel
5. **Documentation** — generating this document and SCOPE.md, DECISIONS.md, IMPORT_REPORT.md

---

## Key Prompts Used

- *"Build a shared expenses app that reads a CSV, detects data anomalies, stages them, and lets a user review/approve before committing to a ledger."*
- *"Fix the Vercel 500 error — the app uses SQLite and it's crashing on the serverless filesystem."*
- *"Generate SCOPE.md with the anomaly log and database schema as required by the assignment."*
- *"Create DECISIONS.md with all significant architectural decisions made during the project."*

---

## Cases Where AI Produced Something Wrong — How It Was Caught and Fixed

### Case 1: `outputFileTracingIncludes` placed inside `experimental` block (TypeScript error)

**What AI did wrong:**  
When fixing the Vercel SQLite deployment issue, the AI initially placed `outputFileTracingIncludes` inside the `experimental` block in `next.config.ts`:

```ts
// WRONG — AI's first attempt
const nextConfig: NextConfig = {
  reactCompiler: true,
  experimental: {
    outputFileTracingIncludes: {   // ← TypeScript error: not a valid experimental key
      "/*": ["./prisma/**/*"],
    },
  },
};
```

**How it was caught:**  
The IDE immediately showed a TypeScript lint error:  
`Object literal may only specify known properties, and 'outputFileTracingIncludes' does not exist in type 'ExperimentalConfig'.`

**How it was fixed:**  
The AI self-corrected in the next edit, moving `outputFileTracingIncludes` to the root `NextConfig` level, which is its correct location in Next.js 15+:

```ts
// CORRECT — fixed version
const nextConfig: NextConfig = {
  reactCompiler: true,
  outputFileTracingIncludes: {
    "/*": ["./prisma/**/*"],
  },
};
```

---

### Case 2: Git push hanging indefinitely waiting for macOS Keychain authentication

**What AI did wrong:**  
The AI attempted `git push -u origin main` as a background terminal command, assuming authentication would be handled automatically by the macOS Keychain credential helper. The command hung silently for over 30 seconds without producing any output or error.

**How it was caught:**  
After multiple `command_status` checks showed no output for 30+ seconds, it was clear the command was blocking on a GUI authentication prompt that the AI's terminal environment couldn't interact with.

**How it was fixed:**  
The AI switched strategy: installed the `gh` CLI tool via Homebrew, used `gh auth login --web` which produces a human-readable device code (`15C1-628D`) and a URL (`https://github.com/login/device`). The user approved the device code in the browser. After that, `gh auth setup-git` configured git to use the `gh` credential helper, and `git push` succeeded immediately without hanging.

---

### Case 3: Vercel deployment using `--yes` flag failed due to invalid project name

**What AI did wrong:**  
On the first deploy attempt with `npx vercel --prod --yes`, Vercel rejected the project name `Practical` (derived from the folder name `~/Downloads/Practical`) because it contained uppercase letters and did not meet Vercel's naming rules (must be lowercase, alphanumeric, dots, underscores, or dashes).

**Error received:**
```
Error: Project names can be up to 100 characters long and must be lowercase. 
They can include letters, digits, and the following characters: '.', '_', '-'. 
However, they cannot contain the sequence '---'. (400)
```

**How it was caught:**  
The command failed with exit code 1 and the error message was clearly shown in terminal output.

**How it was fixed:**  
The AI dropped the `--yes` flag to allow interactive mode, and when Vercel prompted `Name?`, entered `practical-app` (a valid lowercase name). The deployment then succeeded and was aliased to `https://practical-app.vercel.app`.

---

## Summary Assessment

The AI was highly productive for code generation, architecture, and deployment tasks. The three errors above were all caught either by TypeScript's static type checker, by observing hung/failed terminal commands, or by reading explicit error messages. None produced incorrect business logic that reached the final system undetected. The AI's self-correction speed (typically one follow-up edit or command) was fast once the error was identified.
