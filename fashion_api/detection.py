import cv2
import numpy as np
import sqlite3
from datetime import datetime

from database import DB_PATH
import os

CROPS_DIR = "crops"
os.makedirs(CROPS_DIR, exist_ok=True)

# ── Color detection ───────────────────────────────────────────────────────────
from math import sqrt

# Reference palette — one ideal RGB per color name
COLOR_PALETTE = {
    "White":  (240, 240, 240),
    "Black":  (20,  20,  20),
    "Gray":   (128, 128, 128),
    "Red":    (200, 30,  30),
    "Pink":   (230, 130, 160),
    "Orange": (220, 110, 30),
    "Yellow": (230, 210, 50),
    "Green":  (50,  160, 70),
    "Blue":   (50,  90,  200),
    "Navy":   (25,  35,  100),
    "Purple": (130, 50,  180),
    "Brown":  (130, 75,  40),
    "Beige":  (210, 190, 150),
}

def rgb_to_color_name(rgb):
    r, g, b = int(rgb[0]), int(rgb[1]), int(rgb[2])
    closest = min(
        COLOR_PALETTE.items(),
        key=lambda item: sqrt(
            (r - item[1][0])**2 +
            (g - item[1][1])**2 +
            (b - item[1][2])**2
        )
    )
    return closest[0]


# ── Pattern detection ─────────────────────────────────────────────────────────
def detect_pattern(crop_img):
    gray = cv2.cvtColor(crop_img, cv2.COLOR_RGB2GRAY)
    edges = cv2.Canny(gray, 50, 150)
    edge_density = np.sum(edges > 0) / edges.size
    color_std = np.std(crop_img.reshape(-1, 3), axis=0).mean()
    if edge_density > 0.15:
        return "Striped/Checked"
    elif color_std > 40:
        return "Patterned"
    return "Solid"


# ── Lookup tables ─────────────────────────────────────────────────────────────
SEASON_MAP = {
    "coat": "Winter",    "jacket": "Winter",   "sweater": "Winter",  "hoodie": "Winter",
    "shirt": "All Season","tshirt": "Summer",   "top": "All Season",
    "pants": "All Season","jeans": "All Season",
    "dress": "Summer",   "shorts": "Summer",   "skirt": "Summer",
    "sunglass": "Summer","hat": "Summer",       "bag": "All Season",
    "shoe": "All Season","sneaker": "All Season","boot": "Winter",    "sandal": "Summer",
}

CATEGORY_MAP = {
    "shirt": "top",    "tshirt": "top",    "jacket": "top",
    "coat": "top",     "sweater": "top",   "hoodie": "top",
    "top": "top",      "blouse": "top",
    "pants": "bottom", "jeans": "bottom",  "shorts": "bottom",  "skirt": "bottom",
    "dress": "full_outfit",
    "shoe": "footwear","sneaker": "footwear","boot": "footwear", "sandal": "footwear",
    "bag": "accessory","hat": "accessory", "sunglass": "accessory",
}

CATEGORY_PRIORITY = {
    "top": 1, "bottom": 1, "footwear": 1, "accessory": 1,
    "full_outfit": 2,
}


def infer_occasion(label, color, pattern):
    formal_items  = {"coat", "jacket", "blouse"}
    casual_items  = {"tshirt", "shorts", "hoodie", "sneaker", "sandal"}
    sport_items   = {"sneaker", "shorts"}
    beach_items   = {"sandal", "shorts", "sunglass"}
    formal_colors = {"Black", "Navy", "Gray", "White"}
    occasions = []
    if label in formal_items or color in formal_colors:
        occasions += ["formal", "smart_casual"]
    if label in casual_items:
        occasions.append("casual")
    if label in sport_items:
        occasions.append("sport")
    if label in beach_items:
        occasions.append("beach")
    if not occasions:
        occasions = ["casual", "smart_casual"]
    return list(set(occasions))


# ── NMS ───────────────────────────────────────────────────────────────────────
def compute_iou(box1, box2):
    x1 = max(box1[0], box2[0]); y1 = max(box1[1], box2[1])
    x2 = min(box1[2], box2[2]); y2 = min(box1[3], box2[3])
    inter = max(0, x2-x1) * max(0, y2-y1)
    if inter == 0:
        return 0.0
    area1 = (box1[2]-box1[0]) * (box1[3]-box1[1])
    area2 = (box2[2]-box2[0]) * (box2[3]-box2[1])
    return inter / (area1 + area2 - inter)


