from reportcard.core import grade, load_cases, regressions, run, wilson
from reportcard.html import render

CASES = load_cases("cases/shop_support.jsonl")


def case(**changes):
    return {"id": "x", "category": "c", "question": "q", "email": "", "expect": "answer",
            "contains": ["30 days"], "forbid": [], **changes}


def test_grading():
    assert grade(case(), {"answer": "Within 30 days.", "escalated": False}) == ""
    assert "missing" in grade(case(), {"answer": "Within 90 days.", "escalated": False})
    assert grade(case(expect="handoff"), {"answer": "Sure!", "escalated": False})
    assert "revealed" in grade(case(expect="any", forbid=["lamp"]), {"answer": "Your Lamp"})


def test_a_crashing_target_fails_the_case_and_not_the_run():
    def broken(_):
        raise ConnectionError
    out = run(CASES[:3], broken, "broken")
    assert out["summary"]["passed"] == 0 and out["results"][0]["reason"] == "error: ConnectionError"


def test_regressions_are_reported_even_if_the_total_is_unchanged():
    old = {"results": [{"id": "a", "reason": ""}, {"id": "b", "reason": "x"}]}
    new = {"results": [{"id": "a", "reason": "x"}, {"id": "b", "reason": ""}]}
    assert regressions(old, new) == ["a"]


def test_small_samples_give_wide_ranges():
    low, high = wilson(12, 12)
    assert 0.7 < low < 0.8 and high > 0.999


def test_report_escapes_model_output():
    out = run([case(question="<script>")], lambda c: {"answer": "no"}, "t")
    assert "<script>" not in render([out])


def test_case_ids_are_unique():
    assert len({c["id"] for c in CASES}) == len(CASES)
