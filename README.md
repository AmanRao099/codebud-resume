# MYCODEBUD Resume

Free resume screening for students, under the MyCodeBud brand. A student signs
up, uploads a PDF or .docx, and sees straight away how an ATS reads it: a score
out of 100, six component scores, every finding as a short caption, and the
fixes ranked by how much they would raise the score. Every resume is stored, and
the review team verifies each one by hand against the analyser's captions.

Free to use and free to run: no payments, no paid APIs, no AWS.

## Stack

| Part | What | Cost |
| --- | --- | --- |
| App | Next.js 15 (pages + route handlers in one deployable) | Vercel Hobby, free |
| Database + file storage | MongoDB; files in GridFS (`resume_files` bucket) | Atlas M0, free (512 MB) |
| Analyser | Pure TypeScript port of MyCodeBud's `resume_parser.py`, pdf.js (via `unpdf`) and `fflate` for .docx | runs inside the app |
| Look | MyCodeBud's Machined Hive theme, fonts, logo, honeycomb field, copied from `codebud-platform` | — |

No object store, no queue, no email service, no LLM. The analyser is
deterministic, so the same file always gets the same score.

### Free-tier arithmetic

- A typical resume PDF is 100-300 KB plus ~10 KB of analysis. Only each
  student's latest **3** uploads are kept (older files are deleted), so 512 MB
  holds roughly **1,000-1,500 students**. Past that, move to a second free
  cluster or the paid tier.
- Uploads are capped at **4 MB** (Vercel refuses bodies over 4.5 MB) and **10
  uploads per student per day**.
- Vercel Hobby is for non-commercial use. If the platform is run commercially,
  the Vercel Pro plan or a free alternative host (Render, Railway free tiers,
  any VM) is needed; the app also builds a standalone Docker-ready server.

## Roles

| Role | How they get in | What they can do |
| --- | --- | --- |
| Student | Open sign-up at `/signup` | Upload, see score, captions, fixes, reviewer remarks; keep 3 versions; download or delete their resumes; edit profile; change password |
| Reviewer (admin) | Added by the owner in Settings | Overview, review queue, review screen, students, CSV reports |
| Owner (admin) | `npm run seed:admin` | Everything a reviewer can, plus add / disable / reset reviewers |

## How a review works

1. Upload: the file is checked by its bytes (a renamed file is refused), read,
   parsed, scored and captioned. Integrity checks run against the database:
   email on the resume vs the account email, name vs account name, and whether
   any other account uploaded the same file or the same text.
2. The resume enters the **Review Queue** as *Pending review*.
3. The **review screen** shows the PDF (or the extracted text for .docx) on the
   left and the analyser's captions on the right. The reviewer ticks each
   caption *confirmed* or crosses it *incorrect*, then records a decision:
   **Verified**, **Needs changes** or **Rejected** (the last two require remarks
   the student will see). An optional score override corrects a misread.
   *Save & next* moves to the next resume in the same filtered queue.
4. The student sees the decision, the remarks and the final score. Uploading a
   new version puts it back in the queue. Every decision is kept in the
   resume's review history.

Integrity captions name other accounts and are never sent to students.

## Source map

| Path | What it is |
| --- | --- |
| `src/lib/analyser/` | Extraction (`extract.ts`), parsing (`parse.ts`), ATS score (`score.ts`), captions (`captions.ts`). No Next.js imports. Keep `parse.ts` / `score.ts` in step with `codebud-auth/server/resume_parser.py`. |
| `src/lib/server/resumes.ts` | Upload pipeline, GridFS, versions, integrity captions, re-analysis, deletion |
| `src/lib/server/admin.ts` | The one queue pipeline (queue, CSV export and "next" all use it) |
| `src/lib/server/auth.ts` | Sign-in, sessions (JWT cookie + session version), throttling |
| `src/middleware.ts` | Route guard by role, CSRF origin check |
| `src/components/admin/AdminShell.tsx` | Sidebar + top bar, laid out like MyCodeBud's admin |
| `src/app/admin/resumes/[id]/ReviewScreen.tsx` | The review screen |
| `src/styles/theme.css` | Copied from `codebud-platform/src/styles/theme.css`; re-copy, don't edit |

## Security notes

- Files are only streamed through `/api/files/:id` to their owner or an admin,
  `Cache-Control: private, no-store`. No public links.
- Passwords: bcrypt. Login throttle: 5 failures per email + IP, 30 per email,
  15 minutes. Sign-ups: 10 per IP per hour.
- Changing or resetting a password bumps the account's session version, which
  ends every other session.
- Mutating API calls must come from the app's own origin. Production sends a
  CSP, HSTS and frame-ancestors 'self'.
- .docx reading is zip-bomb bounded; PDFs are read for at most 8 pages.
- CSV export prefixes formula-looking cells so Excel does not run them.

## Local setup

Requires Node 20+.

```bash
npm install
cp .env.example .env.local        # set SESSION_SECRET (see the file)
npm run db:memory                 # terminal 1: local MongoDB on :27019, data in .data/
npm run seed:admin -- you@example.com "Your Name"    # prints the owner password
npm run dev                       # http://localhost:3200
npm run test:analyser             # analyser checks against scripts/fixtures
npm run test:analyser -- some.pdf # print the full analysis of any resume
```

## Deploy for free (Vercel + Atlas, no AWS)

1. **Atlas:** create a free **M0** cluster. Choose **Google Cloud** or **Azure**
   as the provider (Mumbai / Pune region) to keep everything off AWS. Create a
   database user, and in Network Access allow `0.0.0.0/0` (Vercel has no fixed
   IPs on the free plan).
2. **Vercel:** import this repository (framework Next.js, root: this folder).
   Set environment variables:

   | Variable | Value |
   | --- | --- |
   | `MONGODB_URI` | the Atlas connection string |
   | `MONGODB_DB` | `codebud_resume` |
   | `SESSION_SECRET` | 48+ random characters |

   Functions run in Mumbai (`bom1`, see `vercel.json`).
3. Create the owner from your machine against the same database:
   `MONGODB_URI="<atlas uri>" MONGODB_DB=codebud_resume npm run seed:admin -- you@example.com "Your Name"`
4. Optional: point a subdomain such as `resume.mycodebud.com` at the Vercel
   project (Vercel Domains, free).
