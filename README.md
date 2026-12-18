# MY LIFE — All-in-One Personal Management Web Application

**MY LIFE** is a private, production-quality personal digital headquarters built with **Next.js (App Router)**, **React**, **TypeScript**, **Tailwind CSS**, **Shadcn-style UI**, **Zod**, and **Supabase** (PostgreSQL + Auth + Private Storage + Row Level Security).

---

## Key Modules

1. **Home Dashboard (`/`)** — Personalized greeting, current date/day, total stored documents, today's expenses, this month's expenses, total income, available balance, upcoming bills, upcoming reminders, recent documents, recent transactions, and 6 quick-action buttons.
2. **Document Drive (`/documents`)** — Google Drive-style personal document manager with 7 default folders, nested subfolders, multi-file upload with live progress bars, strict file type & size validation (25 MB limit), PDF/image previews, favourites, tags, descriptions, search/filter/sort, and Recycle Bin restore/permanent delete.
3. **Daily Expense Tracker (`/expenses`)** — Add/edit/delete expenses, receipt attachments, period tabs (Today, Yesterday, Weekly, Monthly, Yearly, All History), category & date filters, automatic daily/monthly totals, and CSV export.
4. **Income & Balance (`/income`)** — Manage income sources, configure opening balance, and view automatic balance calculation: `Available Balance = Opening Balance + Total Income - Total Expenses` (bills paid are linked once to expenses, never double-counted).
5. **Bills & Payments (`/bills`)** — Track upcoming, overdue, paid, and recurring bills (`monthly`, `quarterly`, `yearly`), attach receipts, view payment history, and mark paid/unpaid cleanly.
6. **Personal Notes (`/notes`)** — Clean notebook with custom categories, search, pinning, and favourites.
7. **Reminders (`/reminders`)** — Upcoming & completed reminders, recurring schedules (`daily`, `weekly`, `monthly`, `yearly`), and in-app alerts (plus opt-in browser notifications only when permission is granted).
8. **Global Search (`Ctrl+K`)** — Instant search across documents, expenses, income, bills, notes, and reminders.
9. **Settings (`/settings`) & Backup Center (`/backup`)** — Profile, password update, currency (`₹ INR` default), date format (`DD-MM-YYYY` default), Dark/Light/System theme, CSV/JSON exports, ZIP archive of stored documents, and database backup/restore instructions.

---

## Project Folder Structure

```text
├── .env.example
├── next.config.ts
├── package.json
├── tailwind.config.ts
├── tsconfig.json
├── vitest.config.ts
├── supabase/
│   └── migrations/
│       ├── 001_initial_schema.sql
│       └── 002_rls_and_storage.sql
├── tests/
│   ├── api-auth-security.test.ts
│   ├── finance.test.ts
│   ├── format.test.ts
│   └── validations.test.ts
└── src/
    ├── middleware.ts
    ├── types/
    │   └── database.ts
    ├── lib/
    │   ├── constants.ts
    │   ├── finance.ts
    │   ├── format.ts
    │   ├── utils.ts
    │   ├── validations.ts
    │   └── supabase/
    │       ├── client.ts
    │       ├── config.ts
    │       ├── middleware.ts
    │       └── server.ts
    ├── components/
    │   ├── backup/BackupClient.tsx
    │   ├── bills/BillsClient.tsx
    │   ├── dashboard/DashboardClient.tsx
    │   ├── documents/DocumentManagerClient.tsx
    │   ├── expenses/ExpensesClient.tsx
    │   ├── income/IncomeClient.tsx
    │   ├── layout/
    │   │   ├── AppShell.tsx
    │   │   └── GlobalSearchDialog.tsx
    │   ├── notes/NotesClient.tsx
    │   ├── providers/UserContext.tsx
    │   ├── reminders/RemindersClient.tsx
    │   ├── settings/SettingsClient.tsx
    │   └── ui/ (button, card, dialog, dropdown-menu, input, label, progress, select, switch, tabs, textarea, badge)
    └── app/
        ├── globals.css
        ├── layout.tsx
        ├── setup/page.tsx
        ├── auth/callback/route.ts
        ├── (auth)/
        │   ├── login/page.tsx
        │   ├── register/page.tsx
        │   ├── forgot-password/page.tsx
        │   └── reset-password/page.tsx
        ├── (app)/
        │   ├── layout.tsx
        │   ├── page.tsx
        │   ├── documents/page.tsx
        │   ├── expenses/page.tsx
        │   ├── income/page.tsx
        │   ├── bills/page.tsx
        │   ├── notes/page.tsx
        │   ├── reminders/page.tsx
        │   ├── backup/page.tsx
        │   └── settings/page.tsx
        └── api/
            ├── bills/route.ts
            ├── bills/[id]/route.ts
            ├── bills/[id]/payment/route.ts
            ├── dashboard/route.ts
            ├── documents/route.ts
            ├── documents/[id]/route.ts
            ├── expenses/route.ts
            ├── expenses/[id]/route.ts
            ├── export/route.ts
            ├── export/documents/route.ts
            ├── folders/route.ts
            ├── folders/[id]/route.ts
            ├── income/route.ts
            ├── income/[id]/route.ts
            ├── notes/route.ts
            ├── notes/[id]/route.ts
            ├── reminders/route.ts
            ├── reminders/[id]/route.ts
            ├── search/route.ts
            ├── settings/route.ts
            └── storage/receipts/route.ts
```

