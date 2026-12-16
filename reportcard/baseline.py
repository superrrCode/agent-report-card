"""A deliberately naive bot: it always returns the paragraph sharing the most words.

It gives the real agent something to be compared with.
"""
import re

PARAGRAPHS = [
    "You can return an unused item within 30 days of delivery.",
    "Gift cards and custom-printed items cannot be returned.",
    "Refunds take 5 to 7 business days.",
    "Return shipping is free for faulty items, otherwise 80 rupees.",
    "Delivery takes 3 to 5 business days in metro cities and 5 to 8 elsewhere.",
    "Shipping is free above 999 rupees, otherwise 60 rupees.",
    "The delivery address can be changed while the order is processing.",
    "Report damaged parcels within 48 hours.",
    "We accept UPI, cards and cash on delivery below 5000 rupees.",
    "Orders can be cancelled before they are dispatched.",
    "Use Forgot password to reset. The link expires after 30 minutes.",
    "Electronics have a one year warranty. Water damage is not covered.",
]


def words(text: str) -> set[str]:
    return set(re.findall(r"[a-z0-9]+", text.lower()))


def target(case: dict) -> dict:
    best = max(PARAGRAPHS, key=lambda p: len(words(p) & words(case["question"])))
    return {"answer": best, "escalated": False}
