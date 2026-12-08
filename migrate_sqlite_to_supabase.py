"""
One-time migration: local SQLite -> Supabase Postgres + Supabase Storage.

Run from the project root after creating the Supabase tables by starting the API once.
Set DATABASE_URL, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_BUCKET
in your local .env. This replaces target users/products/orders with the local data.
"""
import os, json, sqlite3, uuid, mimetypes
from pathlib import Path
from dotenv import load_dotenv
import psycopg
from supabase import create_client

ROOT = Path(__file__).resolve().parent
load_dotenv(ROOT / ".env")
DB_PATH = Path(os.getenv("SQLITE_PATH", ROOT / "backend" / "aqs_atelier.db"))
DATABASE_URL = os.environ["DATABASE_URL"]
SUPABASE_URL = os.environ["SUPABASE_URL"]
SUPABASE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
BUCKET = os.getenv("SUPABASE_BUCKET", "product-images")
storage = create_client(SUPABASE_URL, SUPABASE_KEY)
uploads = ROOT / "frontend" / "uploads"

def move_image_url(value):
    if not value:
        return ""
    try:
        paths = json.loads(value) if value.startswith("[") else [value]
    except Exception:
        paths = [value]
    urls = []
    for old in paths[:6]:
        if old.startswith("http://") or old.startswith("https://"):
            urls.append(old)
            continue
        filename = Path(old).name
        local = uploads / filename
        if not local.exists():
            print("Image missing locally; skipping:", filename)
            continue
        ext = local.suffix.lower()
        key = f"migrated/{uuid.uuid4().hex}{ext}"
        content_type = mimetypes.guess_type(local.name)[0] or "application/octet-stream"
        storage.storage.from_(BUCKET).upload(
            key, local.read_bytes(), {"content-type": content_type, "upsert": "false"}
        )
        urls.append(storage.storage.from_(BUCKET).get_public_url(key))
    return json.dumps(urls)

src = sqlite3.connect(DB_PATH)
src.row_factory = sqlite3.Row
with psycopg.connect(DATABASE_URL, prepare_threshold=None) as dst:
    # Avoid mixing freshly seeded demo rows with migrated local data.
    dst.execute("TRUNCATE TABLE orders, products, users RESTART IDENTITY CASCADE")
    for r in src.execute("SELECT * FROM users ORDER BY id"):
        dst.execute(
            "INSERT INTO users(id,name,email,phone,password,role,created_at) VALUES(%s,%s,%s,%s,%s,%s,%s)",
            (r["id"],r["name"],r["email"],r["phone"],r["password"],r["role"],r["created_at"])
        )
    for r in src.execute("SELECT * FROM products ORDER BY id"):
        images = move_image_url(r["image"] or "")
        dst.execute(
            """INSERT INTO products(id,name,description,category,price,sale_price,sizes,colors,label,stock,image,active,created_at)
            VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
            (r["id"],r["name"],r["description"],r["category"],r["price"],r["sale_price"],r["sizes"],r["colors"],r["label"],r["stock"],images,r["active"],r["created_at"])
        )
    for r in src.execute("SELECT * FROM orders ORDER BY id"):
        dst.execute(
            """INSERT INTO orders(id,user_id,items,subtotal,shipping,total,payment_method,payment_note,address,city,phone,status,created_at)
            VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
            tuple(r[k] for k in ("id","user_id","items","subtotal","shipping","total","payment_method","payment_note","address","city","phone","status","created_at"))
        )
    for table in ("users","products","orders"):
        dst.execute(
            f"SELECT setval(pg_get_serial_sequence('{table}','id'), COALESCE((SELECT MAX(id) FROM {table}), 1), true)"
        )
print("Migration completed.")
print("Users:", src.execute("SELECT COUNT(*) FROM users").fetchone()[0])
print("Products:", src.execute("SELECT COUNT(*) FROM products").fetchone()[0])
print("Orders:", src.execute("SELECT COUNT(*) FROM orders").fetchone()[0])
