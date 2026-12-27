"""Compare the bundled fixture with an adjacent Agent Report Card checkout."""
import json
from pathlib import Path
import sys

root = Path(sys.argv[1]).resolve()
sys.path.insert(0, str(root))
from reportcard import core, baseline

rows = json.loads((Path(__file__).resolve().parents[1] / 'src/sample.json').read_text())
cases = core.load_cases(root / 'cases/shop_support.jsonl')
results = json.loads((root / 'results/latest.json').read_text())['results']
for row, case, result in zip(rows, cases, results, strict=True):
    assert row['case'] == case
    assert (case['id'], case['question'], case['category']) == (result['id'], result['question'], result['category'])
    reply = baseline.target(case)
    assert row['before'] == dict(answer=reply['answer'], reason=core.grade(case, reply))
    assert row['after'] == dict(answer=result['answer'], reason=result['reason'])
print(f'Checked {len(rows)} case definitions, baseline replies and saved outcomes')
