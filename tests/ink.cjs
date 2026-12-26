const pw = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await pw[process.env.BROWSER || "chromium"].launch();
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 815 },
      isMobile: true,
      hasTouch: true,
    });
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(process.argv[2] + "?draw=1#dictation");
    await p.waitForSelector("#stage canvas");
    const canvas = p.locator("#stage canvas");
    await canvas.scrollIntoViewIfNeeded();
    const r = await canvas.boundingBox();
    const line = async (x, y, u, v) => {
      await p.mouse.move(r.x + x * r.width, r.y + y * r.height);
      await p.mouse.down();
      await p.mouse.move(r.x + u * r.width, r.y + v * r.height, { steps: 12 });
      await p.mouse.up();
    };
    await line(0.25, 0.45, 0.8, 0.45);
    await line(0.5, 0.15, 0.5, 0.85);
    await p.waitForSelector(".suggest button");
    console.log(await p.locator(".suggest").innerText());
    await p.getByText("Undo", { exact: true }).click();
    await p.waitForSelector(".suggest button");
    await line(0.5, 0.15, 0.5, 0.85);
    await p.locator(".suggest button").filter({ hasText: "十" }).click();
    assert.equal(await p.inputValue("#drawn"), "十");
    await line(0.25, 0.4, 0.76, 0.4);
    await p.getByText("Clear", { exact: true }).click();
    assert.equal(await p.locator(".suggest button").count(), 0);
    await p.getByText("Delete last").click();
    assert.equal(await p.inputValue("#drawn"), "");
    await line(0.2, 0.4, 0.85, 0.4);
    await p.locator(".suggest button").filter({ hasText: "一" }).click();
    await p.click("#inkForm button");
    await p.waitForSelector("#yes");
    await p.goto(process.argv[2] + "?draw=1#write");
    await p.waitForSelector("#entry");
    await p.waitForSelector("#stage canvas");
    await p.tap(".pen");
    assert(await p.isHidden("#stage canvas"));
    await p.tap(".pen");
    const stats = await p.evaluate(async () => {
      const data = (await (await fetch("handwriting/strokes.json")).json())
        .strokes;
      const chars = [
        ...new Set(
          cards
            .map((c) => c.z)
            .join("")
            .replaceAll("…", ""),
        ),
      ];
      let top = 0;
      for (const z of chars) {
        if (!data[z]) throw Error("Missing strokes for " + z);
        const shifted = data[z].map((s, i) =>
          s.map(([x, y], j) => [
            x * 0.86 + y * 0.1 + 23 * Math.sin(i + j),
            -y + 26 * Math.cos(i * 4 + j),
          ]),
        );
        const result = await handwriting.recognize(shifted);
        if (result.includes(z)) top++;
      }
      return { supported: chars.length, top };
    });
    console.log("Synthetic stroke perturbations", stats);
    assert(stats.top >= stats.supported * 0.95);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
