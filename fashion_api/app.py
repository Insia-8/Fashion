import os
import re
import requests
from flask import Flask, request, jsonify
from flask_cors import CORS
from werkzeug.utils import secure_filename
from ultralytics import YOLO

from database import (
    init_database, get_all_wardrobe_items,
    get_outfits_by_occasion, save_outfits_to_db,
    rate_outfit, update_times_worn, DB_PATH
)
from detection import detect_and_store
from outfit import generate_outfits

import sqlite3

# App setup 
app = Flask(__name__)
CORS(app)

UPLOAD_FOLDER      = "uploads"
MODEL_PATH         = "weights/best.pt"
ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "webp"}

app.config["UPLOAD_FOLDER"] = UPLOAD_FOLDER
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

init_database()

model = YOLO(MODEL_PATH)
print("Model loaded successfully.")

# ── API config ────────────────────────────────────────────────────────────────
RAPIDAPI_KEY  = os.environ.get("RAPIDAPI_KEY", "4ebb6c3ee8msh967ff3bc0dd63a5p12375fjsnf44108fa28d9")
RAPIDAPI_HOST = "real-time-web-search.p.rapidapi.com"

# ⚠️  After running your Colab notebook, paste the ngrok URL here:
#     e.g. "https://abc123.ngrok-free.app"
#     Leave as None to return a clear error instead of crashing.
VITON_HD_URL = "https://region-bunch-defile.ngrok-free.dev"

def allowed_file(filename):
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS


def extract_price_from_text(text: str) -> str:
    """Pull the first price-like token from a snippet or title."""
    patterns = [
        r'AED\s?\d{1,6}(?:[.,]\d{1,2})?',
        r'\d{1,6}(?:[.,]\d{1,2})?\s?AED',
        r'[\$£€₹¥₩]\s?\d{1,6}(?:[.,]\d{1,2})?',
        r'\b(?:USD|GBP|EUR|SAR|INR|MYR|SGD|CAD|AUD)\s?\d{1,6}(?:[.,]\d{1,2})?',
        r'\d{1,6}(?:[.,]\d{1,2})?\s?(?:USD|GBP|EUR)',
        r'\b(?:RM|S\$|HK\$|NZ\$)\s?\d{1,6}(?:[.,]\d{1,2})?',
    ]
    for pattern in patterns:
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            return match.group(0).strip()
    return "See site"


# ── Endpoints ─────────────────────────────────────────────────────────────────

@app.route("/detect", methods=["POST"])
def detect():
    if "image" not in request.files:
        return jsonify({"error": "No image provided"}), 400
    file = request.files["image"]
    if not allowed_file(file.filename):
        return jsonify({"error": "Invalid file type. Use jpg, jpeg, png, or webp."}), 400
    filename = secure_filename(file.filename)
    filepath = os.path.join(app.config["UPLOAD_FOLDER"], filename)
    file.save(filepath)
    items = detect_and_store(filepath, model)
    return jsonify({"status": "ok", "items_detected": len(items), "items": items})


@app.route("/wardrobe", methods=["GET"])
def get_wardrobe():
    items = get_all_wardrobe_items()
    return jsonify(items)


@app.route("/wardrobe/<int:item_id>", methods=["DELETE"])
def delete_item(item_id):
    conn = sqlite3.connect(DB_PATH)
    conn.execute("DELETE FROM wardrobe_items WHERE id = ?", (item_id,))
    conn.commit()
    conn.close()
    return jsonify({"status": "deleted", "id": item_id})

@app.route("/wardrobe/<int:item_id>", methods=["PUT"])
def update_item(item_id):
    data = request.get_json()
    conn = sqlite3.connect(DB_PATH)
    conn.execute("""
        UPDATE wardrobe_items
        SET item_label=?, color=?, pattern=?, season=?, occasion=?
        WHERE id=?
    """, (
        data.get("item_label"),
        data.get("category"),
        data.get("color"),
        data.get("pattern"),
        data.get("season"),
        data.get("occasion"),
        item_id
    ))
    conn.commit()
    conn.close()
    return jsonify({"status": "updated", "id": item_id})


@app.route("/wardrobe/<int:item_id>/worn", methods=["POST"])
def mark_worn(item_id):
    update_times_worn(item_id)
    return jsonify({"status": "updated", "id": item_id})


from flask import send_from_directory

@app.route("/crops/<path:filename>")
def serve_crop(filename):
    return send_from_directory("crops", filename)


@app.route("/outfits", methods=["GET"])
def get_outfits():
    occasion = request.args.get("occasion", "smart_casual")
    weather  = request.args.get("weather",  "warm")
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    rows = conn.execute("SELECT * FROM wardrobe_items").fetchall()
    conn.close()
    wardrobe = []
    for r in rows:
        item = dict(r)
        item["occasions"] = item["occasion"].split(",") if item["occasion"] else ["casual"]
        wardrobe.append(item)
    outfits = generate_outfits(wardrobe, target_occasion=occasion, weather=weather, top_n=10)
    return jsonify(outfits)


