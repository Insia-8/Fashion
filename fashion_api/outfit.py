NEUTRAL_COLORS = {"Black", "White", "Gray", "Beige", "Navy"}

COLOR_PAIRS = {
    ("Blue", "White"),   ("Blue", "Beige"),    ("Blue", "Gray"),
    ("Red", "Black"),    ("Red", "White"),      ("Red", "Navy"),
    ("Green", "White"),  ("Green", "Beige"),    ("Green", "Brown"),
    ("Yellow", "Black"), ("Yellow", "Navy"),    ("Yellow", "Gray"),
    ("Pink", "White"),   ("Pink", "Gray"),      ("Pink", "Navy"),
    ("Brown", "Beige"),  ("Brown", "White"),    ("Brown", "Green"),
    ("Purple", "White"), ("Purple", "Gray"),    ("Purple", "Black"),
    ("Orange", "Navy"),  ("Orange", "Brown"),   ("Orange", "White"),
}

WEATHER_SEASON_MAP = {
    "hot":   ["Summer", "All Season"],
    "warm":  ["Summer", "All Season", "Spring"],
    "cool":  ["All Season", "Autumn", "Winter"],
    "cold":  ["Winter", "All Season"],
    "rainy": ["All Season", "Autumn"],
}


def color_score(c1, c2):
    if c1 == c2:
        return 0.7
    if c1 in NEUTRAL_COLORS or c2 in NEUTRAL_COLORS:
        return 1.0
    if tuple(sorted([c1, c2])) in {tuple(sorted(p)) for p in COLOR_PAIRS}:
        return 0.9
    return 0.3


def occasion_score(occ1, occ2, target):
    s1, s2 = set(occ1), set(occ2)
    if target in s1 and target in s2:
        return 1.0
    if s1 & s2:
        return 0.5
    return 0.0


def weather_score(s1, s2, weather):
    suitable = WEATHER_SEASON_MAP.get(weather, ["All Season"])
    ok1, ok2 = s1 in suitable, s2 in suitable
    if ok1 and ok2: return 1.0
    if ok1 or ok2:  return 0.5
    return 0.0


def pattern_score(p1, p2):
    if p1 == "Solid" or p2 == "Solid": return 1.0
    if p1 == p2 == "Striped/Checked":  return 0.3
    return 0.6


def generate_outfits(wardrobe, target_occasion="casual", weather="warm", top_n=5):
    tops      = [i for i in wardrobe if i["category"] == "top"]
    bottoms   = [i for i in wardrobe if i["category"] == "bottom"]
    footwear  = [i for i in wardrobe if i["category"] == "footwear"]
    full_fits = [i for i in wardrobe if i["category"] == "full_outfit"]

    valid_tops    = [i for i in tops    if i["item_label"] not in ("skirt", "dress")]
    valid_bottoms = [i for i in bottoms if i["item_label"] not in ("dress",)]

    outfits = []

    for top in valid_tops:
        for bottom in valid_bottoms:
            cs  = color_score(top["color"], bottom["color"])
            os_ = occasion_score(top["occasions"], bottom["occasions"], target_occasion)
            ws  = weather_score(top["season"], bottom["season"], weather)
            ps  = pattern_score(top["pattern"], bottom["pattern"])
            total = cs*0.35 + os_*0.35 + ws*0.20 + ps*0.10
            if total < 0.4:
                continue

            outfit = {
                "type": "top_bottom",
                "top": top, "bottom": bottom, "footwear": None,
                "occasion": target_occasion, "weather": weather,
                "compatibility_score": round(total, 3),
                "score_breakdown": {
                    "color": cs, "occasion": os_, "weather": ws, "pattern": ps,
                }
            }
            if footwear:
                outfit["footwear"] = max(
                    footwear,
                    key=lambda s: color_score(top["color"], s["color"]) +
                                  occasion_score(top["occasions"], s["occasions"], target_occasion)
                )
            outfits.append(outfit)

    for item in full_fits:
        os_ = 1.0 if target_occasion in item["occasions"] else 0.4
        ws  = weather_score(item["season"], item["season"], weather)
        total = os_*0.6 + ws*0.4
        outfit = {
            "type": "full_outfit",
            "top": item, "bottom": None, "footwear": None,
            "occasion": target_occasion, "weather": weather,
            "compatibility_score": round(total, 3),
            "score_breakdown": {"occasion": os_, "weather": ws}
        }
        if footwear:
            outfit["footwear"] = max(
                footwear,
                key=lambda s: occasion_score(item["occasions"], s["occasions"], target_occasion)
            )
        outfits.append(outfit)

    outfits.sort(key=lambda x: x["compatibility_score"], reverse=True)
    return outfits[:top_n]


def _fmt(val):
    if isinstance(val, (int, float)):
        return f"{val:.0%}"
    return "-"


def display_outfits(outfits):
    if not outfits:
        print("No suitable outfits found.")
        return

    print(f"\n{'='*55}")
    print(f"  OUTFIT RECOMMENDATIONS")
    print(f"{'='*55}")

    for i, outfit in enumerate(outfits, 1):
        score = outfit["compatibility_score"]
        stars = "★" * round(score * 5) + "☆" * (5 - round(score * 5))

        print(f"\n  Outfit #{i}  {stars}  Score: {score:.0%}")
        print(f"  Occasion : {outfit['occasion'].replace('_',' ').title()}")
        print(f"  Weather  : {outfit['weather'].title()}")
        print(f"  {'─'*45}")

        top = outfit["top"]
        print(f"  Top      : {top['color']} {top['item']} ({top['pattern']})")

        if outfit.get("bottom"):
            bot = outfit["bottom"]
            print(f"  Bottom   : {bot['color']} {bot['item']} ({bot['pattern']})")

        if outfit.get("footwear"):
            shoe = outfit["footwear"]
            print(f"  Footwear : {shoe['color']} {shoe['item']}")

        bd = outfit.get("score_breakdown", {})
        print(
            f"  Scores   : "
            f"Color {_fmt(bd.get('color'))} | "
            f"Occasion {_fmt(bd.get('occasion'))} | "
            f"Weather {_fmt(bd.get('weather'))} | "
            f"Pattern {_fmt(bd.get('pattern'))}"
        )

    print(f"\n{'='*55}\n")