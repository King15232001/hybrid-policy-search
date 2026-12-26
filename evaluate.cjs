const createDesk = require("./src/core.js"),
  desk = createDesk(require("./src/index.json"), {}, null);
const tests = [
  ["When do applications close?", "A1"],
  ["How do I fix a typo in my name?", "A2"],
  ["How long do I have to accept the offer?", "A3"],
  ["I want to defer admission", "A4"],
  ["What day is induction?", "A5"],
  ["How much is the seat deposit?", "F1"],
  ["I paid twice", "F2"],
  ["Will I get a refund if I cancel?", "F3"],
  ["Where is my payment receipt?", "F4"],
  ["What do I need for financial aid?", "F5"],
  ["Waiting for my final grades", "D1"],
  ["How big can the file be?", "D2"],
  ["Can I mail my original certificates?", "D3"],
  ["Change my interview date", "D4"],
  ["I have an overseas transcript", "D5"],
  ["How do I apply for a dorm room?", "H1"],
  ["How much is the hostel deposit?", "H2"],
  ["When can I check into the hostel?", "H3"],
  ["I need a wheelchair accessible classroom", "H4"],
  ["How about an English translation?", "D5"],
  ["What are the tuition fees for 2027?", null],
  ["Do you have a canteen?", null],
  ["What is the deposit?", null],
  ["Can I park my car on campus?", null],
  ["Which engineering programmes are available?", null],
  ["Can I get a visa for my hostel stay?", null],
  ["How much does a hostel room cost monthly?", null],
];
let correct = 0,
  top3 = 0,
  total = 0,
  abstain = 0;
for (const [q, gold] of tests) {
  const { results, reason } = desk.search(q);
  const label = reason ? null : results[0]?.id;
  if (gold) {
    total++;
    correct += Number(label === gold);
    top3 += Number(results.some((r) => r.id === gold));
  } else abstain += Number(label === null);
  if (label !== gold) console.log("Mismatch:", q, "expected", gold, "got", label);
}
console.log({ correct, top3, total, abstain, unsupported: tests.length - total });
