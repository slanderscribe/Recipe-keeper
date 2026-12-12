"""Capture must keep sub-headings apart from ingredients. Run: python3 -m pytest -q tests"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from capture import CLAUDE_PROMPT  # noqa: E402
from shopping import parse_ingredient  # noqa: E402


def test_prompt_asks_for_sub_headings_with_a_colon():
    assert "colon" in CLAUDE_PROMPT
    assert "Cookie Dough:" in CLAUDE_PROMPT


def test_colon_headings_are_parts_not_ingredients():
    assert parse_ingredient("Cookie Dough:")["part"] is True
    assert parse_ingredient("Brown Sugar Filling:")["part"] is True
