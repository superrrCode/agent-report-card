import { readFileSync, writeFileSync } from "node:fs";
const read = (p) => readFileSync("src/" + p, "utf8");
const js =
  read("engine.mjs").replace(/^export /gm, "") +
  "\nconst sample=" +
  JSON.stringify(JSON.parse(read("sample.json"))).replaceAll("<", "\\u003c") +
  ";\n" +
  read("ui.js");
writeFileSync(
  "index.html",
  read("page.html")
    .replace("/*STYLE*/", () => read("style.css"))
    .replace("/*CODE*/", () => js),
);
