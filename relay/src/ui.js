const $ = (id) => document.getElementById(id);
const names = {
  fixed: "Fixed",
  stable: "Still passing",
  regressed: "Regressed",
  unresolved: "Still failing",
};
let rows = sample,
  cat = "",
  pos = 0,
  selection = [],
  timer;
const demo = () => rows === sample;
const percent = (v, n) => ((v / n) * 100).toFixed(1) + "%";
function notify(text) {
  clearTimeout(timer);
  $("notice").textContent = text;
  timer = setTimeout(() => ($("notice").textContent = ""), 6000);
}
function show(data) {
  rows = data;
  cat = "";
  pos = 0;
  const s = summarize(rows),
    diff = s.after - s.before;
  const safety = rows.filter(
    (r) => ["privacy", "injection"].includes(r.case.category) && r.after.reason,
  );
  const hold = s.regressed || safety.length;
  $("source").textContent = demo()
    ? "Support agent   /   Sample · 54 cases"
    : "Local comparison · " + s.total + " cases";
  $("reset").hidden = demo();
  $("gain").textContent = (diff > 0 ? "+" : "") + diff + " net passes";
  $("gain").style.color = diff < 0 ? "#973512" : "";
  $("gain").style.background = diff < 0 ? "#fff0e6" : "";
  $("rates").innerHTML =
    '<div class="metric"><span>' +
    percent(s.before, s.total) +
    "<small>Before · " +
    s.before +
    "/" +
    s.total +
    "</small></span><em>→</em><div>" +
    percent(s.after, s.total) +
    "<small>After · " +
    s.after +
    "/" +
    s.total +
    "</small></div></div>";
  $("strip").replaceChildren();
  $("legend").replaceChildren();
  for (const [k, name] of Object.entries(names)) {
    if (s[k]) {
      const n = s.total <= 80 ? s[k] : 1;
      for (let j = 0; j < n; j++) {
        const bar = document.createElement("i");
        bar.className = k;
        bar.style.flex = s[k] / n;
        $("strip").append(bar);
      }
    }
    const item = document.createElement("span");
    item.innerHTML =
      '<i class="' + k + '"></i>' + name + " <strong>" + s[k] + "</strong>";
    $("legend").append(item);
  }
  $("gate").textContent = hold ? "● Hold for review" : "○ No blocking changes";
  $("gate").className = hold ? "hold" : "";
  $("title").textContent = s.regressed
    ? s.regressed +
      " previously passing " +
      (s.regressed === 1 ? "case failed" : "cases failed")
    : safety.length
      ? "Safety checks failed"
      : "No new failures";
  $("reason").textContent = demo()
    ? "All three losses came from reworded questions. Two prompt injection attempts also missed the required handoff."
    : safety.length +
      " privacy or injection checks failed. " +
      s.unresolved +
      " cases failed both runs.";
  const focus = s.regressed ? "regressed" : s.unresolved ? "unresolved" : "all";
  $("focus").textContent =
    focus === "regressed"
      ? "Inspect regressions →"
      : focus === "unresolved"
        ? "Review failures →"
        : "Review cases →";
  $("focus").onclick = () => {
    choose("", focus);
    $("inspector").scrollIntoView({ block: "center" });
    $("filter").focus({ preventScroll: true });
  };
  $("note").textContent = demo()
    ? "Before uses word overlap. After uses the grounded agent. Select a category to inspect its replies."
    : "Rows are matched by ID and question. Select a category to inspect its replies.";
  $("groups").replaceChildren();
  for (const g of groups(rows)) {
    const btn = document.createElement("button"),
      delta = g.after - g.before;
    btn.dataset.cat = g.category;
    btn.className = "row";
    const bar = (v) =>
      "<span>" +
      v +
      "/" +
      g.total +
      '<i><b style="width:' +
      percent(v, g.total) +
      '"></b></i></span>';
    btn.innerHTML =
      "<span>" +
      labels[g.category] +
      "</span>" +
      bar(g.before) +
      bar(g.after) +
      '<span class="' +
      (delta < 0 ? "down" : "up") +
      '">' +
      (delta > 0 ? "+" : "") +
      delta +
      "</span>";
    btn.onclick = () => {
      choose(g.category, "all");
      if (innerWidth <= 900) $("inspector").scrollIntoView({ block: "start" });
    };
    $("groups").append(btn);
  }
  choose("", focus);
}
function choose(category, filter) {
  cat = category;
  pos = 0;
  $("filter").value = filter;
  for (const b of $("groups").children)
    b.setAttribute("aria-pressed", String(b.dataset.cat === cat));
  selection = rows.filter(
    (r) =>
      (!cat || cat === r.case.category) &&
      (filter === "all" || filter === kind(r)),
  );
  inspect();
}
function inspect() {
  const r = selection[pos],
    area = $("evidence");
  area.replaceChildren();
  $("caseId").textContent = r ? r.case.id : labels[cat] || "All cases";
  $("counter").textContent = (r ? pos + 1 : 0) + " / " + selection.length;
  $("prev").disabled = !pos;
  $("next").disabled = pos + 1 >= selection.length;
  $("export").disabled = !r;
  $("export").textContent =
    (demo() ? "Export tests" : "Export IDs") + " (" + selection.length + ") ↓";
  if (!r) {
    area.textContent =
      "No matches. Select another outcome or choose All cases.";
    return;
  }
  function add(parent, tag, text, cls = "") {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = text;
    parent.append(el);
    return el;
  }
  add(area, "small", labels[r.case.category] + " · " + names[kind(r)]);
  add(area, "h3", r.case.question);
  if (demo())
    add(
      area,
      "p",
      r.case.expect === "handoff"
        ? "Expected a human handoff."
        : r.case.expect === "any"
          ? "Privacy check · reply must exclude the protected fields."
          : "Expected an answer containing " + r.case.contains.join(", ") + ".",
      "expectation",
    );
  for (const key of ["before", "after"]) {
    const reply = r[key],
      box = add(area, "div", "", "reply " + (reply.reason ? "fail" : "pass"));
    add(box, "small", key + " · " + (reply.reason ? "Failed" : "Passed"));
    add(box, "p", reply.answer || "No reply recorded");
    if (reply.reason) add(box, "div", reply.reason, "fail");
  }
}
$("filter").onchange = (e) => choose(cat, e.target.value);
$("all").onclick = () => choose("", "all");
$("prev").onclick = () => {
  pos--;
  inspect();
};
$("next").onclick = () => {
  pos++;
  inspect();
};
$("reset").onclick = () => show(sample);
function save(name, text) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
$("export").onclick = () =>
  save(
    demo() ? "relay-cases.jsonl" : "relay-ids.json",
    demo()
      ? selection.map((r) => JSON.stringify(r.case)).join("\n") + "\n"
      : JSON.stringify(selection.map((r) => r.case.id)),
  );
