# CertVault

A comic-book-inspired public certificate gallery with a private Supabase-powered admin studio.

## Stack

- React + TypeScript + Vite
- Supabase Auth, Postgres and Storage
- PDF.js canvas renderer (no visible download/print toolbar)
- Vercel hosting

## 1. Create the Supabase backend

1. Open your Supabase project.
2. Go to **SQL Editor**.
3. Open `supabase/schema.sql` from this project, paste it into the SQL Editor and run it.
4. In **Authentication → Providers → Email**, enable email/password sign-in.
5. In **Authentication → Settings**, disable public sign-ups. This is important: the frontend admin route is not a security boundary; Supabase policies protect writes.
6. In **Authentication → Users**, create your own admin user with an email and password. Do not create a public sign-up page.
7. Copy that user's UUID from the Users table, then run this SQL (replace the UUID):

```sql
insert into public.admin_users (user_id)
values ('YOUR-AUTH-USER-UUID-HERE');
```

Only UUIDs in `admin_users` can write to the database or upload/delete files. Merely being signed in is not enough.

The SQL creates five starter categories and the `cert-pdfs` public storage bucket. Certificates are intentionally public, as requested.

## 2. Configure the app locally

1. Install Node.js 20 LTS or newer.
2. Copy `.env.example` to `.env`.
3. In Supabase → Project Settings → API, copy:
   - Project URL → `VITE_SUPABASE_URL`
   - Publishable key (or legacy anon key) → `VITE_SUPABASE_ANON_KEY`
4. Do **not** use the `service_role` or secret key in this frontend project.
5. In a terminal in this folder, run:

```bash
npm install
npm run dev
```

Open the local URL Vite prints (usually `http://localhost:5173`).

## 3. Add certificates

1. Open `/admin`.
2. Sign in with the admin user you created in Supabase.
3. Add a certificate title, category, issuer, issue date and a 10–12-word description.
4. Upload a PDF up to 20 MB.
5. Publish. It appears in the public gallery.

You can edit or delete certificates, create/rename/reorder categories, and delete empty categories. A category containing certificates cannot be deleted until those certificates are moved or deleted.

## 4. Deploy to Vercel

1. Push this project to a GitHub repository.
2. In Vercel, import that repository.
3. Add these environment variables in Vercel project settings:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Deploy. Vercel detects Vite automatically.
5. If you change environment variables, redeploy.

`vercel.json` includes an SPA rewrite so `/admin` works on refresh.

## 5. Security and privacy notes

- The public gallery and certificate PDFs are public by design.
- Supabase publishable/anon keys are designed to be exposed in browser apps. Never expose a service-role/secret key.
- Public sign-ups must remain disabled. Create admin users manually in the Supabase dashboard.
- Database and storage writes require your authenticated user ID to be explicitly allowlisted in `public.admin_users`.
- The app has no public registration flow.
- PDF pages are rendered to canvas and the UI does not show download/print controls. This cannot prevent screenshots, browser inspection, or a determined visitor from retrieving public files. Do not upload certificates containing information you are unwilling to make public.
- Use only certificates you have permission to publish.

## 6. Before calling it finished

Test these flows:
- Public homepage loads on desktop and mobile.
- Each category filters the certificate wall.
- Certificate cards show the PDF preview.
- PDF viewer opens, page navigation and zoom work, Escape closes it.
- Admin login succeeds; wrong password is rejected.
- Admin can add, edit, replace and delete a PDF certificate.
- Admin can add, rename, reorder and delete an empty category.
- A category with certificates cannot be deleted.
- Logged-out visitors cannot write to the database or storage.
- Refreshing `/admin` on Vercel does not produce a 404.

## Notes

The project starts with five categories and zero certificates. Your certificates are added through the admin studio after deployment.
