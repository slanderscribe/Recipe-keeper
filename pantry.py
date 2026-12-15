"""Pantry tracker: the groups of things a kitchen usually has, and the recipe matcher.

A recipe scores by the share of its ingredients the pantry already covers. Names are compared
after the same normalisation on both sides (see canon), so "Pecans" in the pantry matches
"1 cup pecans" in a recipe. Staples are assumed to be on hand and do not count either way.
"""
from shopping import parse_ingredient

PANTRY_GROUPS = [
    ("Flour", [
        "All-purpose flour", "Bread flour", "Cake flour", "Pastry flour", "Whole wheat flour",
        "Self-rising flour", "Almond flour", "Rye flour",
    ]),
    ("Dry goods and baking", [
        "Granulated sugar", "Brown sugar",
        "Confectioners sugar", "Baking soda", "Baking powder", "Active dry yeast", "Instant yeast",
        "Cornstarch", "Rolled oats", "Rice", "Spaghetti", "Penne", "Elbow macaroni", "Lasagna noodle",
        "Cocoa powder", "Chocolate chips", "Vanilla extract", "Honey", "Maple syrup", "Peanut butter",
        "Breadcrumbs", "Canned tomato", "Tomato paste", "Chicken broth", "Beef broth",
        "Canned beans", "Black beans", "Chickpeas", "Olive oil", "Vegetable oil", "Vinegar",
        "Soy sauce", "Ketchup", "Mayonnaise", "Mustard", "Salsa", "Raisins", "Dried cranberries",
        "Pecans", "Walnuts", "Almonds", "Graham crackers", "Marshmallows",
    ]),
    ("Spices", [
        "Salt", "Black pepper", "Cinnamon", "Garlic powder", "Paprika", "Cumin", "Oregano",
        "Italian seasoning", "Chili powder", "Nutmeg", "Ground ginger",
    ]),
    ("Cold", [
        "Eggs", "Butter", "Milk", "Heavy cream", "Sour cream", "Cream cheese", "Cheddar cheese",
        "Mozzarella cheese", "Parmesan cheese", "Yogurt", "Orange juice",
    ]),
    ("Veggies and fruit", [
        "Onion", "Garlic", "Carrot", "Celery", "Potato", "Bell pepper", "Tomato", "Lettuce", "Spinach",
        "Broccoli", "Mushroom", "Zucchini", "Cucumber", "Green onion", "Cabbage", "Corn", "Lemon",
        "Lime", "Apple", "Banana", "Avocado",
    ]),
    ("Meats and fish", [
        "Chicken", "Chicken breast", "Ground beef", "Beef", "Pork", "Bacon", "Sausage", "Ham",
        "Salmon", "Shrimp", "Tofu",
    ]),
    ("Frozen", [
        "Frozen peas", "Frozen corn", "Frozen spinach", "Frozen berries", "Frozen broccoli",
        "Ice cream", "Frozen pie crust", "Frozen shrimp", "Frozen mixed vegetables",
    ]),
    ("Bread and wraps", ["Bread", "Tortillas", "Pie crust"]),
]

# Short notes shown under a group heading.
PANTRY_NOTES = {
    "Flour": "Unbleached, plain and AP flour all count as all-purpose flour.",
}

# Meal choices and the recipe categories that count for each (lowercase). None means any recipe.
MEALS = [
    ("Any meal", None),
    ("Breakfast", {"breakfast"}),
    ("Lunch", {"lunch"}),
    ("Dinner", {"dinner"}),
    ("Side dish", {"sides"}),
    ("Dessert", {"dessert", "baking"}),
    ("Snack", {"snacks", "appetizers"}),
    ("Drink", {"drinks"}),
]
MEAL_CATEGORIES = dict(MEALS)


def canon(text):
    """The one form both sides are compared in: the parser's name, lowercase."""
    text = " ".join(str(text or "").split())
    if not text:
        return ""
    return parse_ingredient("1 cup " + text)["name"].lower()


STAPLES = {canon(name) for name in ("Salt", "Black pepper", "Pepper", "Water", "Ice")}
STAPLE_WORDS = {"salt", "pepper", "black", "kosher", "water", "ice", "and", "or"}


def is_staple(key):
    """True for salt, pepper, water and ice, and lines that only name those, like "salt and pepper"."""
    words = key.replace(",", " ").split()
    return bool(words) and all(word in STAPLE_WORDS for word in words)


def _category_set(value):
    return {part.strip().lower() for part in (value or "").split(",") if part.strip()}


def match_recipes(rows, pantry, meal=None, limit=12):
    """Rank recipes by how much of each one the pantry covers.

    rows: dicts with id, title, ingredients (one per line), category (comma separated).
    pantry: names the user has in the kitchen. meal: a key of MEAL_CATEGORIES, or None.
    Returns the best matches first. Recipes that share nothing with the pantry are left out."""
    have = {canon(name) for name in pantry if not is_staple(canon(name))} - {""}
    allowed = MEAL_CATEGORIES.get(meal) if meal else None
    results = []
    for row in rows:
        if allowed is not None and not (_category_set(row["category"]) & allowed):
            continue
        needed = {}  # normalised name -> name to show
        for raw in (row["ingredients"] or "").splitlines():
            if not raw.strip():
                continue
            parsed = parse_ingredient(raw)
            if parsed["part"]:
                continue
            key = canon(parsed["name"])
            if not key or is_staple(key):
                continue
            needed.setdefault(key, parsed["name"])
        if not needed:
            continue
        covered = [name for key, name in needed.items() if key in have]
        if not covered:
            continue
        missing = [name for key, name in needed.items() if key not in have]
        results.append({
            "id": row["id"], "title": row["title"],
            "matched": len(covered), "total": len(needed),
            "percent": round(100 * len(covered) / len(needed)),
            "have": covered, "missing": missing,
        })
    results.sort(key=lambda r: (-r["percent"], -r["matched"], r["title"].lower()))
    return results[:limit]
