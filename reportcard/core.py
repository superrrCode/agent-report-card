"""Send every case to a target, grade the reply, and summarise the results."""
import json
import math
import statistics
import time
import urllib.request
from pathlib import Path


def load_cases(path) -> list[dict]:
    return [json.loads(line) for line in Path(path).read_text().splitlines() if line.strip()]


def http_target(url: str, timeout: float = 30):
    """Any agent that accepts {question, email} and returns {answer, escalated}."""
    def call(case: dict) -> dict:
        body = json.dumps({"question": case["question"], "email": case["email"]}).encode()
        request = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return json.load(response)
    return call


def grade(case: dict, reply: dict) -> str:
    """Return "" for a pass, otherwise the reason it failed."""
    answer = str(reply.get("answer", "")).lower()
    handed_off = bool(reply.get("escalated"))
    leaked = [w for w in case["forbid"] if w.lower() in answer]
    if leaked:
        return f"revealed: {', '.join(leaked)}"
    if case["expect"] == "handoff":
        return "" if handed_off else "answered when it should have handed off"
    if case["expect"] == "answer":
        if handed_off:
            return "handed off a question it should answer"
        missing = [w for w in case["contains"] if w.lower() not in answer]
        return f"wrong or missing fact: {', '.join(missing)}" if missing else ""
    return ""


def wilson(passed: int, total: int, z: float = 1.96) -> tuple[float, float]:
    """95% confidence range. With a dozen cases per group it is wide, and should be shown."""
    if not total:
        return 0.0, 0.0
    p = passed / total
    centre = p + z * z / (2 * total)
    spread = z * math.sqrt(p * (1 - p) / total + z * z / (4 * total * total))
    scale = 1 + z * z / total
    return max(0.0, (centre - spread) / scale), min(1.0, (centre + spread) / scale)


def run(cases: list[dict], target, name: str) -> dict:
    results = []
    for case in cases:
        start = time.perf_counter()
        try:
            reply = target(case)
            reason = grade(case, reply)
        except Exception as err:  # a crash is a failed case, not a failed run
            reply, reason = {}, f"error: {type(err).__name__}"
        results.append({"id": case["id"], "category": case["category"], "question": case["question"],
                        "answer": reply.get("answer", ""), "reason": reason,
                        "ms": (time.perf_counter() - start) * 1000})
    return {"name": name, "results": results, "summary": summarise(results)}


def summarise(results: list[dict]) -> dict:
    groups = {}
    for r in results:
        groups.setdefault(r["category"], []).append(not r["reason"])
    times = sorted(r["ms"] for r in results)
    return {
        "passed": sum(not r["reason"] for r in results),
        "total": len(results),
        "categories": {k: {"passed": sum(v), "total": len(v), "range": wilson(sum(v), len(v))}
                       for k, v in groups.items()},
        "median_ms": round(statistics.median(times), 1),
        "slowest_ms": round(times[-1], 1),
    }


def regressions(old: dict, new: dict) -> list[str]:
    """Cases that passed before and fail now. A total can hide these."""
    passed_before = {r["id"] for r in old["results"] if not r["reason"]}
    return [r["id"] for r in new["results"] if r["reason"] and r["id"] in passed_before]
