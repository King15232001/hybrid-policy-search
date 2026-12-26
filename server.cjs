// Single-process loopback demo. Both model endpoints must speak the chat completions protocol.
const fs = require("node:fs"),
  http = require("node:http"),
  path = require("node:path");
const createDesk = require("./src/core.js"),
  index = require("./src/index.json");
const file = path.join(__dirname, "desk-state.json");
const state = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
function save(obj) {
  fs.writeFileSync(file + ".tmp", JSON.stringify(obj));
  fs.renameSync(file + ".tmp", file);
}
async function generate(provider, prompt) {
  const primary = provider === "Primary";
  const port = primary ? 11434 : 8080;
  const model = primary
    ? process.env.KESAR_PRIMARY || "qwen2.5:0.5b"
    : process.env.KESAR_RESERVE || "local-model";
  // Small-model mode only accepts cited text copied from a single retrieved passage.
  let source;
  if (model === "qwen2.5:0.5b" && prompt.startsWith("Use only the supplied policy passages.")) {
    const match = prompt.match(/^[^\n]+\n([^\n]+) (\[[A-Z]\d+\])\nQuestion: ([^\n]+)$/);
    if (!match) return "Use the original sources for comparison.";
    const [, body, id, question] = match;
    source = { body, id };
    prompt =
      "Answer from the source only. Copy the relevant sentence and end with " +
      id +
      ".\nSource: " +
      body +
      " " +
      id +
      "\nQuestion: " +
      question +
      "\nReply in one sentence. Include " +
      id +
      " at the end.\nAnswer:";
  }
  const response = await fetch("http://127.0.0.1:" + port + "/v1/chat/completions", {
    method: "POST",
    signal: AbortSignal.timeout(25000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: prompt }],
      temperature: 0,
      max_tokens: 240,
      stream: false,
    }),
  });
  if (!response.ok) throw Error("Provider returned " + response.status);
  const text = (await response.json()).choices[0].message.content.trim();
  if (source) {
    const quote = text.replace(source.id, "").trim();
    const exact = source.body.split(/(?<=\.) /).includes(quote) || quote === source.body;
    if (!exact || !text.endsWith(source.id)) return "Use the original handbook passage.";
  }
  return text;
}
const desk = createDesk(index, state, generate, save);
async function execute({ op, q, team, app, id, note, action }) {
  if (op === "state") return {};
  if (typeof q !== "string" || !q.trim() || q.length > 1000)
    throw Error("Enter a question of 1–1000 characters.");
  if (op === "ask") return desk.ask(q, true);
  throw Error("Unknown operation");
}
function handle(req, res) {
  const reply = (status, type, body) => {
    res.writeHead(status, {
      "Content-Type": type + "; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(body);
  };
  if (req.headers.host !== "127.0.0.1:8791")
    return reply(400, "text/plain", "Use http://127.0.0.1:8791");
  if (req.method === "GET" && req.url === "/")
    return reply(200, "text/html", fs.readFileSync(path.join(__dirname, "index.html")));
  if (
    req.url !== "/api" ||
    req.method !== "POST" ||
    req.headers["content-type"] !== "application/json" ||
    (req.headers.origin && req.headers.origin !== "http://127.0.0.1:8791")
  )
    return reply(404, "text/plain", "Not found");
  let body = "";
  req.setEncoding("utf8");
  req.on("data", (s) => {
    if (body.length < 12000) body += s;
  });
  req.on("end", async () => {
    try {
      const result = await execute(JSON.parse(body));
      reply(200, "application/json", JSON.stringify({ result, state }));
    } catch (e) {
      reply(400, "application/json", JSON.stringify({ error: e.message, state }));
    }
  });
}
if (require.main === module)
  http
    .createServer(handle)
    .listen(8791, "127.0.0.1", () => console.log("Kesar is running at http://127.0.0.1:8791"));
module.exports = { handle, generate };
