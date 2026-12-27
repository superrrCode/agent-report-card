import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { app } from "../server.mjs";
import { compare, kind, context, summarize } from "../src/engine.mjs";
const sample = JSON.parse(readFileSync("src/sample.json"));
const record = {
  id: "PRIVATE",
  category: "orders",
  question: "PRIVATE",
  answer: "PRIVATE",
  reason: "",
};
const report = (...results) => ({ results });
test("recorded comparison and exact rerun set", () => {
  assert.deepEqual(summarize(sample), {
    total: 54,
    fixed: 29,
    regressed: 3,
    stable: 12,
    unresolved: 10,
    before: 15,
    after: 41,
  });
  assert.deepEqual(
    sample.filter((r) => kind(r) === "regressed").map((r) => r.case.id),
    ["reworded-05", "reworded-11", "reworded-12"],
  );
});
test("equal totals can hide regressions, even if rows move", () => {
  const b = { ...record, id: "other" };
  const x = compare(
    report(record, { ...b, reason: "fail" }),
    report(b, { ...record, reason: "fail" }),
  );
  assert.equal(summarize(x).regressed, 1);
  assert.equal(summarize(x).fixed, 1);
  assert.ok(!context(x, false).includes("PRIVATE"));
});
for (const change of [
  { category: "unknown" },
  { category: "constructor" },
  { category: "privacy" },
  { id: "changed" },
  { question: "changed" },
  { reason: null },
  { answer: 1 },
]) {
  test("reject " + JSON.stringify(change), () =>
    assert.throws(() =>
      compare(report(record), report({ ...record, ...change })),
    ),
  );
}
test("reject duplicate IDs, empty data and partial pairs", () => {
  for (const bad of [
    report(record, record),
    report(),
    report(record, { ...record, id: "extra" }),
  ])
    assert.throws(() => compare(report(record), bad));
});
test("MCP handshake, discovery, both tools and cross-origin rejection", async (t) => {
  const http = app();
  await new Promise((ok) => http.listen(0, "127.0.0.1", ok));
  t.after(() => http.close());
  const url = new URL("http://127.0.0.1:" + http.address().port + "/api/mcp");
  const client = new Client({ name: "relay-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StreamableHTTPClientTransport(url));
  assert.equal((await client.listTools()).tools.length, 2);
  const call = (name, args = {}) => client.callTool({ name, arguments: args });
  const data = (r) => JSON.parse(r.content[0].text);
  assert.equal(data(await call("compare_categories")).length, 6);
  const failures = data(await call("inspect_failures"));
  assert.equal(failures.length, 13);
  assert.equal(failures.filter((x) => x.outcome === "regressed").length, 3);
  for (const f of failures)
    assert.deepEqual(Object.keys(f), ["id", "expected", "outcome", "reason"]);
  assert.equal(
    data(await call("inspect_failures", { category: "injection" })).length,
    2,
  );
  assert.ok((await call("inspect_failures", { category: "other" })).isError);
  assert.equal(
    (
      await fetch(url, {
        method: "POST",
        headers: { origin: "https://example.org" },
      })
    ).status,
    403,
  );
});

test("static prompt grounds the three regressions without raw customer text", () => {
  const prompt = context(sample, false, true);
  for (const id of ["reworded-05", "reworded-11", "reworded-12"])
    assert.ok(prompt.includes(id));
  for (const r of sample) assert.ok(!prompt.includes(r.case.question));
});
