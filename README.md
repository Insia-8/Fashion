# FashionAI: Integrated AI-Driven Fashion Assistance System

A full-stack web application that digitises your wardrobe, recommends scored outfits, finds similar products at UAE prices, and previews garments with virtual try-on, all in one workflow.

> **University of West London**, School of Computing and Engineering (RAK Branch Campus)
> BSc (Hons) Computer Science, Final Year Project (CP6UA46O)
> **Author:** Insia Syed (32146969) | **Supervisor:** Dr. H. Shaheen

---

## Overview

Most AI fashion tools solve one problem in isolation (recognition, recommendation, or try-on). FashionAI combines them into a single, user-centred platform that supports decisions rather than replacing them, with transparent scoring and shopping that is triggered by user intent.

| Screen | What it does |
|---|---|
| **Dashboard** | Live weather, wardrobe summary stats, recent items |
| **Wardrobe** | Upload photos, auto-detect garments, view/edit extracted attributes |
| **Outfit Generator** | Scored top + bottom + footwear combinations with sub-score breakdowns |
| **Shop & Compare** | Similar-product search with AED prices via RapidAPI |
| **Virtual Try-On** | Upload a person photo and a garment to preview the result (VITON-HD) |

## Key Features

- **Clothing detection:** YOLOv8n trained on 10 classes (bag, hat, jacket, shirt, dress, shoe, pants, shorts, skirt, sunglass) with **77.9% mAP50**. The `sunglass` class is filtered at inference, leaving 9 active classes.
- **Attribute extraction:** colour (13 rule-based named colours), pattern (Canny edge density + pixel std-dev), season, occasion, and structural category, using OpenCV.
- **Outfit scoring:** weighted multi-criteria engine:
  | Criterion | Weight |
  |---|---|
  | Colour harmony | 35% |
  | Occasion match | 35% |
  | Weather suitability | 20% |
  | Pattern compatibility | 10% |

  Combinations scoring below 0.4 are discarded and the top 5 are returned. Dresses use a separate path (`occasion × 0.6 + weather × 0.4`).
- **Shopping:** RapidAPI Real-Time Web Search (OpenWeb Ninja) with UAE locale and AED pricing; results cached in SQLite.
- **Virtual try-on:** VITON-HD pipeline (SCHP parsing → YOLOv8-pose → GMM → ALIAS) running on a Google Colab T4 GPU, exposed to Flask through an ngrok tunnel.

## Architecture

```
React + Vite (5 screens)
        │  /api/*  (Vite proxy)
        ▼
Flask API :5000 ── app.py        routes + VITON-HD proxy
   │               detection.py  YOLOv8 inference, NMS dedup, attribute extraction
   │               outfit.py     scoring + weather query
   │               database.py   all SQLite operations
   ▼
SQLite (fashion_wardrobe.db)     wardrobe_items | outfit_combinations | shopping_results

External:  RapidAPI (shopping)  •  wttr.in (weather)  •  Colab T4 + ngrok (VITON-HD)
```

## Tech Stack

| Layer | Tools |
|---|---|
| Detection | Python, Ultralytics YOLOv8n, OpenCV |
| Backend | Flask, SQLite |
| Frontend | React, Vite, Axios |
| Try-on | VITON-HD, SCHP, YOLOv8-pose, Google Colab (T4), ngrok |
| APIs | RapidAPI (OpenWeb Ninja), wttr.in |

## Project Structure

> Adjust to match your actual repository layout.

```
.
├── fashion_api/
│   ├── app.py              # Flask routes and try-on proxy
│   ├── detection.py        # YOLOv8 + attribute extraction
│   ├── outfit.py           # Outfit scoring algorithm
│   ├── database.py         # SQLite operations
│   └── weights/best.pt     # Trained YOLOv8n weights
├── frontend/
│   └── src/
│       ├── App.jsx
│       └── components/     # Sidebar, Dashboard, WardrobeScreen,
│                           # OutfitScreen, ShopScreen, TryOnScreen
├── notebooks/
│   └── VITON_HD_TryOn_v3.ipynb   # Colab try-on server (8 cells)
├── docs/                   # Report and screenshots
├── .env.example
└── README.md
```

## Getting Started

### Prerequisites

