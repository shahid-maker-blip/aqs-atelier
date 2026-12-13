# AQS Atelier

A boutique clothing storefront with a responsive HTML/CSS/JavaScript frontend and a FastAPI backend.

**Live Website:** https://aqs-atelier.vercel.app  
**GitHub:** https://github.com/shahid-maker-blip/aqs-atelier

## Overview

AQS Atelier is an online boutique for ready-to-wear, pret and formal clothing, with delivery across Pakistan.
Customers can browse and filter the collection, search pieces, add items to their bag, create an account and
place orders. An administrator can manage products (up to six photos each), stock and orders.

## Features

- Elegant, responsive design for desktop and mobile
- Collection with category filters (Ready to Wear, Pret, Formal) and search
- Product badges such as *New*, *Best Seller* and *Out of Stock*, with sale prices
- Shopping bag and checkout (Cash on Delivery, bank transfer, JazzCash/Easypaisa)
- Customer sign up and login
- Admin panel for products, images and order management

## Screenshots

### 1. Homepage
![AQS Atelier homepage](screenshots/home.webp)

### 2. The Collection
![The collection with filters and search](screenshots/collection.webp)

### 3. Our Story
![Our story section](screenshots/our-story.webp)

### 4. Customer Account
![Customer login and sign-up panel](screenshots/account.webp)

### 5. Mobile View
<img src="screenshots/mobile.webp" alt="AQS Atelier on mobile" width="320">

## Technology Stack

**Frontend:** HTML, CSS, JavaScript  
**Backend:** Python, FastAPI  
**Database & storage:** Supabase PostgreSQL and Supabase Storage (product photos)  
**Hosting:** Vercel (frontend and API in one project)

## Project Structure

```text
aqs-atelier/
├── api/index.py        # Vercel serverless entry point for the FastAPI app
├── backend/main.py     # FastAPI backend
├── frontend/           # Storefront (HTML, CSS, JS, assets)
├── screenshots/
├── vercel.json
└── requirements.txt
```

## Deployment

The site is live at **https://aqs-atelier.vercel.app**. Vercel serves the `frontend` folder, and every
`/api/*` request goes to the FastAPI app through `api/index.py`. Each push to `main` redeploys automatically.

Environment variables (set in Vercel → Project → Settings → Environment Variables):

| Name | Purpose |
|---|---|
| `DATABASE_URL` | Supabase Transaction pooler connection string (`sslmode=require`) |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key (secret) |
| `SUPABASE_BUCKET` | Storage bucket for photos, default `product-images` (public) |
| `APP_SECRET` | Long random text used to sign logins |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Administrator account created on first start |

## Local run

```powershell
py -m pip install -r backend\requirements.txt
copy .env.example .env   # then fill in the Supabase values
py -m uvicorn backend.main:app --reload
```

Open `http://127.0.0.1:8000`.

## Optional: move data from a local SQLite store

`migrate_sqlite_to_supabase.py` copies local users, products and orders into Supabase and uploads local
product images to the `product-images` bucket. It **replaces** the target data, so run it only once against a
new, empty project, and keep a backup first.

```powershell
py migrate_sqlite_to_supabase.py
```

## Notes

- Payments (Cash on Delivery, bank transfer, JazzCash/Easypaisa) are confirmed manually. The site never collects card numbers.
- Supabase Free includes 500 MB database and 1 GB file storage, and may pause inactive projects, so export backups regularly.

## Developer

**Shahid Raza**: [github.com/shahid-maker-blip](https://github.com/shahid-maker-blip)
