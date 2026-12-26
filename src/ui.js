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
    $("mode").textContent = hosted ? "Local service" : persistent ? "Extractive search" : "Session only";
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
    '<button class="link" data-doc="' + id + '">' + id + " · " + esc(desk.get(id).title) + "</button>"
  );
}
document.addEventListener("click", (e) => {
  const doc = e.target.closest("[data-doc]");
  if (doc) openSource(doc.dataset.doc);
});

const examples = [
  "Seat vs hostel deposit",
  "I paid twice",
  "Pending final results",
  "Upload file size",
  "What is the deposit?",
];

let pins = [];
try {
  pins = JSON.parse(localStorage.getItem("kesar-pins") || "[]").filter((id) =>
    index.docs.some((d) => d.id === id),
  );
} catch {}
function saved() {
  $("modal").innerHTML =
    `<div class="between"><h2>Saved sections</h2><button onclick="$('modal').close()">Close</button></div>` +
    (pins.length
      ? pins
          .map(
            (id) =>
              `<div class="divider">${ref(id)}<p class="block">${esc(desk.get(id).body)}</p><button onclick="togglePin('${id}');saved()">Remove</button></div>`,
          )
          .join("")
      : '<p class="block">Use the bookmark beside a ranked passage to keep it here.</p>');
  $("modal").showModal();
}
function togglePin(id) {
  pins = pins.includes(id) ? pins.filter((k) => k !== id) : [id, ...pins];
  try {
    localStorage.setItem("kesar-pins", JSON.stringify(pins));
  } catch {
    showError("Bookmarks are available for this session only.");
  }
  displayAnswer();
}
$("quick").innerHTML = examples
  .map((q, i) => `<button onclick="findPolicy(examples[${i}])">${esc(q)}</button>`)
  .join("");
$("books").innerHTML = index.docs
  .filter((d, i) => index.docs.findIndex((v) => v.book === d.book) === i)
  .map(
    (d) =>
      `<button class="book" data-doc="${d.id}"><svg aria-hidden="true" class="ico" viewBox="0 0 24 24"><rect width="8" height="18" x="3" y="3" rx="1" /> <path d="M7 3v18" /> <path d="M20.4 18.9c.2.5-.1 1.1-.6 1.3l-1.9.7c-.5.2-1.1-.1-1.3-.6L11.1 5.1c-.2-.5.1-1.1.6-1.3l1.9-.7c.5-.2 1.1.1 1.3.6Z" /> </svg> <span>${esc(d.book)}<small>${index.docs.filter((k) => k.book === d.book).length} sections</small></span></button>`,
  )
  .join("");
$("lookup").onsubmit = (e) => {
  e.preventDefault();
  findPolicy($("question").value);
};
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
  $("count").textContent = pins.length;
  $("response").innerHTML =
    `<article class="box"><div class="between"><span class="eyebrow">${a.reason ? "Clarification" : "Policy answer"}</span><span class="tag badge">${esc(a.mode || "More detail needed")}</span></div>
 <p class="result">${esc(a.answer)}</p>
 ${a.cites
   .map((id) => {
     const d = desk.get(id);
     return `<div class="divider"><div class="flex"><svg aria-hidden="true" class="ico" viewBox="0 0 24 24"><path d="M10 2v7.751a.25.25 0 0 0 .407.195l2.28-1.834a.5.5 0 0 1 .627 0l2.28 1.834A.25.25 0 0 0 16 9.751V2" /> <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20" /> </svg> ${ref(id)}</div><small>${esc(d.book)} &nbsp; / &nbsp; ${esc(d.owner)} &nbsp; / &nbsp; ${esc(d.date)}</small></div>`;
   })
   .join("")}
 <details><summary>How was this selected?</summary><p>BM25 ranks keyword matches and a 12-dimensional semantic index ranks related passages. Reciprocal rank fusion combines both lists. Title matches and term coverage refine the order. Compare scores within this question only.</p><p>The browser quotes sections directly. Local model drafts need staff verification.</p></details></article>
 <article class="box"><div class="between"><h2>Evidence</h2><select aria-label="Compare scores" onchange="rank(this.value)"><option value="score">Hybrid</option><option value="bm">BM25</option><option value="dense">Semantic</option></select></div><small>Compare scores within the retrieved passages.</small><div id="matches"></div></article>`;
  rank("score");
}
function rank(field) {
  const matches = [...answer.results].sort((a, b) => b[field] - a[field]);
  $("matches").innerHTML =
    matches
      .map(
        (r) =>
          `<div class="rank flex"><button class="evidence" data-doc="${r.id}"><div class="spread"><strong>${r.id} · ${esc(desk.get(r.id).title)}</strong><span class="score">${r[field].toFixed(2)}</span></div><div class="track"><div style="width:${(100 * Math.max(0, r[field])) / Math.max(matches[0][field], 0.0001)}%"></div></div><small>BM25 ${r.bm.toFixed(2)} &nbsp; / &nbsp; Cosine ${r.dense.toFixed(2)} &nbsp; / &nbsp; ${r.hits} terms</small></button><button class="bare pin ${pins.includes(r.id) ? "pinned" : ""}" aria-label="Bookmark ${r.id}" aria-pressed="${pins.includes(r.id)}" onclick="togglePin('${r.id}')"><svg aria-hidden="true" class="ico" viewBox="0 0 24 24"><path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z" /> </svg></button></div>`,
      )
      .join("") || '<p class="block">No matching terms.</p>';
}
run(async () => {
  if (hosted) await exec("state");
  answer = await desk.ask(lastQuery);
  displayAnswer();
});