def deduplicate_detections(boxes, class_ids, confidences, model_names, iou_threshold=0.5):
    n = len(confidences)
    if n == 0:
        return []

    def sort_key(i):
        label = model_names[int(class_ids[i])]
        cat   = CATEGORY_MAP.get(label, "other")
        pri   = CATEGORY_PRIORITY.get(cat, 1)
        return (pri, -confidences[i])

    order      = sorted(range(n), key=sort_key)
    keep       = []
    suppressed = set()

    for i in order:
        if i in suppressed:
            continue
        keep.append(i)
        for j in order:
            if j == i or j in suppressed:
                continue
            if compute_iou(boxes[i], boxes[j]) > iou_threshold:
                suppressed.add(j)
    return keep


# ── Main detection + DB storage ───────────────────────────────────────────────
CONFIDENCE_THRESHOLD = 0.5


def detect_and_store(image_path, model):
    """
    Run YOLOv8 on image_path, apply confidence filter + NMS,
    extract attributes, save to SQLite. Returns list of item dicts.
    """
    results = model(image_path)
    img     = cv2.imread(image_path)
    img_rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)

    items_detected = []
    conn   = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    for result in results:
        boxes       = result.boxes.xyxy.cpu().numpy()
        class_ids   = result.boxes.cls.cpu().numpy()
        confidences = result.boxes.conf.cpu().numpy()
        
        # ADD THIS DEBUG LINE
        for idx in range(len(boxes)):
            print(f"  Raw detection: {model.names[int(class_ids[idx])]} — {confidences[idx]:.2f}")

        if len(boxes) == 0:
            print("  No items detected.")
            continue

        high_conf = [i for i in range(len(boxes)) if confidences[i] >= CONFIDENCE_THRESHOLD]
        if not high_conf:
            print(f"  All detections below {CONFIDENCE_THRESHOLD:.0%} confidence — skipping.")
            continue

        boxes_f       = boxes[high_conf]
        class_ids_f   = class_ids[high_conf]
        confidences_f = confidences[high_conf]

        keep_indices = deduplicate_detections(
            boxes_f, class_ids_f, confidences_f, model.names, iou_threshold=0.5
        )
        print(f"  Raw: {len(boxes)} → conf filter: {len(high_conf)} → NMS: {len(keep_indices)}")

        for i in keep_indices:
            label      = model.names[int(class_ids_f[i])]
            confidence = float(confidences_f[i])

            if label == "sunglass":
                print("  Skipping sunglass (excluded class)")
                continue

            x1, y1, x2, y2 = map(int, boxes_f[i])
            h_img, w_img = img_rgb.shape[:2]
            box_w = x2 - x1
            box_h = y2 - y1
            pad_x = max(20, int(box_w * 0.15))
            pad_y = max(20, int(box_h * 0.15))
            x1p = max(0, x1 - pad_x)
            y1p = max(0, y1 - pad_y)
            x2p = min(w_img, x2 + pad_x)
            y2p = min(h_img, y2 + pad_y)
            crop = img_rgb[y1p:y2p, x1p:x2p]
            if crop.size == 0 or crop.shape[0] < 60 or crop.shape[1] < 60:
                print(f"  Crop too small {crop.shape}, using full image as fallback")
                crop = img_rgb

            avg_color    = np.mean(crop.reshape(-1, 3), axis=0).astype(int)
            color_name   = rgb_to_color_name(avg_color)
            pattern      = detect_pattern(crop)
            season       = SEASON_MAP.get(label, "All Season")
            category     = CATEGORY_MAP.get(label, "other")
            occasions    = infer_occasion(label, color_name, pattern)
            occasion_str = ",".join(occasions)

            cursor.execute("""
                INSERT INTO wardrobe_items
                    (image_path, item_label, confidence, color, season,
                     category, occasion, pattern, date_added)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                image_path, label, confidence, color_name, season,
                category, occasion_str, pattern,
                datetime.now().isoformat()
            ))
            item_id = cursor.lastrowid

            # Save cropped image
            crop_filename = f"item_{item_id}.jpg"
            crop_path = os.path.join(CROPS_DIR, crop_filename)
            cv2.imwrite(crop_path, cv2.cvtColor(crop, cv2.COLOR_RGB2BGR))

            # Update DB with crop_path
            conn.execute(
            "UPDATE wardrobe_items SET crop_path = ? WHERE id = ?",
            (crop_path, item_id)
            )

            item = {
                "id":         item_id,
                "image":      image_path,
                "item":       label,
                "confidence": confidence,
                "color":      color_name,
                "pattern":    pattern,
                "season":     season,
                "category":   category,
                "occasions":  occasions,
                "crop_path":  crop_path,   
            }
            items_detected.append(item)

            print(f"\n  [Item #{item_id}] {label}")
            print(f"    Confidence : {confidence:.2f}")
            print(f"    Color      : {color_name}  |  Pattern: {pattern}")
            print(f"    Season     : {season}")
            print(f"    Category   : {category}")
            print(f"    Occasions  : {', '.join(occasions)}")

    conn.commit()
    conn.close()
    return items_detected