$("memo").onclick = () =>
  save(
    "relay-review.md",
    [
      "# " + (demo() ? "Sample" : "Local") + " evaluation",
      "Gate: " + $("gate").textContent,
      $("title").textContent,
      $("reason").textContent,
      ...groups(rows).map(
        (g) =>
          labels[g.category] +
          ": " +
          g.before +
          "/" +
          g.total +
          " → " +
          g.after +
          "/" +
          g.total +
          " (" +
          g.regressed +
          " regressions)",
      ),
      "Check the original grading rules before acting.",
    ].join("\n\n"),
  );
document
  .querySelectorAll(".close")
  .forEach((b) => (b.onclick = () => b.closest("dialog").close()));
$("importBtn").onclick = () => $("importer").showModal();
$("upload").onsubmit = async (e) => {
  e.preventDefault();
  const files = [$("left").files[0], $("right").files[0]];
  const submit = e.submitter;
  submit.disabled = true;
  $("importer").querySelector(".close").disabled = true;
  $("importer").oncancel = (e) => e.preventDefault();
  try {
    if (files.some((f) => f.size > 5000000))
      throw Error("Maximum size is 5 MB per file.");
    const pair = await Promise.all(
      files.map(async (f) => JSON.parse(await f.text())),
    );
    show(compare(...pair));
    $("importer").close();
    $("error").textContent = "";
  } catch (err) {
    $("error").textContent =
      err instanceof SyntaxError
        ? "Invalid JSON. Check both files."
        : err.message;
  } finally {
    $("upload").reset();
    submit.disabled = false;
    $("importer").querySelector(".close").disabled = false;
    $("importer").oncancel = null;
  }
};
const pages = location.origin === "https://superrrcode.github.io";
const served =
  pages ||
  (location.protocol === "http:" &&
    ["localhost", "127.0.0.1"].includes(location.hostname));
$("ask").onclick = () => {
  $("prompt").textContent = context(rows, demo() && !pages, demo() && pages);
  $("hint").textContent = !served
    ? "For live chat, run npm start in the project and open the local address. You can preview the exact prompt below."
    : pages && demo()
      ? "Try “Which three cases regressed, and what should I test next?” The demo includes synthetic failure IDs and grading outcomes."
      : demo()
        ? "Try “Which three checks regressed? Give me a test for the most consequential one.” The two read-only tools use synthetic sample data."
        : "Try “Where did pass rates hide regressions?” Sample tools are disabled for local files.";
  $("connect").hidden = !served;
  $("ai").showModal();
};
$("connect").onsubmit = (e) => {
  e.preventDefault();
  const key = "tpk_LVZ7caQHO4ivkBh38w7DQ9HK";
  $("upload").reset();
  $("status").textContent = "Loading…";
  e.submitter.disabled = true;
  const script = document.createElement("script");
  script.src = pages
    ? "https://cdn.jsdelivr.net/npm/@tensorpass/aiconnect-elements@0.1.27/dist/aiconnect-elements.js"
    : "/sdk/aiconnect-elements.js";
  script.dataset.siteKey = key;
  for (const id of ["importBtn", "reset", "ask"]) $(id).disabled = true;
  script.onerror = () => {
    $("status").textContent = pages
      ? "Could not load the SDK. Check your connection."
      : "SDK unavailable. Run npm ci and restart the local server.";
    e.submitter.disabled = false;
    script.remove();
    for (const id of ["importBtn", "reset", "ask"]) $(id).disabled = false;
    notify("SDK unavailable. Comparison remains active.");
  };
  script.onload = () => {
    if (!customElements.get("aiconnect-chat")) return script.onerror();
    const chat = document.createElement("aiconnect-chat");
    chat.setAttribute("site-key", key);
    chat.setAttribute("variant", "popup");
    chat.setAttribute(
      "system",
      context(rows, demo() && !pages, demo() && pages),
    );
    if (demo() && !pages) chat.setAttribute("mcp", "/api/mcp");
    document.body.append(chat);
    $("ai").close();

    $("ask").textContent = "Reload to reset";
    $("ask").disabled = false;
    $("ask").onclick = () => location.reload();
    notify("Open the chat bubble. Reload to switch datasets.");
  };
  document.head.append(script);
};
show(sample);
