# Growth Desk — Social Media Product Management & Business Growth

A private web app where the company owner manages every product's social media, and the
Social Media Manager sees exactly what to post, posts it, and reports back.

## Task management

1. The Admin creates a task on a product (or asks **AI** to draft some from the product's data).
2. The Admin assigns it to any team member — they automatically get access to that product.
3. The task appears in that person's **My work** and they receive an **email** with the task, product,
   description, priority, due date and an **Open task** button.
4. Reminders go out automatically: 2 days and 1 day before the deadline, on the day, and when overdue
   (day 1, then every 3 days). Tasks not started after 3 days get a nudge. Admins get a daily summary email.
5. The person updates the **% complete**, adds comments and links, or presses **Ask admin for clarification** (emails the admin).
6. On **Mark completed** the Admin is notified in the app and by email. Changes to deadline, priority or
   instructions email the assignee and are written into the task history.
7. Every file and link stays in the product's **Library** permanently — even after the task is done.

| Who | Sees |
|---|---|
| Admin | **Tasks** dashboard: not started / in progress / overdue / completed / drafts, team progress table (open, overdue, average completion, on-time %), filters by product and person |
| Team member | **My work**: Overdue, New, Due in 7 days, In progress, Not started, Completed — or grouped by product |

Task fields: type (social post / general), title, description, product, assignee, priority, start date, due date,
instructions & notes, caption & hashtags & platforms (post tasks), links (Google Drive, YouTube, reels…), uploads,
status and percentage complete.

### AI task suggestions
AI never creates tasks on its own. When the Admin presses **New task** and picks a product, the AI reads that
product's details, account numbers and trends, open and completed tasks, recent posts and library, and suggests
tasks (with description, action plan, caption, platforms, priority, dates and the reason). The Admin presses
**Use this** to open it in the task form, edits anything and sends it — or writes their own task.

AI keys are managed in **Settings → AI providers**: add as many keys as you like (several accounts per provider),
choose the order with ▲▼, pause, replace, test or delete them. Supported: Google Gemini, Groq, Cerebras, Mistral,
OpenRouter, Together AI (free tiers/models) and OpenAI, Anthropic, DeepSeek, xAI (paid), plus any OpenAI-compatible
service. Keys are encrypted with `ENCRYPTION_KEY` and never shown again. The first key that works is used; each key tries
its models in order; temporary errors are retried; keys that are invalid/expired (skipped 6 h) or out of credit
(skipped 1 h) are passed over automatically. Keys in `OPENAI_API_KEY`/`GEMINI_API_KEY`/`OPENROUTER_API_KEY`/
`ANTHROPIC_API_KEY` are imported once on first start. Results are cached for `AI_CACHE_TTL` seconds.
If no provider works, New task explains why and shows a full **product brief** in text (accounts, growth, open and
completed tasks, posts, library, detected gaps) that can be copied into any AI chat or used to plan manually.

### Content library
Upload images, videos, reels and documents, or paste a link (Google Drive, Dropbox, YouTube, Instagram, Canva…).
Each entry records name, product, date, who shared it, type, the link and the related task. Files up to 20 MB pass
through the API; larger ones (up to 5 GB) upload **directly** to Cloudflare R2 with a one-hour signed link.

## Product workspaces (one page per product)

| Tab | What's there |
|---|---|
| **Overview** | Product details & image, all its social accounts with live follower counts, what's waiting, posts in 30 days, recent activity |
| **Content to post** | Admin shares a caption, hashtags, media, instructions, target platforms, priority, deadline and assignee. Manager copies the caption in one click, starts the task and marks it posted with the link for each platform |
| **Published** | Every post that went live (including ones the manager made independently) with date, platform, account and link |
| **Chat** | Product-only conversation between Admin and manager; messages can reference a specific task |
| **Files** | Brand assets and media for this product (private Cloudflare R2) |
| **Activity** | Full history: content shared, started, posted, files, edits — who and when |

**Manager dashboard ("My work")**: assigned products, unread chats, and everything to post grouped as
Overdue / Due today / Next 3 days / Later. **Notifications** (bell) for new content, chat messages,
posted content, new files and daily deadline reminders.

### Roles

| | Admin (owner) | Social media manager | Viewer |
|---|---|---|---|
| Products, accounts, content tasks | create / edit / delete | sees **assigned products only**; starts & completes tasks, records posts | read |
| Chat, files, published log | full | on assigned products | read |
| Daily numbers & checklist | ✓ | ✓ | read |
| Targets, metric definitions, checklist tasks | ✓ | read | read |
| Users, emails, passwords of others, roles | ✓ | ✗ | ✗ |
| Login emails, private notes, API tokens of accounts | ✓ | ✗ (never sent to the browser) | ✗ |
| Audit log, backups, integrations | ✓ | ✗ | ✗ |

Everyone can change **their own** password; new users and admin-reset passwords must be changed at first sign-in.

### Automatic follower counts (official APIs only)

| Platform | How | What you set | Cost |
|---|---|---|---|
| YouTube | YouTube Data API v3 | `YOUTUBE_API_KEY` on Railway; Channel ID (`UC…`) or `@handle` on the account | Free (10,000 units/day; 1 per check) |
| Telegram | Bot API `getChatMemberCount` | `TELEGRAM_BOT_TOKEN` on Railway (from @BotFather); channel `@username` on the account | Free |
| Discord | Public invite endpoint (`with_counts`) | the invite code (after `discord.gg/`) on the account | Free |
| Instagram, Facebook, LinkedIn, TikTok, X… | manual | enter numbers in **Daily update** | — |

New YouTube, Telegram and Discord accounts have auto-sync switched on by default.
Synced every 6 hours (`SYNC_CRON`) and with **Sync now**. No scraping and no password logins — nothing that risks an account ban.
Publishing/scheduling directly to platforms is not automated
(it needs app review from each platform); the manager publishes and records the link.

---

## Tracker features (from the original sheet)

| What you do | Where |
|---|---|
| Log each account's followers, following, posts, likes, comments, reach and DMs every day | **Daily update → Social accounts** |
| Log revenue, leads, clients, ad spend, website visitors, signups, lectures, MCQs, YouTube, Play Store testers… | **Daily update → Business numbers** |
| Tick off the 30–40 minute daily routine, plus weekly and monthly checks | **Checklist** |
| See total growth, a per-account daily "growth ribbon", trends and plain-language suggestions | **Overview** |
| Keep the account register (baseline numbers, 2FA status, encrypted login email & notes) | **Accounts** |
| Set monthly targets and see on/off track automatically | **Targets & KPIs** |
| Write best/weakest post per account, overall summary and next month's action plan | **Monthly review** |
| Generate weekly / monthly / custom reports, download PDF, export CSV | **Reports** |
| Store insights screenshots, content backups and invoices in Cloudflare R2 | **Files** |
| Manage team members & roles, change password, see activity log, run backups | **Settings** |

```
frontend/  React + Vite + TypeScript  → deploy on Vercel
backend/   Node.js + Express + PostgreSQL → deploy on Railway
           Cloudflare R2 (S3 API) for files, PDF copies and encrypted nightly backups
```

---

## Security — why the code alone gives nobody your data

* **No data in the repository.** Every account, number, file and user lives only in your Railway
  PostgreSQL database and your private R2 bucket. The repo contains code and empty defaults only.
* **All secrets are environment variables** (`DATABASE_URL`, `JWT_SECRET`, `ENCRYPTION_KEY`, R2 keys).
  `.env` files are git-ignored. Someone who clones the repo has nothing to connect to.
* **No public sign-up.** The first admin is created from Railway variables; after that only an admin can add people.
* **Encryption at rest:** login emails, private notes and every cloud backup are encrypted with AES-256-GCM
  using `ENCRYPTION_KEY`. Even someone with database access cannot read them without the key.
* **Passwords** are hashed with bcrypt (cost 12); 10+ characters with letters and numbers required.
* **Brute-force protection:** 20 sign-in attempts per 15 minutes per IP, and an account locks for 15 minutes after 5 wrong passwords.
* **Sessions** are signed JWTs re-checked against the database on every request — disabling a user,
  changing a password or "Sign out on all devices" takes effect immediately.
* **Roles:** Admin (everything), Manager (log data, reviews, reports, files), Viewer (read-only; cannot see encrypted fields).
* **Private R2 bucket:** files get random object keys and are only reachable through 5-minute signed links issued after sign-in.
* **Hardening:** Helmet security headers, strict CORS allow-list, rate limiting, input validation (zod) on every route,
  CSV formula-injection protection, strict CSP and `noindex` on the frontend, full audit log of sign-ins, edits and downloads.

> Keep `ENCRYPTION_KEY` in your password manager. If it is lost, encrypted fields and backups cannot be recovered.

---

## Deploy

### 1. Backend on Railway

1. Railway → **New Project → Deploy from GitHub repo** → choose this repo.
2. In the service **Settings → Root Directory**, set `backend`.
3. Add a database: **New → Database → PostgreSQL** in the same project.
4. Generate secrets on your computer:
   ```bash
   cd backend && npm install && npm run gen:secrets
   ```
5. In the backend service **Variables**, add:

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (reference to the Railway database) |
   | `NODE_ENV` | `production` |
   | `JWT_SECRET` | from `gen:secrets` |
   | `ENCRYPTION_KEY` | from `gen:secrets` (64 hex characters) |
   | `CORS_ORIGINS` | your Vercel URL, e.g. `https://growth-desk.vercel.app` (comma-separate several) |
   | `ADMIN_EMAIL` | your email |
   | `SUPER_ADMIN_EMAIL` | optional; the one super admin account (default shahnawaz@sustainablesolution360.com). Any other admin becomes a member at start-up. |
   | `ADMIN_PASSWORD` | a strong first password (remove this variable after first sign-in) |
   | `ADMIN_NAME` | your name |
   | `APP_TIMEZONE` | `Asia/Karachi` |
   | `MANAGER_EMAIL` / `MANAGER_PASSWORD` / `MANAGER_NAME` | the Social Media Manager's first login (forced to change at first sign-in) |
   | `YOUTUBE_API_KEY` | optional — Google Cloud console → YouTube Data API v3 → API key |
   | `TELEGRAM_BOT_TOKEN` | optional — from @BotFather |

6. **Settings → Networking → Generate Domain.** Copy the URL (e.g. `https://xxx.up.railway.app`).
   Open `https://xxx.up.railway.app/health` — it should show `{"ok":true}`.

Tables are created automatically on start-up, along with the default checklist and business metrics.

### 2. Cloudflare R2 (files, report PDFs, nightly backups)

1. Cloudflare dashboard → **R2 → Create bucket** (e.g. `growth-desk`). Leave public access **off**.
2. **R2 → Manage API tokens → Create API token** with *Object Read & Write* on that bucket only.
3. Add to the Railway backend variables:
   `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`.
4. Redeploy. The Files page unlocks, every generated report keeps a PDF copy in R2,
   and an encrypted backup runs every night at 02:00 (change with `BACKUP_CRON`).

### 2b. Email, AI and large uploads

**Email (Resend, recommended):** create a free account at resend.com → **Domains** → add and verify
`sustainablesolution360.com` (add the DNS records it shows) → **API Keys** → create a key. On Railway set:
`RESEND_API_KEY`, `EMAIL_FROM="Growth Desk <tasks@sustainablesolution360.com>"` and `APP_URL` (your Vercel URL).
Then **Settings → Send a test email to me**. (SMTP via `SMTP_HOST/PORT/USER/PASS` also works on paid Railway plans.)

**AI:** set any of `OPENAI_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY` (and the optional model/fallback variables in `backend/.env.example`). Then **Settings → AI providers → Test keys**.

**Large uploads:** nothing is required: if the browser can't upload straight to R2, the file goes through the server automatically. At start-up the API also tries to set the bucket's CORS rule from `CORS_ORIGINS` (works when the R2 token has *Admin Read & Write*). For the fastest uploads you can set it by hand: Cloudflare → R2 → your bucket → **Settings → CORS Policy → Add**, paste:
```json
[
  {
    "AllowedOrigins": ["https://YOUR-APP.vercel.app"],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedHeaders": ["Content-Type"],
    "MaxAgeSeconds": 3600
  }
]
```

### 3. Frontend on Vercel

1. Vercel → **Add New → Project** → import this repo.
2. **Root Directory:** `frontend` (framework preset Vite is detected).
3. **Environment Variables:** `VITE_API_URL` = your Railway URL (no trailing slash).
4. Deploy, then make sure that Vercel URL is listed in Railway's `CORS_ORIGINS`.
5. Sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`, change the password in **Settings**, then delete
   `ADMIN_PASSWORD` from Railway.

### 4. First-day setup

1. **Products → New product**: name, one-line summary, website (optional) and who manages it. Colour is picked
   automatically; description is under *More options*. You land on the product ready to add accounts.
2. **Add account**: paste the profile link (Instagram, YouTube, Facebook, Telegram, Discord, LinkedIn…). Platform,
   username, chart colour and display name fill in automatically. For YouTube, Telegram and Discord leave the numbers
   empty — they're fetched when you save and update every 6 hours.
3. **Settings → Team → Add person** for extra team members.
4. Every day: **Daily update** (only Instagram/Facebook-style accounts need typing — followers, following, posts) and
   the **Checklist**. Month end: **Monthly review** and **Reports**.

---

## Run locally

```bash
# Postgres running locally, database "smt"
cd backend
cp .env.example .env          # fill JWT_SECRET / ENCRYPTION_KEY via: npm run gen:secrets
npm install && npm run dev    # http://localhost:4000

cd ../frontend
npm install && npm run dev    # http://localhost:5173 (proxies /api to the backend)
```

## API overview

All routes are under `/api` and need `Authorization: Bearer <token>` except `POST /api/auth/login`.

| Area | Routes |
|---|---|
| Auth | `POST /auth/login`, `GET /auth/me`, `POST /auth/change-password`, `POST /auth/logout-all` |
| Accounts | `GET/POST /accounts`, `GET/PUT/DELETE /accounts/:id`, `POST /accounts/import` |
| Daily numbers | `GET/PUT /snapshots/day?date=`, `GET /snapshots/export.csv?start=&end=` |
| Checklist | `GET /checklist?date=`, `POST /checklist/toggle`, `POST/PUT/DELETE /checklist/tasks` |
| Business metrics | `GET/POST /metrics`, `GET/PUT /metrics/day`, `GET /metrics/month`, `PUT /metrics/targets` |
| Review | `GET /reviews?month=`, `PUT /reviews/account`, `PUT /reviews/summary`, `POST/PUT/DELETE /reviews/actions` |
| Dashboard | `GET /dashboard?days=30` |
| Reports | `GET/POST /reports`, `GET /reports/:id`, `GET /reports/:id/pdf`, `DELETE /reports/:id` |
| Files (R2) | `GET/POST /files`, `GET /files/:id/download`, `DELETE /files/:id` |
| Products | `GET/POST /products`, `GET/PUT/DELETE /products/:id`, `POST /products/:id/image`, `GET /products/:id/activity` |
| Tasks | `GET/POST /products/:id/tasks`, `GET/PUT/DELETE …/tasks/:taskId`, `POST …/send`, `PATCH …/status`, `PATCH …/progress`, `POST …/comments`, `POST …/links`, `GET /tasks/mine`, `GET /tasks/all` |
| AI | `POST /products/:id/ai/suggest`, `GET /products/:id/ai/brief`, `GET /system/ai`, `POST /system/ai/test` |
| Library | `GET /products/:id/library?type=&q=`, `POST/DELETE /products/:id/library/links`, `POST /files/presign`, `POST /files/complete` |
| Email | `GET /system/emails`, `POST /system/test-email`, `PATCH /auth/preferences` |
| Published posts | `GET/POST /products/:id/posts`, `DELETE /products/:id/posts/:postId` |
| Chat | `GET /products/:id/messages?after=`, `POST /products/:id/messages` |
| Notifications | `GET /notifications`, `POST /notifications/read` |
| Sync | `POST /accounts/:id/sync`, `GET /accounts/sync-support` |
| Admin | `GET/POST/PATCH /users`, `GET /users/audit`, `GET /system/status`, `GET/POST /system/backups` |

## Branding (Growth Desk for RTL)

The app, emails and PDF reports carry the Resilience Technologies Labs logo and the CEO's contact details.
Frontend values live in `frontend/src/brand.ts`; the backend reads `backend/src/brand.js`, where each value can be
overridden on Railway with `BRAND_APP`, `BRAND_COMPANY`, `BRAND_LEGAL`, `BRAND_CEO`, `BRAND_CEO_TITLE`, `BRAND_EMAIL`,
`BRAND_PHONE` and `BRAND_WEBSITE`. The logo files are `frontend/public/rtl-logo*.png` and `backend/assets/rtl-logo.png`.

PDF reports include the logo header, reporting period, "Generated by <name> on <date>", KPI cards, a follower trend chart,
a net-growth chart, all tables, a logo + "CONFIDENTIAL" watermark and a contact footer with page numbers on every page.

## Team communication

**Messages** has private conversations and a shared **Announcements & meetings** board.

- The admin can message anyone. Team members can message admins, and each other only when the admin ticks
  "Can message other team members" on their profile.
- **Emails are throttled:** at most one email per conversation every 30 minutes (`MESSAGE_EMAIL_GAP_MINUTES`).
  Messages the admin marks *Important* are always emailed.
- **Announcement types:** announcement, meeting, reminder and deadline.
  - Everyone chosen gets an in-app notice and an email.
  - Meetings and deadlines send reminders 24 hours and 1 hour before.
  - Reminders fire at their set time.
  - The check runs every 5 minutes (`EVENT_REMINDER_CRON`).
- **Confirmations:** recipients press *Got it* / *I'll attend*. The admin sees who has seen and confirmed each item.
- **Job titles** are free text, set by the admin in Settings → Team, and shown across the app.

## Joining letters and internship certificates

**Letters & certificates** (admin) and **My documents** (team members).

- **CEO signature:** upload once (photo or scan on white paper). The paper, shadows and margins are removed automatically and the image is cropped to the ink, so it prints at full size, and the signature is printed on every NDA, joining letter and certificate. It is stored encrypted.
- **Automatic for everyone who signed the NDA:** existing signers get their joining letter at start-up, and new members get theirs the moment they sign. The defaults are the role from their job title ("Social Media Manager" → "Social Media Intern"), a start date of the day they joined, three months, and the supervisor line "the Team Lead, <team>", with the team chosen from the position (for example Software Development, Social Media & Marketing, Design & Creative). No personal names appear. They are notified in the app and by email.
- **Joining letter:** the admin can edit role, dates, supervisor, notice period and optional stipend. Each letter gets a running reference number (`RTL/HR/INT/2026/0001`) and is printed on the RTL letterhead (`backend/assets/letterhead.jpg`).
- **Acceptance:** the team member reviews and accepts the letter. Their NDA signature is then placed on it, with the acceptance date. If the terms change later, they are asked to accept again. Accepted letters can't be deleted, because they may have been shared.
- **NDA first:** letters and certificates can only be opened or downloaded after the NDA is signed. Anyone who hasn't signed is sent to the NDA screen first.

### CV and position

Members must upload their CV (PDF or Word .docx, up to 5 MB) before they can accept or download their joining letter or certificate. It is stored encrypted. On Letters & certificates the admin sees a CV column (file, upload date, detected position) with **View** (the CV's text with its skills, plus Open PDF) and **Download**. Every view and download is recorded in the activity log.

- **Position:** the position printed on the letter and certificate is chosen from the CV, using a fixed list of short, standard titles (Software Developer, Mobile App Developer, AI/ML Engineer, Data Analyst, UI/UX Designer, Graphic Designer, Video Editor, Content Writer, Social Media Manager, Digital Marketing Specialist, Business Developer, Project Coordinator, HR Associate, Civil Engineer, GIS Analyst, Research Assistant, Cybersecurity Analyst, DevOps Engineer, QA Engineer, Accountant, Customer Support Specialist), printed with "Intern".
- **How it's chosen:** when an AI key is set, the AI picks the best title from that list. Otherwise the skills and tools in the CV are matched to each position.
- **No clear match:** if the CV gives no clear match, the current position stays and the admin is asked to set it.
- **Scanned CVs:** a scanned CV with no readable text is rejected, with a request for a PDF saved from Word or Google Docs.
- **Admin's choice wins:** if the admin edits the position, a later CV upload does not change it. An issued certificate also fixes the position.
- **Re-acceptance:** if a CV changes the position on an already accepted letter, the member is asked to accept the updated letter.

### Completion certificate: performance rule

The certificate is available only after the internship ends **and** the person's **overall performance score across the whole internship is 90% or higher** (`CERT_MIN_SCORE`).

- **Performance score:** the same number shown on the Performance page — the average of task completion rate and on-time completion rate, over the full internship period.
- **Progress:** members see their overall score so far against the target, with each month shown for information.
- **Claiming it:** once eligible, they press **Get my certificate**. The admin can also issue it, but only when the person is eligible.
- **Numbering:** certificates are numbered `RTL/HR/CERT/2026/0001`.
- **Automatic issue:** every morning (`CERT_CRON`, default 09:10), certificates are issued automatically for internships that have ended where the requirement is met. The member and admins are notified, and it is recorded as "automatic".
- **Admin preview:** the admin can open any member's certificate at any time (**Preview**). It is marked "Preview · not issued" and has no number. Admins only.
- **Early issue:** the admin can issue a certificate before the internship ends or before the requirement is met, after confirming in the form. Early certificates show the internship up to the issue date, and only mention the performance requirement if it is actually met.

### Public verification links and sharing

Every letter and certificate has a permanent public page at `<CREDENTIALS_URL>/verify/<code>`, like the verification pages of online course certificates. The QR code on the PDF points to the same page.

- **The page shows:** the official record (name, role, period, credential ID, issue date, valid or withdrawn) and the certificate image.
- **Sharing:** buttons for **Add to LinkedIn profile**, LinkedIn post, Facebook, X, WhatsApp, copy link and download image.
- **Preview images:** the page and social previews show the real document — the joining letter on the RTL letterhead, or the certificate — with signatures, stamp and QR code.
- **Lookup:** `/verify` lets anyone type a code by hand.
- **No internal names:** the pages never mention the internal workspace.
- **Permanent:** links never expire. Codes are stored permanently, and a page keeps working at every address that reaches the API. A withdrawn certificate shows as withdrawn.
- **Professional address:** the company website (`sustainablesolution360.com`, repo `shanu222/solution360`) forwards `/verify` to this API, so links read `https://sustainablesolution360.com/verify/<code>`. The API checks after start-up (and every 10 minutes) that the website really forwards — it looks for its own `X-RTL-Credentials` header — and only then uses that address. Until then, links use the API's own address, so they never break. `CREDENTIALS_SITE` changes the website, and `CREDENTIALS_URL` forces an address without the check.

### Company stamp and LinkedIn tagging

- **Company stamp:** the official RTL stamp (`backend/assets/rtl-stamp.png`, blue ink on a transparent background) is rendered with a light ink texture and a slight tilt so it looks hand-stamped (`backend/src/services/stamp.js`). It is placed over the CEO signature on joining letters and in the centre of certificates. Each document gets its own stable stamp angle and ink pattern. To change the stamp, replace that image.
- **Captions and posting:** sharing offers ready-made LinkedIn and Instagram captions. **Post on LinkedIn** opens a new LinkedIn post with the caption filled in. The window shows how to tag the company page (type `@Resilience Technologies Labs` and pick the page). In Instagram captions, `@resilience_technologies_labs` is tagged automatically when pasted.
- **Add to LinkedIn profile:** set `LINKEDIN_ORG_ID` (the number in the company page's admin address). Certificates added to profiles then show RTL's logo and link to the company page; without it, they show the company name only.

Every acceptance, download, issue and withdrawal is recorded in the activity log. People are notified in the app and by email.

### Attachments in task comments

When writing a comment or asking for clarification on a task, team members can **Upload document** (PDF, Word, Excel, PowerPoint, images, videos, CSV, ZIP — up to 10 per comment) and **Add Drive link** (Google Drive, Docs, Sheets or any https link). Uploaded files are stored privately in Cloudflare R2 (large files go straight from the browser to R2) and downloaded through short-lived signed links. Every attachment is shown on the comment, added to the task's Content & links and saved in the product library. Emails about the comment list the attachments.

## Time tracking and performance reports

- **Time:** people start/stop a timer on any task they work on, or add time by hand.
  - Only one timer runs per person.
  - A forgotten timer is capped at `MAX_TIMER_HOURS` (default 10).
  - Timers stop when a task is completed.
  - Only work logged on tasks is counted; online presence is never tracked.
- **Performance:**
  - The admin sees the whole team, each person and themselves. Everyone else sees only their own report.
  - Filters: person, product, today / this week / this month / last 30 days / this quarter / custom range.
- **Indicators:**
  - Task completion rate = completed ÷ assigned × 100.
  - On-time rate = completed by the due date ÷ completed × 100.
  - Work progress = average reported progress of active tasks.
  - Also: average time to complete, hours by product, overdue tasks, and comparison with the previous period of the same length.
- **AI summary** (admin) uses the AI keys in Settings, built only from platform data.
  If no key works, rule-based findings are shown instead.
- **Download PDF** produces a branded report with the RTL logo, "Generated by", a watermark and a contact footer.

## KPIs per product

Every product has a **type** that decides its suggested KPIs. The type is set on the product form, and is detected
from the name and website when the product is created. The types are:

| Type | Example product | Suggested KPIs |
|---|---|---|
| Education / e-learning | NET360 | sign-ups, paid enrolments, revenue, active learners, lectures, practice questions, installs, rating |
| E-commerce / store | ShopWalk 360 | revenue, orders, average order value, new customers, visitors, conversion rate, returns, ad spend |
| SaaS / web platform | Meeto360 | sign-ups, active users, paying customers, MRR, demos booked, customers lost, support requests |
| Community / social impact | She360 | members, active members, events, attendees, opportunities shared, partnerships, visitors |
| App testing service | TestLoop | client apps, apps tested, active testers, reports delivered, bugs reported, revenue |
| Games / mobile apps | Free Arcade Hub | installs, daily active users, rating, ad revenue, updates, crash rate |
| YouTube / content channel | Little Wonder Tales | videos, views, watch time, average view duration, channel revenue |
| Company / services | RTL | revenue, leads, proposals, projects won and delivered, client rating, ad spend |

Every product also gets **automatic social KPIs** from its linked accounts: followers gained, posts published,
reach and engagement rate. Nobody types these in.

- **Targets & KPIs** has a card for each product plus Company-wide.
  - The admin sets monthly targets.
  - *Product type & suggested KPIs* adds more suggested KPIs.
  - *Edit metrics* adds custom ones.
- **Daily update → Business numbers** asks only for the selected product's hand-entered numbers.
- Each product's overview page shows its KPIs for the month.

On first start after this update, existing products get a type and their KPI set. The NET360-only metrics (students,
lectures, MCQs) move to NET360 with their history. Company-wide metrics that never had data are retired.

## Checklists per product

Each product has its own routine (daily, weekly and monthly), built from two parts:

- **Its type:** for example, education gets student questions, a question of the day and lecture uploads.
  E-commerce gets orders and stock, product questions, abandoned carts and ad review.
- **Its platforms:** Instagram, Facebook, YouTube, Telegram, Discord, LinkedIn, TikTok or WhatsApp tasks appear
  only when the product has an account there.

When an account is added on a new platform, that platform's tasks are added automatically. The **Company-wide**
checklist keeps the shared business tasks: security checks, backups, database, renewals, payments and the
monthly report.

The admin can:
- add tasks back from **Suggested routine**
- add custom tasks with **Edit tasks**
- remove tasks (past ticks are kept)

On phones the checklist shows a simple *Today* list instead of the week grid.

On first start after this update, the old shared social tasks are retired (their history is kept), and every
product gets its routine.

## Confidentiality agreement (NDA)

Every team member except admins signs the company's Non-Disclosure and Confidentiality Agreement before using the
workspace. This includes people who already had accounts: they are asked the next time they open the app. Until they
sign, every API request except sign-in and the NDA itself is refused with `NDA_REQUIRED`.

- **Signing:** they read the full letter, then enter their full name, optional father's/husband's name, CNIC,
  mobile number and home address. They upload photos of the CNIC front and back and of their signature on paper,
  and type their full name to sign. They then see their complete signed copy, can download it as a PDF, and continue.
- **Evidence:** the CNIC, address, CNIC images and signature are stored encrypted, and the signed PDF (with an
  identity annex) is emailed to the signer and the admins. Records also keep the sign-in IP, browser and a SHA-256
  fingerprint of the exact text agreed to.
- **Admin:** Settings → Team has an **NDA** column. **Signed** opens the full letter, with *Download PDF* and
  *Ask to sign again*. Team members can re-download their own copy in Settings.
- **Changing the wording:** edit `backend/src/services/nda.js` and bump `NDA_VERSION`. Everyone then signs the new version.

- **NDA records (admin):** Settings → NDA records lists every agreement ever signed — current, replaced (after "Ask to sign again"), signed on an earlier version, and removed members — plus who has not signed yet. Admins can view and download the PDF of any of them; older copies show the exact wording that was signed. Team members only ever see and download their own.
