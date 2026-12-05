"""Tests for shopping-list naming. Run from the project folder: python3 -m pytest -q tests"""
import os
import sqlite3
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import pytest  # noqa: E402

from shopping import is_known_name, parse_ingredient, resolve_entries  # noqa: E402

# (recipe line, expected item name, expected to be recognised)
NAME_CASES = [
    ("2 cups all purpose flour, spooned and leveled", "All-purpose flour", True),
    ("2 cups all-purpose flour", "All-purpose flour", True),
    ("3 cups bread flour, sifted", "Bread flour", True),
    ("2 cups flour", "All-purpose flour", True),
    ("1 cup unsalted butter, softened to room temperature", "Unsalted butter", True),
    ("1 cup salted butter", "Salted butter", True),
    ("1 pkg (0.25 oz) active dry yeast", "Active dry yeast", True),
    ("2 1/4 tsp instant yeast", "Instant yeast", True),
    ("2 1/4 tsp yeast", "Yeast", False),
    ("1 lb spaghetti", "Spaghetti", True),
    ("1 lb penne, cooked and drained", "Penne", True),
    ("8 oz pasta", "Pasta", False),
    ("1 cup light or dark brown sugar, packed", "Brown sugar", True),
    ("1 cup brown sugar tightly packed", "Brown sugar", True),
    ("2 tbsp confectioners sugar if needed", "Confectioners sugar", True),
    ("1/2 cup confectioners sugar, if desired", "Confectioners sugar", True),
    ("2 eggs lightly beaten", "Eggs", True),
    ("1 egg", "Eggs", True),
    ("2 egg yolks", "Eggs", True),
    ("3 bananas, mashed", "Banana", True),
    ("1 tsp vanilla extract for serving", "Vanilla extract", True),
    ("2 cups flour for dusting", "All-purpose flour", True),
    ("1 cup cream cheese, softened", "Cream cheese", True),
    ("1 onion, finely chopped", "Onion", True),
    ("1 cup dried cranberries", "Dried cranberry", False),
    ("1/2 cup bread crumbs", "Bread crumb", True),
    ("1 tbsp mystery paste", "Mystery paste", False),
]


@pytest.mark.parametrize("line, name, known", NAME_CASES)
def test_item_name_and_known(line, name, known):
    parsed = parse_ingredient(line)
    assert parsed["name"] == name
    assert parsed["known"] is known


_next_id = [0]


def line(text, recipe_id=1, title="Recipe", checked=False):
    """A recipe line as one device's list stores it."""
    _next_id[0] += 1
    return {"id": str(_next_id[0]), "kind": "line", "text": text, "recipe_id": recipe_id,
            "recipe_title": title, "checked": checked}


def manual(name, checked=False):
    _next_id[0] += 1
    return {"id": str(_next_id[0]), "kind": "manual", "name": name, "checked": checked}


def items(entries):
    return sorted((r["name"], r["checked"]) for r in resolve_entries(entries))


def test_name_comes_from_the_recipe_text_not_a_saved_name():
    assert items([line("2 tbsp confectioners sugar if needed")]) == [("Confectioners sugar", False)]


def test_same_ingredient_from_two_recipes_merges_and_lists_both():
    rows = resolve_entries([line("2 cups all purpose flour, spooned and leveled", recipe_id=1, title="A"),
                            line("1 cup flour for dusting", recipe_id=2, title="B")])
    assert [r["name"] for r in rows] == ["All-purpose flour"]
    assert rows[0]["sources"] == [(1, "A"), (2, "B")]


def test_different_flour_types_stay_separate():
    assert sorted(items([line("2 cups all purpose flour"), line("3 cups bread flour")])) == [
        ("All-purpose flour", False), ("Bread flour", False)]


def test_eggs_from_recipe_and_yolk_roll_up():
    assert items([line("2 eggs"), line("2 egg yolks")]) == [("Eggs", False)]


def test_ticked_and_unticked_stay_separate():
    assert sorted(items([line("1 cup flour"), line("1 cup flour", checked=True)])) == [
        ("All-purpose flour", False), ("All-purpose flour", True)]


def test_typed_unknown_item_is_sent_to_check_and_keeps_its_text():
    rows = resolve_entries([manual("Birthday candles")])
    assert [(r["name"], r["check"]) for r in rows] == [("Birthday candles", True)]


def test_typed_known_item_is_recognised():
    rows = resolve_entries([manual("eggs")])
    assert [(r["name"], r["check"]) for r in rows] == [("Eggs", False)]


@pytest.mark.parametrize("text", [
    "Crust for 1 large pie:",
    "Filling for 1 large pie:",
    "For the crust",
    "Filling",
    "Crust",
])
def test_sub_headings_and_outcomes_are_parts(text):
    assert parse_ingredient(text)["part"] is True


@pytest.mark.parametrize("text", ["1 cup flour", "2 eggs", "1/4 tsp cloves", "1 onion, finely chopped"])
def test_real_ingredients_are_not_parts(text):
    assert parse_ingredient(text)["part"] is False


def test_ground_cloves_keep_their_name():
    parsed = parse_ingredient("\u00bc t. cloves")
    assert parsed["name"] == "Ground cloves"
    assert parsed["known"] is True


def test_part_lines_are_dropped():
    assert items([line("Crust for 1 large pie:"), line("2 cups flour")]) == [("All-purpose flour", False)]


@pytest.mark.parametrize("text, name", [
    ("1 can (12 oz.) evap. milk", "Evaporated milk"),
    ("1 can (12 oz.) evaporated milk", "Evaporated milk"),
    ("1 can (14 oz.) sweetened condensed milk", "Sweetened condensed milk"),
])
def test_canned_goods_are_known(text, name):
    parsed = parse_ingredient(text)
    assert parsed["name"] == name
    assert parsed["known"] is True


def test_two_can_lines_buy_two_cans():
    rows = resolve_entries([line("1 can (12 oz.) evap. milk"), line("1 can (12 oz.) evaporated milk")])
    assert rows[0]["detail"] == "2 \u00d7 12 oz can"


def test_share_text_leaves_out_ticked_and_unrecognised_items():
    from app import shopping_share_text
    rows = resolve_entries([line("2 eggs"), line("1 cup flour", checked=True), manual("Birthday candles")])
    assert shopping_share_text(rows) == "Eggs, dozen\n"


def test_known_name_lookup():
    assert is_known_name("Eggs")
    assert is_known_name("Confectioners sugar")
    assert not is_known_name("Confectioner sugar if")
