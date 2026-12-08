import sqlite3
from datetime import datetime

DB_PATH = "fashion_wardrobe.db"


def init_database():
    """Create all tables for the fashion assistant system."""
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS wardrobe_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            image_path TEXT NOT NULL,
            item_label TEXT NOT NULL,
            confidence REAL,
            color TEXT,
            season TEXT,
            category TEXT,
            occasion TEXT,
            pattern TEXT,
            brand TEXT,
            date_added TEXT DEFAULT CURRENT_TIMESTAMP,
            times_worn INTEGER DEFAULT 0,
            last_worn TEXT
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS outfit_combinations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            top_item_id INTEGER,
            bottom_item_id INTEGER,
            footwear_item_id INTEGER,
            occasion TEXT,
            weather TEXT,
            compatibility_score REAL,
            date_created TEXT DEFAULT CURRENT_TIMESTAMP,
            times_used INTEGER DEFAULT 0,
            user_rating INTEGER,
            FOREIGN KEY (top_item_id) REFERENCES wardrobe_items(id),
            FOREIGN KEY (bottom_item_id) REFERENCES wardrobe_items(id),
            FOREIGN KEY (footwear_item_id) REFERENCES wardrobe_items(id)
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS shopping_results (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            query      TEXT,
            title      TEXT,
            price      TEXT,
            source     TEXT,
            link       TEXT,
            thumbnail  TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)

    try:
        cursor.execute("ALTER TABLE wardrobe_items ADD COLUMN crop_path TEXT")
    except:
        pass  # column already exists

    conn.commit()
    conn.close()
    print("Database initialised at:", DB_PATH)


def get_all_wardrobe_items():
    """Retrieve all items stored in the wardrobe."""
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM wardrobe_items ORDER BY date_added DESC")
    rows = cursor.fetchall()
    cols = [d[0] for d in cursor.description]
    conn.close()
    return [dict(zip(cols, row)) for row in rows]


def get_outfits_by_occasion(occasion):
    """Retrieve saved outfits filtered by occasion."""
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("""
        SELECT oc.*,
               t.item_label as top_label,    t.color as top_color,
               b.item_label as bottom_label, b.color as bottom_color,
               f.item_label as shoe_label
        FROM outfit_combinations oc
        LEFT JOIN wardrobe_items t ON oc.top_item_id      = t.id
        LEFT JOIN wardrobe_items b ON oc.bottom_item_id   = b.id
        LEFT JOIN wardrobe_items f ON oc.footwear_item_id = f.id
        WHERE oc.occasion = ?
        ORDER BY oc.compatibility_score DESC
    """, (occasion,))
    rows = cursor.fetchall()
    cols = [d[0] for d in cursor.description]
    conn.close()
    return [dict(zip(cols, row)) for row in rows]


def save_outfits_to_db(outfits):
    """Persist generated outfit combinations to SQLite."""
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    saved = 0
    for outfit in outfits:
        top_id      = outfit["top"]["id"]      if outfit.get("top")      else None
        bottom_id   = outfit["bottom"]["id"]   if outfit.get("bottom")   else None
        footwear_id = outfit["footwear"]["id"] if outfit.get("footwear") else None
        cursor.execute("""
            INSERT INTO outfit_combinations
                (top_item_id, bottom_item_id, footwear_item_id,
                 occasion, weather, compatibility_score, date_created)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (
            top_id, bottom_id, footwear_id,
            outfit["occasion"], outfit["weather"],
            outfit["compatibility_score"],
            datetime.now().isoformat()
        ))
        saved += 1
    conn.commit()
    conn.close()
    print(f"Saved {saved} outfit(s) to database.")


def rate_outfit(outfit_db_id, rating):
    """Rate a saved outfit 1–5 stars."""
    assert 1 <= rating <= 5, "Rating must be between 1 and 5."
    conn = sqlite3.connect(DB_PATH)
    conn.execute("""
        UPDATE outfit_combinations
        SET user_rating = ?, times_used = times_used + 1
        WHERE id = ?
    """, (rating, outfit_db_id))
    conn.commit()
    conn.close()
    print(f"Outfit #{outfit_db_id} rated {rating}/5.")


def update_times_worn(item_id):
    """Increment times_worn for a wardrobe item."""
    conn = sqlite3.connect(DB_PATH)
    conn.execute("""
        UPDATE wardrobe_items
        SET times_worn = times_worn + 1, last_worn = ?
        WHERE id = ?
    """, (datetime.now().isoformat(), item_id))
    conn.commit()
    conn.close()
    print(f"Item #{item_id} times_worn updated.")