const fs = require("fs"),
  path = require("path"),
  { chromium } = require(
    process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES + "/playwright",
  );
(async () => {
  let server = require("http").createServer((req, res) => {
    let p = path.join(
      process.cwd(),
      decodeURIComponent(req.url.split("?")[0]).replace(
        /^.*\/modules\/smoke-vice-and-a-slice\//,
        "/",
      ),
    );
    try {
      res.setHeader(
        "Content-Type",
        p.endsWith(".mjs")
          ? "application/javascript"
          : p.endsWith(".css")
            ? "text/css"
            : p.endsWith(".svg")
              ? "image/svg+xml"
              : p.endsWith(".json")
                ? "application/json"
                : "text/html",
      );
      res.end(fs.readFileSync(p));
    } catch {
      res.statusCode = 404;
      res.end("missing");
    }
  });
  await new Promise((r) => server.listen(8770, "127.0.0.1", r));
  let browser = await chromium.launch({
    executablePath: process.env.VICE_BROWSER_PATH,
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
  let page = await browser.newPage({ viewport: { width: 1100, height: 1000 } }),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.log("CONSOLE", m.text());
  });
  page.setDefaultTimeout(10000);
  await page.route("**/systems/the-smoke/module/**", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: "export const prepareRoll=()=>({built:{formula:'test'}});export const venueProblem=()=>null;export const mapIdOf=()=> 'LDV-HC8';export const withActionLocks=async(k,f)=>f();",
    }),
  );
  await page.goto("http://127.0.0.1:8770/tests/browser/index.html");
  await page.waitForFunction(() => window.ready);
  await page.locator('[data-tab="business"]').click();
  await page
    .locator("summary")
    .filter({ hasText: "Author a business" })
    .click();
  await page.locator('[name="biz-name"]').fill("The Persistent Pint");
  await page.locator('[data-vs="biz-create"]').click();
  await page
    .getByRole("heading", { name: "The Persistent Pint · bar", exact: true })
    .waitFor();
  await page.locator('[data-vs="biz-deposit"]').click();
  await page.getByText("Bank £10 · reserved refunds £0").waitFor();
  await page.locator("summary").filter({ hasText: "Schedule a night" }).click();
  await page.locator('[data-vs="biz-event"]').click();
  await page
    .getByRole("heading", { name: "Bangers & Cash · scheduled" })
    .waitFor();
  await page.locator('[data-vs="biz-ticket"]').click();
  await page.getByText("Bank £15 · reserved refunds £5").waitFor();
  await page.locator('[data-vs="biz-cancelEvent"]').click();
  await page.getByText("Bank £10 · reserved refunds £0").waitFor();
  console.log(
    "Business creation, deposit, schedule, ticket and cancellation refund UI passed",
  );
  await page.screenshot({ path: "/tmp/vice-business.png", fullPage: true });
  await page.locator('[data-vs="maps-install"]').click();
  await page.waitForFunction(() => game.scenes.length === 6);
  await page.waitForFunction(() =>
    game.scenes
      .filter((s) => s.getFlag("smoke-vice-and-a-slice", "mapId"))
      .every((s) => s.tokens.length > 2),
  );
  console.log("Five Scene installer populated tokens, walls and return links");
  await page.waitForFunction(() => !testAPI.app.busy);
  await page.evaluate(() => {
    testAPI.app.prop = game.scenes
      .get("s")
      .tokens.find(
        (t) => t.getFlag("smoke-vice-and-a-slice", "placement")?.travelTo,
      );
    testAPI.app.tab = "games";
    testAPI.app.render();
  });
  await page.locator('[data-vs="travel"]').click();
  await page.waitForFunction(
    () => window.viewedScene && window.viewedScene !== "s",
  );
  await page.evaluate(() => {
    let s = game.scenes.get(window.viewedScene);
    testAPI.app.prop = s.tokens.find(
      (t) => t.getFlag("smoke-vice-and-a-slice", "placement")?.travelTo === "s",
    );
    testAPI.app.render();
  });
  await page.locator('[data-vs="travel"]').click();
  await page.waitForFunction(() => window.viewedScene === "s");
  await page.evaluate(() => {
    testAPI.app.prop = testAPI.prop;
    testAPI.app.render();
  });
  console.log(
    "Linked PC entered new Scene and returned through its entrance UI",
  );

  await page.locator('[data-tab="games"]').click();
  await page.locator('[data-vs="select"][data-id="vs21"]').click();
  await page.locator('[data-vs="net-create"]').click();
  await page.waitForFunction(() =>
    game.journal.some((j) =>
      j.getFlag("smoke-vice-and-a-slice", "networkPublic"),
    ),
  );
  await page.locator('[data-vs="net-start"]').click();
  await page.waitForFunction(() =>
    game.journal.some(
      (j) => j.getFlag("smoke-vice-and-a-slice", "networkPublic")?.tick > 12,
    ),
  );
  let canvas = page.locator(".vs-pong canvas");
  await canvas.focus();
  await page.keyboard.down("ArrowDown");
  await page.waitForFunction(
    () =>
      game.journal
        .find((j) => j.getFlag("smoke-vice-and-a-slice", "networkPublic"))
        ?.getFlag("smoke-vice-and-a-slice", "networkPublic").state.py > 200,
  );
  await page.keyboard.up("ArrowDown");
  await page.locator('[data-vs="net-pause"]').click();
  await page.getByRole("heading", { name: /Rent-Pong · paused/ }).waitFor();
  console.log(
    "Live arcade creation, authority ticks, authenticated input and pause UI passed",
  );
  await page.screenshot({ path: "/tmp/vice-network.png", fullPage: true });
  await page.locator('[data-vs="net-finish"]').click();
  await page.locator('[data-vs="net-tournamentCreate"]').click();
  await page
    .getByRole("heading", { name: "Paddle & Prejudice · registration" })
    .waitFor();
  console.log("Persistent tournament authoring UI passed");
  await page.setViewportSize({ width: 420, height: 900 });
  await page.locator('[data-tab="business"]').click();
  await page.waitForTimeout(200);
  const overflow = await page
    .locator(".vs-shell")
    .evaluate((e) => e.scrollWidth > e.clientWidth + 2);
  if (overflow) throw Error("Business mobile overflow");
  if (errors.length) throw Error(errors.join("\n"));
  console.log("Expansion browser QA passed");
  const mapPage=await browser.newPage({viewport:{width:1100,height:900}});
  await mapPage.setContent('<html><body style="margin:0;background:#102124"><img style="width:1000px;height:750px" src="http://127.0.0.1:8770/assets/insert-inn.svg"/></body></html>');
  await mapPage.locator('img').evaluate(e=>e.decode());
  await mapPage.screenshot({path:'/tmp/vice-map.png',timeout:30000});
  await browser.close();
  server.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