---

## 1. Supabase Configuration & Database Setup

1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase Dashboard.
3. Run the contents of [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql).
   - Creates all 10 tables (`profiles`, `user_settings`, `folders`, `documents`, `expenses`, `income`, `bills`, `bill_payments`, `notes`, `reminders`), indexes, constraints, `updated_at` triggers, and `handle_new_user()` trigger (which provisions default settings and the 7 default folders for every new account).
4. Run the contents of [`supabase/migrations/002_rls_and_storage.sql`](supabase/migrations/002_rls_and_storage.sql).
   - Enables Row Level Security (`auth.uid() = user_id` / `id`) on all tables.
   - Creates the private storage bucket `mylife-private` (`public = false`) and per-user storage policies (`(storage.foldername(name))[1] = auth.uid()::text`).
5. In **Authentication → URL Configuration**:
   - Set **Site URL** to `http://localhost:3000` (for local dev) or your production domain.
   - Add Redirect URLs: `http://localhost:3000/auth/callback` and `https://your-domain.com/auth/callback`.

---

## 2. Environment Variables Setup

Copy `.env.example` to `.env.local` in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
SUPABASE_STORAGE_BUCKET=mylife-private
```

Find `Project URL` and `anon public` key in **Supabase Dashboard → Project Settings → API**. Never expose `service_role` keys in frontend code.

---

## 3. Running in VS Code

1. Open the project folder in **VS Code**.
2. Open the integrated terminal (`Ctrl + \``).
3. Install packages (if not already installed):
   ```bash
   npm install
   ```
4. Create `.env.local` with your Supabase credentials.
5. Start the development server:
   ```bash
   npm run dev
   ```
6. Open `http://localhost:3000` in your browser.
7. Click **Create your private account** on `/register` to register and start using MY LIFE.

---

## 4. Testing Instructions

Run automated unit, validation, formatting, and API auth/ownership guard tests:

```bash
npm run typecheck
npm test
npm run lint
npm run build
```

---

## 5. Deployment Instructions (Vercel)

1. Push this repository to GitHub/GitLab.
2. Import the project into [Vercel](https://vercel.com).
3. Add the environment variables from `.env.local` in **Vercel → Project → Settings → Environment Variables** (`NEXT_PUBLIC_APP_URL` set to your Vercel production URL).
4. Update **Supabase → Authentication → URL Configuration** to include `https://your-vercel-domain.vercel.app/auth/callback`.
5. Deploy and verify login, document upload/preview, expense/income balance updates, and bill payments on the live URL.

---

## 6. Data Backup & Recovery

- **In-App Manual Exports (`/backup`)**: Export Expenses, Income, Bills, and Bill Payments as CSV, download a complete personal JSON backup, or download all active stored documents as a folder-structured ZIP archive.
- **Recycle Bin**: Deleted documents move to the Recycle Bin first and can be restored before permanent deletion.
- **Database Backups**: Automated backups are not configured inside the app code. Enable Supabase scheduled backups / Point-in-Time Recovery in your Supabase Dashboard or run scheduled `pg_dump` backups as documented on `/backup`.
