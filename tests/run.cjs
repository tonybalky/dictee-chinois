// npm test starts a private server unless a base URL is explicitly supplied.
const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const port = 18954;
const base = process.argv[2] || "http://127.0.0.1:" + port + "/";
const engines = process.env.BROWSER
  ? [process.env.BROWSER]
  : ["chromium", "webkit"];
async function run() {
  const report = [
    "## Mandarin practice checks",
    "",
    "Browser | Check | Result | Duration",
    "---|---|---|---",
  ];
  const measures = [];
  const server = process.argv[2]
    ? null
    : spawn(
        "python3",
        ["-m", "http.server", String(port), "--bind", "127.0.0.1"],
        { stdio: "ignore" },
      );
  try {
    if (server) {
      for (let j = 0; j < 40; j++) {
        await new Promise((r) => setTimeout(r, 100));
        assert.equal(server.exitCode, null, "Preview server failed");
        try {
          if ((await fetch(base)).ok) break;
        } catch {}
      }
    }
    for (const engine of engines)
      for (const name of [
        "performance",
        "navigation",
        "sources",
        "jade",
        "exercises",
        "content",
        "ink",
      ]) {
        const t = Date.now();
        const res = spawnSync(
          process.execPath,
          ["tests/" + name + ".cjs", base],
          {
            encoding: "utf8",
            timeout: name==="content"?240000:120000,
            env: { ...process.env, BROWSER: engine },
          },
        );
        console.log(engine, name, res.stdout || "");
        const ok = res.status === 0;
        if (!ok) {
          console.error(res.stderr, res.error || "");
          process.exitCode = 1;
        }
        report.push(
          [
            engine,
            name,
            ok ? "Pass" : "**Fail**",
            ((Date.now() - t) / 1000).toFixed(1) + " s",
          ].join(" | "),
        );
        if (ok && name === "performance") {
          const { ms } = JSON.parse(res.stdout.trim().split("\n").at(-1));
          for (const [metric, value] of Object.entries(ms))
            measures.push(engine + " | " + metric + " | " + value);
        }
      }
  } finally {
    server?.kill();
    const summary = [
      ...report,
      "",
      "### Timing in milliseconds",
      "",
      "Browser | Action | ms",
      "---|---|---",
      ...measures,
      "",
      "Audio ends at the playing event. Local timings omit public network latency.",
      "",
    ].join("\n");
    console.log(summary);
    if (process.env.GITHUB_STEP_SUMMARY)
      fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
