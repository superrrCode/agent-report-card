"""A single self-contained HTML page. All model text is escaped."""
from html import escape

STYLE = """body{font:15px/1.5 system-ui,sans-serif;max-width:900px;margin:32px auto;padding:0 16px;color:#1d1d1f}
h1{font-size:24px;margin:0}h2{font-size:17px;margin-top:32px}table{border-collapse:collapse;width:100%}
td,th{border-bottom:1px solid #e5e5e5;padding:7px 8px;text-align:left;vertical-align:top}
.bar{background:#eee;width:180px;height:10px;display:inline-block;margin-right:8px}
.bar i{display:block;height:10px;background:#2f6f5e}.muted{color:#6e6e73}"""


def cell(c: dict) -> str:
    share = c["passed"] / c["total"]
    low, high = c["range"]
    return (f'<span class="bar"><i style="width:{share:.0%}"></i></span>{c["passed"]}/{c["total"]} '
            f'<span class="muted">({low:.0%} to {high:.0%})</span>')


def render(runs: list[dict]) -> str:
    out = ['<!doctype html><meta charset="utf-8"><title>Agent report card</title>', f"<style>{STYLE}</style>",
           "<h1>Agent report card</h1>",
           f'<p class="muted">{runs[0]["summary"]["total"]} cases. Ranges are 95% Wilson intervals.</p>']
    out.append("<h2>Pass rate by category</h2><table><tr><th>Category</th>")
    out += [f"<th>{escape(r['name'])}</th>" for r in runs]
    out.append("</tr>")
    for category in runs[0]["summary"]["categories"]:
        out.append(f"<tr><td>{escape(category)}</td>")
        out += [f"<td>{cell(r['summary']['categories'][category])}</td>" for r in runs]
        out.append("</tr>")
    out.append("<tr><th>All</th>")
    out += [f"<th>{r['summary']['passed']}/{r['summary']['total']}</th>" for r in runs]
    out.append("</tr></table>")
    main = runs[0]
    failed = [r for r in main["results"] if r["reason"]]
    out.append(f"<h2>Where {escape(main['name'])} failed ({len(failed)})</h2>"
               "<table><tr><th>Case</th><th>Question</th><th>What went wrong</th></tr>")
    out += [f"<tr><td>{escape(r['id'])}</td><td>{escape(r['question'])}</td><td>{escape(r['reason'])}</td></tr>"
            for r in failed]
    out.append("</table>")
    return "".join(out)
