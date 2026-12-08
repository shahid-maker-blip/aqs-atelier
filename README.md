# AQS Atelier

A boutique clothing storefront with a responsive HTML/CSS/JavaScript frontend and a FastAPI backend.

## Free-tier deployment architecture

- **Cloudflare Pages:** public storefront.
- **Render Free:** FastAPI backend (may sleep after 15 minutes of inactivity).
- **Supabase Free PostgreSQL:** customer, product and order records.
- **Supabase Storage:** product photographs.

The backend stores no customer or product data on Render's temporary filesystem.

## Local run

1. Install Python 3.11+.
2. Copy `.env.example` to `.env` and fill in the Supabase connection values.
3. Install dependencies:

```powershell
py -m pip install -r backend\requirements.txt
```

4. Start:

```powershell
py -m uvicorn backend.main:app --reload
```

Open `http://127.0.0.1:8000`.

## Deploy steps

### A. Supabase

1. Create a project at https://supabase.com/dashboard.
2. In **Storage**, create a bucket named `product-images` and make it **Public**.
3. In **Project Settings → API**, copy the Project URL and the `service_role` key. The service-role key is secret; only put it in Render's environment variables and your private local `.env`.
4. In **Connect → Connection string**, select the **Transaction pooler** and copy the URI. Replace the password placeholder. Keep `sslmode=require`.

The current Supabase Free plan includes 500 MB database and 1 GB file storage; inactive free projects may pause after a week. Review current limits: https://supabase.com/pricing and https://supabase.com/docs/guides/platform/free-project-pausing.

### B. GitHub

1. Create a private repository named `aqs-atelier`.
2. Upload the project files from this folder.
3. Do not upload `.env`, `*.db`, `.venv`, customer data, or secret keys. `.gitignore` already excludes these.

### C. Render API

1. Sign in at https://render.com.
2. Select **New → Blueprint** and connect the GitHub repository.
3. Render reads `render.yaml` and creates `aqs-atelier-api` on the Free plan.
4. In the service's **Environment** settings, add:
   - `DATABASE_URL`: Supabase Transaction pooler connection string
   - `SUPABASE_URL`: Supabase Project URL
   - `SUPABASE_SERVICE_ROLE_KEY`: Supabase service-role key
   - `ADMIN_EMAIL`: your real admin email
   - `ADMIN_PASSWORD`: a new strong password
   - `CORS_ORIGINS`: temporarily `*`; replace it with your exact Pages URL after the next step
5. Deploy. Test `https://YOUR-API.onrender.com/api/health`. It should return a small JSON status response.

### D. Cloudflare Pages

1. Open https://dash.cloudflare.com/ → **Workers & Pages → Create → Pages → Connect to Git**.
2. Select the `aqs-atelier` repository.
3. Set **Root directory** to `frontend`.
4. Leave **Build command** blank.
5. Set **Build output directory** to `.`.
6. Deploy and copy the `https://YOUR-PROJECT.pages.dev` address.

Official guide: https://developers.cloudflare.com/pages/get-started/git-integration/.

### E. Connect the two deployments

1. Edit `frontend/config.js` and set:

```js
window.AQS_API_BASE = "https://YOUR-API.onrender.com";
```

2. Commit and push the change to GitHub. Cloudflare Pages redeploys automatically.
3. In Render, replace `CORS_ORIGINS=*` with your exact Pages URL, for example `https://aqs-atelier.pages.dev`, then save/redeploy.
4. Test the shop, admin login, product upload (up to six photos), customer signup, checkout and order management.

## Optional: keep data from the local SQLite store

`migrate_sqlite_to_supabase.py` copies local users, products and orders into Supabase and uploads existing local product images to the `product-images` bucket.

1. Keep your original project folder and its `backend/aqs_atelier.db` file.
2. Create a private local `.env` using `.env.example` and fill in `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_BUCKET`.
3. Install requirements locally.
4. Ensure the deployed API has started once so it has created its tables.
5. From the project root run:

```powershell
py migrate_sqlite_to_supabase.py
```

**Warning:** The migration script replaces the target Supabase users, products and orders with the local SQLite data. Run it only once against the new/empty project, and never run it after real customer orders have been placed. Keep a backup first.

If you skip migration, the API creates a new administrator using the `ADMIN_EMAIL` and `ADMIN_PASSWORD` values set in Render, plus three sample products.

## Free-plan limitations and launch checklist

- Render Free sleeps after 15 minutes without traffic; the next request may take about a minute to wake up. Its local files are temporary, so this app uses Supabase for database and images. https://render.com/docs/free
- Supabase Free currently includes 500 MB database and 1 GB file storage and may pause projects after a week of low activity. Export backups regularly.
- This is a small-store starter deployment, not a high-availability commerce platform.
- Cash on Delivery, bank transfer and JazzCash/Easypaisa are manual methods, not integrated online card processing. Never collect card numbers or CVVs in this site. Verify transfers manually before confirming orders.
- Before substantial commercial use, add payment gateway integration, email verification/password recovery, rate limiting, privacy/returns policies and reliable backups.