@app.route("/outfits/saved", methods=["GET"])
def saved_outfits():
    occasion = request.args.get("occasion")
    if occasion:
        outfits = get_outfits_by_occasion(occasion)
    else:
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        rows = conn.execute(
            "SELECT * FROM outfit_combinations ORDER BY compatibility_score DESC"
        ).fetchall()
        conn.close()
        outfits = [dict(r) for r in rows]
    return jsonify(outfits)


@app.route("/outfits/save", methods=["POST"])
def save_outfits():
    data    = request.get_json()
    outfits = data.get("outfits", [])
    if not outfits:
        return jsonify({"error": "No outfits provided"}), 400
    save_outfits_to_db(outfits)
    return jsonify({"status": "saved", "count": len(outfits)})


@app.route("/outfits/<int:outfit_id>/rate", methods=["POST"])
def rate(outfit_id):
    data   = request.get_json()
    rating = data.get("rating")
    if not rating or not (1 <= int(rating) <= 5):
        return jsonify({"error": "Rating must be 1–5"}), 400
    rate_outfit(outfit_id, int(rating))
    return jsonify({"status": "rated", "id": outfit_id, "rating": rating})


@app.route("/shopping", methods=["GET"])
def shopping():
    """Search for clothing items — UAE locale, English language, AED prices."""
    query = request.args.get("q", "").strip()
    if not query:
        return jsonify({"error": "No search query provided"}), 400

    url     = f"https://{RAPIDAPI_HOST}/search"
    headers = {
        "X-RapidAPI-Key":  RAPIDAPI_KEY,
        "X-RapidAPI-Host": RAPIDAPI_HOST,
    }
    params = {
        "q":     f"{query} buy online price UAE",
        "limit": "10",
        "gl":    "ae",   # UAE results
        "hl":    "en",   # English language
    }

    try:
        resp = requests.get(url, headers=headers, params=params, timeout=10)
        resp.raise_for_status()
        data = resp.json()

        results = []
        for item in data.get("data", {}).get("organic_results", [])[:8]:
            title   = item.get("title",   "") or ""
            snippet = item.get("snippet", "") or ""
            source  = item.get("source",  "") or item.get("domain", "")
            link    = item.get("url",     "#") or "#"
            thumb   = item.get("thumbnail", "") or ""

            rich  = item.get("rich_snippet", {})
            price = rich.get("price") or extract_price_from_text(f"{title} {snippet}")

            rating     = rich.get("rating")
            rating_max = rich.get("rating_max")

            results.append({
                "title":      title,
                "price":      price or "See site",
                "source":     source,
                "link":       link,
                "thumbnail":  thumb,
                "snippet":    snippet,
                "rating":     rating,
                "rating_max": rating_max,
            })

        conn = sqlite3.connect(DB_PATH)
        for r in results:
            conn.execute(
                """INSERT INTO shopping_results
                   (query, title, price, source, link, thumbnail)
                   VALUES (?, ?, ?, ?, ?, ?)""",
                (query, r["title"], r["price"], r["source"], r["link"], r["thumbnail"])
            )
        conn.commit()
        conn.close()

        return jsonify({"results": results, "query": query})

    except requests.exceptions.Timeout:
        return jsonify({"error": "Shopping API timed out — try again"}), 504
    except requests.exceptions.HTTPError as e:
        return jsonify({"error": f"API error: {str(e)}"}), resp.status_code
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500


@app.route("/tryon", methods=["POST"])
def tryon():
    """
    Proxy endpoint: receives person + garment images from the React frontend,
    forwards them to the VITON-HD Colab server (via ngrok), and returns the
    base64-encoded result image.

    Set VITON_HD_URL above (or via environment variable) once your Colab is running.
    """
    if not VITON_HD_URL:
        return jsonify({
            "error": (
                "VITON-HD is not configured. "
                "Run the Colab notebook, get your ngrok URL, "
                "then set VITON_HD_URL in app.py."
            )
        }), 503

    if "person" not in request.files or "garment" not in request.files:
        return jsonify({"error": "Both 'person' and 'garment' image files are required"}), 400

    try:
        person_file  = request.files["person"]
        garment_file = request.files["garment"]

        # Forward multipart request to Colab ngrok server
        colab_response = requests.post(
            f"{VITON_HD_URL.rstrip('/')}/tryon",
            files={
                "person":  (person_file.filename,  person_file.read(),  person_file.content_type),
                "garment": (garment_file.filename, garment_file.read(), garment_file.content_type),
            },
            timeout=120,  # VITON-HD inference ~30-60 s on T4
        )

        colab_response.raise_for_status()
        data = colab_response.json()

        if "error" in data:
            return jsonify({"error": data["error"]}), 500

        return jsonify({
            "result_image": data.get("result_image"),
            "mime_type":    data.get("mime_type", "image/jpeg"),
        })

    except requests.exceptions.Timeout:
        return jsonify({"error": "VITON-HD inference timed out — the Colab GPU may be busy. Try again."}), 504
    except requests.exceptions.ConnectionError:
        return jsonify({"error": "Cannot reach VITON-HD server — is your Colab still running?"}), 503
    except requests.exceptions.HTTPError as e:
        return jsonify({"error": f"Colab server error: {str(e)}"}), 502
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500


# ── Run ───────────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    app.run(debug=True, port=5000)