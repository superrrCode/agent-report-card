import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { groups, kind, labels } from "./src/engine.mjs";
const read = (path) => readFileSync(new URL(path, import.meta.url));
const rows = JSON.parse(read("src/sample.json"));
const pages = new Map([["/", ["text/html", read("index.html")]]]);
for (const name of [
  "aiconnect-elements.js",
  "aiconnect-pcm-worklet.js",
  "aiconnect-pdf.js",
])
  pages.set("/sdk/" + name, [
    "text/javascript",
    read("node_modules/@tensorpass/aiconnect-elements/dist/" + name),
  ]);
const tools = [
  {
    name: "compare_categories",
    description:
      "Pass counts and outcome transitions for every synthetic support category.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "inspect_failures",
    description:
      "Synthetic case IDs, expected action and grading outcome. Omits raw messages. Optionally narrow to a category.",
    inputSchema: {
      type: "object",
      properties: { category: { type: "string", enum: Object.keys(labels) } },
      additionalProperties: false,
    },
  },
].map((t) => ({
  ...t,
  annotations: { readOnlyHint: true, openWorldHint: false },
}));
function makeServer() {
  const server = new Server(
    { name: "relay-sample", version: "1.0.0" },
    { capabilities: { tools: {} } },
  );
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools }));
  server.setRequestHandler(
    CallToolRequestSchema,
    async ({ params: { name, arguments: args = {} } }) => {
      const respond = (value) => ({
        content: [{ type: "text", text: JSON.stringify(value) }],
      });
      if (name === "compare_categories" && !Object.keys(args).length)
        return respond(groups(rows));
      if (
        name === "inspect_failures" &&
        Object.keys(args).every(
          (k) =>
            k === "category" &&
            typeof args[k] === "string" &&
            Object.hasOwn(labels, args[k]),
        )
      ) {
        return respond(
          rows
            .filter(
              (r) =>
                r.after.reason &&
                (!args.category || r.case.category === args.category),
            )
            .map((r) => ({
              id: r.case.id,
              expected: r.case.expect,
              outcome: kind(r),
              reason: r.after.reason,
            })),
        );
      }
      return {
        isError: true,
        content: [{ type: "text", text: "Unknown tool or invalid category" }],
      };
    },
  );
  return server;
}
export function app() {
  return createServer(async (req, res) => {
    try {
      const port = req.socket.localPort,
        host = req.headers.host;
      const end = (n, text = "") => {
        res.writeHead(n);
        res.end(text);
      };
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("X-Frame-Options", "DENY");
      if (!["127.0.0.1:" + port, "localhost:" + port].includes(host))
        return end(403);
      const path = req.url.split("?")[0];
      if (path === "/api/mcp") {
        if (req.headers.origin && req.headers.origin !== "http://" + host)
          return end(403);
        if (req.method !== "POST") return end(405);
        const server = makeServer(),
          transport = new StreamableHTTPServerTransport({
            sessionIdGenerator: undefined,
            enableJsonResponse: true,
          });
        res.on("close", () => {
          void server.close();
        });
        await server.connect(transport);
        return await transport.handleRequest(req, res);
      }
      if (req.method !== "GET" || !pages.has(path)) return end(404);
      const [type, content] = pages.get(path);
      res.setHeader("Content-Type", type + "; charset=utf-8");
      end(200, content);
    } catch {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  });
}
if (import.meta.main)
  app().listen(7107, "127.0.0.1", () =>
    console.log("Relay at http://127.0.0.1:7107"),
  );
