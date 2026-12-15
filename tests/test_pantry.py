"""Pantry matching. Run from the project folder: python3 -m pytest -q tests"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from pantry import MEAL_CATEGORIES, PANTRY_GROUPS, canon, match_recipes  # noqa: E402

RECIPES = [
    {"id": 1, "title": "Cookies", "category": "Dessert,Baking",
     "ingredients": "Cookie Dough:\n1 cup unsalted butter\n2 eggs\n2 1/4 cups all-purpose flour\n1 tsp salt"},
    {"id": 2, "title": "Scrambled Eggs", "category": "Breakfast",
     "ingredients": "3 eggs\n2 tbsp milk\n1 tbsp butter\nsalt and pepper"},
    {"id": 3, "title": "Garlic Chicken", "category": "Dinner",
     "ingredients": "2 chicken breasts\n3 cloves garlic\n2 tbsp olive oil\n1 onion\nsalt"},
    {"id": 4, "title": "Plain Salad", "category": "Sides",
     "ingredients": "1 head lettuce\n1 cucumber"},
]


def test_pantry_names_are_normalised_the_same_way_as_recipes():
    assert canon("Pecans") == canon("1 cup pecans".split(" ", 2)[2]) == "pecan"
    assert canon("Granulated sugar") == "sugar"


def test_recipe_ranks_by_share_of_ingredients_on_hand():
    results = match_recipes(RECIPES, ["Eggs", "Butter", "Milk"])
    assert [r["title"] for r in results] == ["Scrambled Eggs", "Cookies"]
    assert results[0]["percent"] == 100 and results[0]["missing"] == []


def test_staples_do_not_count_either_way():
    # Salt and pepper are assumed on hand, so Scrambled Eggs is complete with just eggs and milk.
    results = match_recipes(RECIPES, ["Eggs", "Milk", "Butter"], meal="Breakfast")
    assert results[0]["title"] == "Scrambled Eggs" and results[0]["percent"] == 100


def test_recipes_without_any_pantry_item_are_left_out():
    assert {r["title"] for r in match_recipes(RECIPES, ["Eggs"])} == {"Scrambled Eggs", "Cookies"}
    assert match_recipes(RECIPES, ["Banana"]) == []


def test_meal_filter_limits_to_that_kind_of_recipe():
    assert [r["title"] for r in match_recipes(RECIPES, ["Eggs", "Garlic"], meal="Dinner")] == ["Garlic Chicken"]
    assert [r["title"] for r in match_recipes(RECIPES, ["Eggs", "Garlic"], meal="Breakfast")] == ["Scrambled Eggs"]
    assert [r["title"] for r in match_recipes(RECIPES, ["Eggs"], meal="Dessert")] == ["Cookies"]
    assert {r["title"] for r in match_recipes(RECIPES, ["Eggs"], meal=None)} == {"Scrambled Eggs", "Cookies"}


def test_sub_headings_are_not_counted_as_ingredients():
    cookies = match_recipes(RECIPES, ["Eggs"], meal="Dessert")[0]
    assert "Cookie Dough" not in cookies["missing"] and "Cookie Dough" not in cookies["have"]
    assert cookies["total"] == 3


def test_meal_choices_all_have_a_matching_rule():
    assert "Any meal" in MEAL_CATEGORIES and MEAL_CATEGORIES["Any meal"] is None
    assert MEAL_CATEGORIES["Dessert"] == {"dessert", "baking"}


def test_every_group_has_items():
    assert all(items for _, items in PANTRY_GROUPS)
    names = [item for _, items in PANTRY_GROUPS for item in items]
    assert len(names) == len(set(names))


def test_unbleached_flour_counts_as_all_purpose():
    recipe = [{"id": 9, "title": "Cake", "category": "Dessert",
               "ingredients": "2 cups unbleached flour\n1 cup sugar"}]
    result = match_recipes(recipe, ["All-purpose flour"], meal="Dessert")[0]
    assert result["have"] == ["All-purpose flour"]
    assert result["missing"] == ["Sugar"]


def test_flour_types_stay_separate_in_the_pantry():
    flour = dict(PANTRY_GROUPS)["Flour"]
    assert "All-purpose flour" in flour and "Bread flour" in flour and "Pastry flour" in flour
    assert match_recipes(
        [{"id": 1, "title": "Bread", "category": "Breakfast", "ingredients": "3 cups bread flour"}],
        ["All-purpose flour"]) == []
