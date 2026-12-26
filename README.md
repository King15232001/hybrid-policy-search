# Kesar · Hybrid policy search

[Open the live demo](https://king15232001.github.io/hybrid-policy-search/) · [Browser test](browser-check.cjs)

![Kesar · Hybrid policy search](preview.png)

A seat deposit and a hostel deposit sound similar but have different rules. Search **seat vs hostel deposit** to compare both citations. Ask **what is the deposit?** to see why this system sometimes asks for clarification.

The four handbooks in policies/ are fictional. Each heading defines one passage. The Python build fits a 12-dimensional latent semantic index using TF-IDF and NumPy SVD. The JavaScript scorer combines BM25 and cosine ranks, then reranks by term coverage and heading matches. Scores are relative to a query, not probabilities.

## Run and evaluate

- Open index.html to use the extractive browser version. Click a ranked source to see the surrounding handbook. Bookmark a section to keep it in this browser. The score selector reorders the returned passages only and leaves the cited answer unchanged.
- To change the documents, install `python -m pip install -r requirements.txt` and run `python build.py`. Preserve the IDs used for deposit comparisons. The compact index assumes at least 12 sections.
- For local generation use Node 20+, start Ollama with qwen2.5:0.5b installed and run `node server.cjs`. Open http://127.0.0.1:8791/ and submit a question. The default example is an extract. The small model must reproduce a cited passage or sentence. On failure, the original source text is shown.
- Run `node tests.cjs` and `node evaluate.cjs`. On the development set, the first result was correct for 20 questions and the app withheld answers on seven ambiguous or unsupported questions. These examples informed tuning. New wording and conflicting policy revisions still need evaluation.

## Browser check

In this folder, run `npm install --no-save --package-lock=false playwright` and `node browser-check.cjs` with Google Chrome installed. Supply the published URL as an argument to test it instead of the local file.

Font and icon licences are in [THIRD_PARTY.txt](THIRD_PARTY.txt).
