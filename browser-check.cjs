const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { pathToFileURL } = require("node:url"),
  fs = require("node:fs");
async function check() {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ viewport: { width: 1320, height: 910 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(10000);
    const click = (name) => p.getByRole("button", { name, exact: true }).click();
    const shot = async () => {
      if (!process.argv[2]) await p.evaluate(() => document.fonts.ready);
      if (!process.argv[2]) await p.screenshot({ path: "preview.png", fullPage: true });
    };
    p.on("pageerror", (e) => console.warn(e.message));
    await p.goto(process.argv[2] || pathToFileURL(process.cwd() + "/index.html").href);
    await p.waitForSelector(".result");
    await shot();
    await p.selectOption("select", "bm");
    await p.locator(".pin").first().click();
    await click("Saved 1");
    assert.match(await p.innerText("#modal"), /deposit/);
    await click("Remove");
    await click("Close");

    await click("Seat vs hostel deposit");
    assert.match(await p.innerText(".result"), /5,000/);
    await p.locator(".evidence").first().click();
    await click("Close");
    await click("What is the deposit?");
    assert.match(await p.innerText(".result"), /Which deposit/);
    await p.setViewportSize({ width: 390, height: 844 });
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= 390));
    assert.deepEqual(errors, []);
    console.log("PASS", await p.title());
  } finally {
    await b.close();
  }
}
check().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