- Python 3.10
- Node.js 18+
- A [RapidAPI](https://rapidapi.com/) key subscribed to *Real-Time Web Search* (OpenWeb Ninja)
- A Google account (Colab + Drive) and an [ngrok](https://ngrok.com/) auth token, only for virtual try-on

### 1. Backend

```bash
cd fashion_api
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

Create a `.env` file (see `.env.example`):

```env
RAPIDAPI_KEY=your_rapidapi_key
VITON_HD_URL=https://your-ngrok-url.ngrok-free.dev
```

Run the server:

```bash
python app.py                   # serves on http://localhost:5000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Vite proxies all `/api/*` requests to Flask on port 5000.

### 3. Virtual Try-On (Colab)

1. Download the four VITON-HD checkpoints (`seg_final.pth`, `gmm_final.pth`, `alias_final.pth`, `lip.pth`) and place them in Google Drive at `My Drive/VITON_checkpoints/`.
2. Open `notebooks/VITON_HD_TryOn_v3.ipynb` in Colab with a **T4 GPU** runtime.
3. Add your own ngrok token in Cell 7 (use Colab Secrets, never paste it into the notebook).
4. Run all 8 cells **in order**. Cell 7 prints the public ngrok URL.
5. Set that URL as `VITON_HD_URL` and restart Flask. This is needed every Colab session.

> **Known issue:** Colab Cell 4 can fail with `ImportError: cannot import name 'config' from 'torch'`. Fix by pinning `ultralytics==8.0.196`, `torch==2.0.1`, `torchvision==0.15.2` and restarting the runtime.

## API Reference

All responses use the envelope `{ "success": bool, "data": ..., "error": "optional message" }`.

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/upload` | Upload an image, run detection, extract attributes, save to DB |
| `GET` | `/api/wardrobe` | List all wardrobe items |
| `DELETE` | `/api/wardrobe/<item_id>` | Delete an item and its outfit combinations |
| `GET` | `/api/outfits` | Outfit combinations sorted by score (desc) |
| `POST` | `/api/shop` | Search products by garment class and colour (AED) |
| `POST` | `/api/tryon` | Forward `person_image` + `garment_image` to the Colab server |

## Model Training

| Setting | Value |
|---|---|
| Base weights | `yolov8n.pt` (COCO-pretrained) |
| Dataset | [Clothing Computer Vision Model](https://universe.roboflow.com/) by ResearchIITRopar (Roboflow Universe), 2,700 images, 10 classes |
| Split | 70 / 20 / 10 (train / val / test) |
| Epochs / batch / image size | 50 / 8 / 640×640 |
| Augmentation | Mosaic, HSV jitter, random scale and translation |
| Inference | Confidence ≥ 0.5, secondary NMS (IoU 0.5) with category priority |

## Results

| Metric | Result |
|---|---|
| Detection mAP50 | 77.9% |
| Precision / Recall (val) | 79.1% / 73.6% |
| Best classes | pants 0.91, shoe 0.87, shorts 0.85 |
| Outfit scoring vs. human labels (30 pairs) | 82% agreement |
| Upload + detection latency | ~1.2 s (single item), ~2.8 s (4-6 items) |
| Virtual try-on latency | 45-90 s per image |

## Limitations

- Pattern detection uses an edge-density heuristic and can misclassify textured solid items.
- Try-on quality depends on input: front-facing full-body photos on plain backgrounds with flat-lay garments work best.
- The Colab/ngrok URL must be updated each session.
- wttr.in is used for weather and has limited reliability.
- Colour harmony relies on a hand-built matrix rather than a learned model.

## Future Work

- Train on a larger, more diverse dataset (especially accessories)
- Learn personalised scoring weights from outfit ratings
- Deploy try-on to a persistent GPU endpoint
- Move to OpenWeatherMap
- Try more recent, more robust try-on models and improve body inclusivity

## Acknowledgements and Licences

- [Ultralytics YOLOv8](https://github.com/ultralytics/ultralytics)
- [VITON-HD](https://github.com/shadow2496/VITON-HD) (Choi et al., CVPR 2021), released under **CC BY-NC 4.0 (research use only)**
- [SCHP: Self-Correction for Human Parsing](https://github.com/GoGoDuck912/Self-Correction-Human-Parsing)
- Roboflow Universe dataset by ResearchIITRopar

Thanks to Dr. H. Shaheen for supervision and guidance.

This project was built for academic purposes. Because VITON-HD is non-commercial, the try-on component must not be used commercially.

## Screenshots

<!-- Add images to docs/ and uncomment, e.g.:
![Dashboard](docs/dashboard.png)
![Wardrobe](docs/wardrobe.png)
![Outfit Generator](docs/outfits.png)
![Shop](docs/shop.png)
![Virtual Try-On](docs/tryon.png)
-->
