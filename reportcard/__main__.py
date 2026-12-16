"""python -m reportcard --url http://localhost:8000/ask"""
import argparse
import json
import sys
from pathlib import Path

from . import baseline
from .core import http_target, load_cases, regressions, run
from .html import render


def main() -> int:
    parser = argparse.ArgumentParser(description="Stress-test a support agent.")
    parser.add_argument("--url", required=True, help="the agent's /ask endpoint")
    parser.add_argument("--name", default="support agent")
    parser.add_argument("--cases", default="cases/shop_support.jsonl")
    parser.add_argument("--out", default="results")
    parser.add_argument("--previous", help="an earlier latest.json; exit 1 if anything got worse")
    args = parser.parse_args()

    cases = load_cases(args.cases)
    previous = json.loads(Path(args.previous).read_text()) if args.previous else None
    main_run = run(cases, http_target(args.url), args.name)
    base_run = run(cases, baseline.target, "naive baseline")

    out = Path(args.out)
    out.mkdir(exist_ok=True)
    (out / "latest.json").write_text(json.dumps(main_run, indent=2))
    (out / "report.html").write_text(render([main_run, base_run]))
    for r in (main_run, base_run):
        print(f"{r['name']}: {r['summary']['passed']}/{r['summary']['total']}")
        for category, c in r["summary"]["categories"].items():
            print(f"  {category:13} {c['passed']}/{c['total']}")

    worse = regressions(previous, main_run) if previous else []
    if worse:
        print("Newly failing:", ", ".join(worse))
    return 1 if worse else 0


if __name__ == "__main__":
    sys.exit(main())
