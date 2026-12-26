"""Compile section-level passages and a small latent semantic index into a portable app."""

import json, re
from pathlib import Path
import numpy as np

root = Path(__file__).resolve().parent
docs = []
for path in sorted((root / "policies").glob("*.md")):
    title, *sections = path.read_text(encoding="utf-8-sig").split("## ")
    book, owner, date = title.strip("# \n").split(" | ")
    for section in sections:
        heading, body = section.strip().split("\n", 1)
        key, name = heading.split(" | ")
        docs.append(
            dict(
                id=key,
                title=name,
                body=body,
                book=book,
                owner=owner,
                date=date,
                file=path.name,
            )
        )
assert len(set(d["id"] for d in docs)) == len(docs)

# Group common expressions from the same admissions domain before fitting TF-IDF.
groups = """deposit deposits
hostel dorm dormitory housing residence accommodation
seat seats academic
payment payments paid pay paying
deadline deadlines close closes closing cutoff
application applications apply applying
scholarship scholarships aid bursary
receipt receipts invoice proof
document documents
upload uploads uploading
file files format size
result results grades marks marksheet
final degree graduation
correct correcting change edit mistake typo spelling
interview interviews
reschedule rescheduling postpone move
refund refunds refundable reimbursement
duplicate duplicated twice double
withdrawal withdrawals withdraw cancel cancellation
international foreign overseas
transcript transcripts
orientation induction
original originals
certificate certificates
room rooms
deferral defer deferring
offer offers
accept accepting acceptance
arrival reporting
accessibility accessible disability
pending awaiting waiting
fee fees
translation translate translated"""
alias = {t: line.split()[0] for line in groups.splitlines() for t in line.split()}
stop = "a an the be to how is i can my in what which who you at of on will are and with for it get when do have does if from by as about me there this should need or was has after before our your must they their much where all still not may am that we please tell want each these submit through no like any".split()


def tokens(s):
    return [
        alias.get(t, t) for t in re.findall("[a-z0-9]+", s.lower()) if t not in stop
    ]


for d in docs:
    d["terms"] = tokens(d["title"] + " " + d["title"] + " " + d["body"])
vocab = sorted({t for d in docs for t in d["terms"]})
x = np.array([[d["terms"].count(t) for t in vocab] for d in docs])
idf = np.log(1 + (len(docs) - (x > 0).sum(0) + 0.5) / ((x > 0).sum(0) + 0.5))
matrix = np.log1p(x) * idf
matrix /= np.linalg.norm(matrix, axis=1, keepdims=True)
_, _, vt = np.linalg.svd(matrix, full_matrices=False)
projection = vt[:12].T
for doc, vector in zip(docs, matrix @ projection):
    doc["vector"] = vector.round(6).tolist()
index = dict(
    docs=docs,
    stop=stop,
    alias=alias,
    weights={t: [round(w, 6), *p.round(6)] for t, w, p in zip(vocab, idf, projection)},
)
payload = json.dumps(index, ensure_ascii=True, separators=(",", ":")).replace(
    "<", r"\u003c"
)
(root / "src/index.json").write_text(payload, encoding="utf8")


def source(name):
    return (root / "src" / name).read_text(encoding="utf-8-sig")


html = (
    source("page.html")
    .replace("/*INDEX*/", payload)
    .replace("/*CORE*/", source("core.js"))
    .replace("/*UI*/", source("ui.js"))
)
(root / "index.html").write_text(html, encoding="utf8")
