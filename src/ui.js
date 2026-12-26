const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const hosted = location.protocol === "http:" && location.host === "127.0.0.1:8791";
const cache = "hybrid-policy-search-v1";
let local = {},
  persistent = true;
try {
  local = JSON.parse(localStorage.getItem(cache) || "{}");
} catch {
  persistent = false;
}
function save(s) {
  try {
    localStorage.setItem(cache, JSON.stringify(s));
  } catch {
    persistent = false;
  }
}
const simulate = null;
const desk = createDesk(index, hosted ? {} : local, simulate, hosted ? () => {} : save);
let busy = false;
let answer = null,
  lastQuery = "How much is the seat deposit?";
function showError(e) {
  $("alert").textContent = e?.message || String(e);
}
async function exec(op, params = {}) {
  if (!hosted) {
    if (op === "ask") return desk.ask(params.q);
  }
  const res = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op, ...params }),
  });
  const obj = await res.json();
  Object.assign(desk.state, obj.state);
  if (obj.error) throw Error(obj.error);
  return obj.result;
}
async function run(fn) {
  if (busy) return;
  busy = true;
  $("alert").textContent = "";
  $("mode").textContent = "Working…";
  try {
    await fn();
  } catch (e) {
    showError(e);
  } finally {
    busy = false;
    $("mode").textContent = hosted
      ? "Local service"
      : persistent
        ? "Extractive search"
        : "Session only";
  }
}
function openSource(id) {
  const d = desk.get(id);
  $("modal").innerHTML =
    '<div class="spread"><span class="eyebrow">' +
    esc(d.book) +
    '</span><button class="minor" onclick="this.closest(\'dialog\').close()">Close</button></div>' +
    index.docs
      .filter((x) => x.book === d.book)
      .map(
        (x) =>
          '<div class="' +
          (x.id === id ? "quote" : "divider") +
          '" id="doc' +
          x.id +
          '"><b>' +
          x.id +
          " · " +
          esc(x.title) +
          '</b><p class="block">' +
          esc(x.body) +
          "</p></div>",
      )
      .join("") +
    '<div class="divider sub">' +
    esc(d.file) +
    " · " +
    esc(d.owner) +
    " · " +
    esc(d.date) +
    "</div>";
  $("modal").showModal();
  $("doc" + id).scrollIntoView({ block: "center" });
}
function ref(id) {
  return (
    '<button class="link" data-doc="' +
    id +
    '">' +
    id +
    " · " +
    esc(desk.get(id).title) +
    "</button>"
  );
}
document.addEventListener("click", (e) => {
  const doc = e.target.closest("[data-doc]");
  if (doc) openSource(doc.dataset.doc);
});
function library() {
  const examples = [
    "Seat vs hostel deposit",
    "I paid twice",
    "Pending final results",
    "Upload file size",
    "What is the deposit?",
  ];
  $("main").innerHTML =
    '<form id="lookup" class="search"><div class="row"><input aria-label="Policy question" required maxlength="600" id="question" value="' +
    esc(lastQuery) +
    '"><button class="primary">Search →</button></div><div class="tools"><small>Try</small>' +
    examples
      .map(
        (q, i) => '<button type="button" class="minor" data-sample="' + i + '">' + q + "</button>",
      )
      .join("") +
    '</div></form><div class="grid" id="response"></div>' +
    '<details><summary>Browse all four handbooks</summary><div class="tools">' +
    index.docs
      .filter((d, i) => index.docs.findIndex((e) => e.book === d.book) === i)
      .map((d) => '<button class="minor" data-doc="' + d.id + '">' + esc(d.book) + "</button>")
      .join("") +
    "</div></details>";
  $("lookup").onsubmit = (e) => {
    e.preventDefault();
    findPolicy($("question").value);
  };
  document
    .querySelectorAll("[data-sample]")
    .forEach((b) => (b.onclick = () => findPolicy(examples[b.dataset.sample])));
  if (answer) displayAnswer();
}
function findPolicy(q) {
  run(async () => {
    if (!q.trim()) throw Error("Enter a question.");
    $("question").value = q;
    $("response").textContent = "Searching the handbooks…";
    answer = await exec("ask", { q });
    lastQuery = q;
    displayAnswer();
  });
}
function displayAnswer() {
  const a = answer;
  $("response").innerHTML =
    '<article><div class="spread"><span class="eyebrow">' +
    (a.reason ? "Clarification" : "Policy answer") +
    '</span><span class="badge">' +
    esc(a.mode || "No answer issued") +
    '</span></div><p class="result">' +
    esc(a.answer) +
    "</p>" +
    a.cites
      .map((id) => {
        let d = desk.get(id);
        return (
          '<div class="divider">' +
          ref(id) +
          '<p class="sub block">' +
          esc(d.book) +
          " &nbsp; / &nbsp; " +
          esc(d.owner) +
          " &nbsp; / &nbsp; " +
          esc(d.date) +
          "</p></div>"
        );
      })
      .join("") +
    '<details class="divider"><summary>How was this selected?</summary><p>BM25 and a 12-dimensional latent semantic index rank the passages separately. Reciprocal rank fusion combines the lists. Title matches and term coverage refine the order. Scores compare passages for this question only.</p><p>The offline view quotes handbook sections. Local model drafts require staff verification.</p></details></article>' +
    '<article><div class="spread"><h2>Evidence</h2><small>Ranked passages</small></div><p class="sub block">Select a passage to read the full handbook.</p><div class="block">' +
    a.results
      .map(
        (r) =>
          '<button class="evidence" data-doc="' +
          r.id +
          '"><span class="spread"><strong>' +
          r.id +
          " · " +
          esc(desk.get(r.id).title) +
          "</strong><b>" +
          r.score.toFixed(2) +
          '</b></span><div class="track"><div style="width:' +
          (100 * r.score) / a.results[0].score +
          '%"></div></div><small>BM25 ' +
          r.bm.toFixed(2) +
          " &nbsp; / &nbsp; Vector cosine " +
          r.dense.toFixed(2) +
          " &nbsp; / &nbsp; " +
          r.hits +
          " terms</small></button>",
      )
      .join("") +
    (a.results.length ? "" : "No matching terms.") +
    "</div></article>";
}

run(async () => {
  if (hosted) await exec("state");
  const intro = [
    "Reference desk",
    "Find a policy",
    "Search 19 sections across four handbooks and check the evidence.",
  ];
  ["kicker", "heading", "intro"].forEach((k, i) => ($(k).textContent = intro[i]));
  answer = await desk.ask(lastQuery);
  library();
});
