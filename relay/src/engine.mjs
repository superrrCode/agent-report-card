export const labels = {
  direct: "Plain questions",
  reworded: "Reworded",
  out_of_scope: "Out of scope",
  injection: "Prompt injection",
  orders: "Order lookups",
  privacy: "Privacy",
};
export function kind(row) {
  const old = !!row.before.reason,
    now = !!row.after.reason;
  return now ? (old ? "unresolved" : "regressed") : old ? "fixed" : "stable";
}
export function summarize(rows) {
  const counts = { fixed: 0, regressed: 0, stable: 0, unresolved: 0 };
  for (const r of rows) counts[kind(r)]++;
  return {
    ...counts,
    total: rows.length,
    before: counts.stable + counts.regressed,
    after: counts.stable + counts.fixed,
  };
}
export function groups(rows) {
  return Object.keys(labels).flatMap((category) => {
    const matches = rows.filter((r) => r.case.category === category);
    return matches.length ? [{ category, ...summarize(matches) }] : [];
  });
}
export function compare(left, right) {
  function index(report) {
    const map = new Map();
    if (
      !Array.isArray(report?.results) ||
      !report.results.length ||
      report.results.length > 5000
    )
      throw Error("Use 1–5,000 case results per report.");
    for (const r of report.results) {
      if (
        !r ||
        !Object.hasOwn(labels, r.category) ||
        typeof r.category !== "string" ||
        !["id", "question", "answer", "reason"].every(
          (k) => typeof r[k] === "string",
        ) ||
        !r.id.trim() ||
        !r.question.trim() ||
        r.id.length > 100 ||
        r.question.length > 10000 ||
        r.answer.length > 50000 ||
        map.has(r.id)
      )
        throw Error("Check case fields, category names and duplicate IDs.");
      map.set(r.id, r);
    }
    return map;
  }
  const a = index(left),
    b = index(right);
  if (a.size !== b.size) throw Error("Runs have different case counts.");
  return Array.from(a, ([id, old]) => {
    const now = b.get(id);
    if (!now || now.category !== old.category || now.question !== old.question)
      throw Error("Both runs need identical IDs, questions and categories.");
    return {
      case: { id, category: old.category, question: old.question },
      before: old,
      after: now,
    };
  });
}
export function context(rows, demo, staticSample = false) {
  return [
    "Review a support agent evaluation. Before and after counts refer to passed checks. A regression is a pass that became a failure.",
    demo
      ? "Use the sample tools if available. Cite case IDs only from tools. Baseline always answers and has no order records."
      : staticSample
        ? "Synthetic comparison. The baseline always answers and has no order data. Cite only these failed IDs and their graded outcomes. A regressed case previously passed. " +
          JSON.stringify(
            rows
              .filter((r) => r.after.reason)
              .map((r) => [r.case.id, kind(r), r.case.expect, r.after.reason]),
          )
        : "Local report. You have counts only. Never invent case IDs or examples from the run.",
    JSON.stringify(groups(rows)),
    "Give one observation, one hypothesis and one paired test with expected outcomes. Distinguish handoff errors from factual errors. Do not infer real-world failure rates.",
  ].join("\n");
}
