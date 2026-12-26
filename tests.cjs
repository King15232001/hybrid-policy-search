const assert = require("node:assert/strict");
const make = require("./src/core"),
  index = require("./src/index.json");
const { handle, generate } = require("./server.cjs");
const { EventEmitter } = require("node:events");
let passed = 0;
async function test(name, fn) {
  await fn();
  console.log("PASS", name);
  passed++;
}
const ok = async () => "Example [F2]";
const desk = (fn = ok) => make(index, {}, fn);
async function check() {
  await test("Both deposit citations", async () => {
    assert.deepEqual((await desk().ask("seat vs hostel deposit")).cites, ["F1", "H2"]);
  });
  await test("Missing source triggers clarification", async () => {
    assert.equal((await desk().ask("What is the deposit?")).cites.length, 0);
  });
  await test("Invalid generated citation falls back to original policy", async () => {
    const a = await desk(async () => "claim [F9]").ask("Paid twice", true);
    assert.match(a.answer, /transaction references/);
    assert.match(a.mode, /Citation/);
  });
  await test("Valid quoted reference accepted as draft", async () => {
    const a = await desk().ask("Paid twice", true);
    assert.match(a.mode, /draft/);
  });
  await test("Provider request and response framing with mock transport", async () => {
    const original = global.fetch;
    try {
      global.fetch = async (url, opts) => {
        assert.match(url, /11434/);
        assert.equal(JSON.parse(opts.body).messages[0].content, "ask");
        return { ok: true, json: async () => ({ choices: [{ message: { content: "reply" } }] }) };
      };
      assert.equal(await generate("Primary", "ask"), "reply");
    } finally {
      global.fetch = original;
    }
  });
  await test("HTTP handler returns state without opening a socket", async () => {
    const req = Object.assign(new EventEmitter(), {
      setEncoding() {},
      method: "POST",
      url: "/api",
      headers: { host: "127.0.0.1:8791", "content-type": "application/json" },
    });
    const body = await new Promise((resolve) => {
      handle(req, { writeHead() {}, end: resolve });
      req.emit("data", '{"op":"state"}');
      req.emit("end");
    });
    assert(JSON.parse(body).state);
  });
  console.log(passed, "passed");
}
check().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
