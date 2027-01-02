// Starts the real app and checks the things that matter on every system: the first start's question, my stats, goals,
// following somebody, a 3D replay, a replay file from the computer, the ones in the game's folder, tonight, the app's own
// pages, the second screen, a backup, the search box, porting a map, staying in the tray. `npm run smoke`, or for a built app: node test/smoke.mjs <its executable>
// Needs a connection. Pictures of what it saw go to test-output/.
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { _electron } from "playwright-core";

const ROOT = fileURLToPath(new URL("..", import.meta.url)), OUT = join(ROOT, "test-output");
const built = process.argv[2];
const data = mkdtempSync(join(tmpdir(), "surf-smoke-"));
mkdirSync(OUT, { recursive: true });
// (a stand-in for the game: where ported maps go)
const game = join(data, "Momentum Mod Playtest", "momentum");
mkdirSync(join(game, "momtv"), { recursive: true });
writeFileSync(join(game, "gameinfo.txt"), "");
writeFileSync(join(data, "settings.json"), JSON.stringify({ replaysFolder: join(game, "momtv") }));
const ME = `https://dashboard.momentum-mod.org/profile/${JSON.parse(readFileSync(join(ROOT, "site/version.json"), "utf8")).owner}`;
const HASH = "dbfff54b875d4d6ddec2b478651a21c16ab4ea69"; // a run on surf_surreal

// (Chromium won't start as root with its sandbox on. swiftshader: 3D without a graphics card)
const args = [...(process.getuid?.() === 0 ? ["--no-sandbox"] : []), "--enable-unsafe-swiftshader"];
const env = { ...process.env, SURF_DATA: data };
delete env.NODE_OPTIONS;
const app = await _electron.launch({ executablePath: built || createRequire(import.meta.url)("electron"), args: built ? args : [ROOT, ...args], env, timeout: 60000 });
app.process().stderr.on("data", (d) => /couldn't|Error:/.test(d) && !/dbus|gpu/i.test(d) && console.log("  app:", String(d).trim().slice(0, 300)));

const started = Date.now();
const step = async (name, fn) => {
  const t = Date.now();
  await fn();
  console.log(`✓ ${name} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
};
const until = async (what, fn, ms = 60000) => {
  for (const end = Date.now() + ms; ; ) {
    const v = await fn().catch(() => null);
    if (v) return v;
    if (Date.now() > end) throw new Error(`waited ${ms / 1000} s for ${what}`);
    await new Promise((r) => setTimeout(r, 250));
  }
};
// something that's asked of somebody else's site: again when there was no use to the answer, with some room in between
const insist = async (what, ask, { times = 6, pause = 5000 } = {}) => {
  for (let n = 1; ; n++) {
    try {
      return await ask();
    } catch (err) {
      const said = String(err.message).split("\n")[0].slice(0, 200);
      if (n === times) throw new Error(`${what}, asked ${times} times: ${said}`);
      console.log(`  ${what}: ${said}. asking again`);
      await new Promise((r) => setTimeout(r, pause));
    }
  }
};
const page = async (code) => app.windows().find((w) => w.url().startsWith("https://")).evaluate(code);
const shoot = async (name) => {
  const png = await app.evaluate(async ({ webContents }) => (await webContents.getAllWebContents().find((w) => w.getURL().startsWith("https://")).capturePage()).toPNG().toString("base64"));
  writeFileSync(join(OUT, `${name}.png`), Buffer.from(png, "base64"));
};
// my year and my week for each game, and in the next points system (what there is of them: ksf doesn't always answer)
const sums = async (name) => {
  await until("ksf's half", () => page(`!document.getElementById("${name}-game").hidden`), 30000).catch(() => {});
  for (const game of ["momentum mod", "ksf", "both"]) {
    if (!(await page(`(() => { const box = document.getElementById("${name}-game"), b = [...box.children].find((b) => b.textContent === "[${game}]"); if (box.hidden || !b) return false; b.click(); return true; })()`))) break;
    await until(`${name} for ${game}`, () => page(`document.querySelector("#${name}-game [aria-pressed=true]").textContent === "[${game}]"`));
    const said = await page(`document.querySelector("main").innerText`);
    if (/NaN|undefined|null|couldn't add/.test(said)) throw new Error(said.slice(0, 500));
    await shoot(`${name}-${game.split(" ")[0]}`);
  }
  const was = await page(`document.getElementById("${name}-sys").hidden ? "" : document.getElementById("${name}-sys").textContent`);
  if (!was) return;
  await page(`document.querySelector("#${name}-sys button").click()`);
  if ((await page(`document.getElementById("${name}-sys").textContent`)) === was) throw new Error("the points system didn't change");
};
let failed = null;
try {
  // (the page in the window counts as a window of its own, and either can be first)
  const shell = await until("the sidebar", async () => app.windows().find((w) => w.url().startsWith("file:")));
  // (a page of the game that isn't shown: that game is picked first)
  const nav = async (name) => {
    const link = shell.locator(`#nav a[data-page=${name}]`);
    if (!(await link.isVisible())) await shell.click("#games [aria-pressed=false]");
    await link.click();
  };
  await step("the window opens and asks who you are", async () => {
    await shell.waitForSelector("#ask:not([hidden])");
    await shell.screenshot({ path: join(OUT, "who.png") });
  });
  await step("skipped: the maps, with nobody's runs on them", async () => {
    await shell.click("#skip");
    await until("the maps", () => page(`location.pathname === "/surf/maps" && document.querySelectorAll(".mb-new li").length > 3`));
    if (await page(`!!document.querySelector(".mb-count")?.textContent.includes("by me")`)) throw new Error("the maps say what somebody finished");
    await shoot("maps");
  });
  await step("the time for each group on a map, on both games", async () => {
    await until("the maps' rows", () => page(`!!document.querySelector(".mb .surf-item .mm-times-btn")`));
    await page(`document.querySelector(".mb .surf-item .mm-times-btn").click()`);
    await until("the group times", () => page(`document.querySelectorAll(".mm-times .gt tr").length > 2 && /\\d\\.\\d/.test(document.querySelector(".mm-times .gt-time")?.textContent)`));
    await shoot("groups");
    await page(`document.body.click()`);
  });
  await step("my stats ask who you are, then show", async () => {
    await nav("stats");
    await shell.waitForSelector("#ask:not([hidden])");
    await shell.fill("#me-q", ME);
    await shell.press("#me-q", "Enter");
    await until("my stats", () => page(`!!document.querySelector("#momentum-numbers")?.children.length && !document.querySelector("#momentum").hidden`));
    await shoot("stats");
  });
  await step("a goal", async () => {
    await until("the goals", () => page(`!document.querySelector("#momentum-goals").hidden`));
    await page(`document.querySelector("#momentum-goals .goal-add").click()`);
    await until("the form", () => page(`!!document.querySelector("#momentum-goals .goal-form")`));
    await page(`(() => {
      const form = document.querySelector("#momentum-goals .goal-form"), kind = form.querySelector(".goal-kind");
      kind.value = "maps";
      kind.dispatchEvent(new Event("change", { bubbles: true }));
      [...form.querySelectorAll("input")].find((x) => x.offsetHeight).value = "600";
      form.requestSubmit();
    })()`);
    await until("how far it is", () => page(`/finish 600 maps[^]*maps to go/.test(document.querySelector("#momentum-goals").innerText)`));
    await shoot("goal");
  });
  await step("following somebody on both games, and their section under my stats", async () => {
    await nav("following");
    await until("its page", () => page(`document.readyState === "complete" && location.search === "?following" && !!document.getElementById("follow-q")`));
    const who = await insist("somebody on ksf's leaderboard", () => page(`fetch("/api/surf?ksf-board=surf_ravine").then((r) => r.json()).then((d) => d.rows?.find((r) => r.steam)?.steam || Promise.reject(new Error(d.error || "nobody on it")))`));
    await page(`document.getElementById("follow-q").value = ${JSON.stringify(`https://ksf.surf/players/${who}`)}; document.getElementById("follow-form").requestSubmit()`);
    await until("their pbs", () => page(`document.querySelectorAll("#follow-box .surf-follow-who .surf-follow-pb").length > 0`));
    await shoot("following");
    await nav("stats");
    await until("them under my stats", () => page(`document.documentElement.dataset.part === "momentum" && document.querySelectorAll(".app-follow .surf-follow-pb").length > 0`));
  });
  await step("ksf's recommend and in depth, about me", async () => {
    await nav("ksf-recommend");
    await until("recommend's page", () => page(`!document.querySelector("#tool-ksf-recommend").hidden && document.querySelector("#momentum").offsetHeight === 0`));
    await page(`document.querySelector("#ksf-recommend-form button").click()`);
    await until("what to play next", () => page(`document.querySelectorAll("#ksf-recommend-out .surf-sub").length > 3`));
    await nav("ksf-in-depth");
    await until("in depth's page", () => page(`!document.querySelector("#tool-ksf-in-depth").hidden`));
    await page(`document.querySelector("#ksf-in-depth-form button").click()`);
    await until("every map", () => page(`document.querySelectorAll("#ksf-in-depth-out .dp-table tbody tr").length > 10`));
    // (what a stage's or bonus's box is, when it's pointed at)
    const said = (css) => until("a box's label", () => page(`(() => {
      const box = document.querySelector("#ksf-in-depth-out ${css}");
      box.scrollIntoView({ block: "center" });
      const at = box.getBoundingClientRect();
      box.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: at.left + 1, clientY: at.top + 1 }));
      return document.querySelector(".dp-tip:not([hidden])")?.textContent;
    })()`));
    const bonus = await said(".dp-line + .dp-line i"), stage = await said(".dp-zones:has(.dp-line + .dp-line) i");
    if (!/^bonus 1([A-FSXY]|t\d+)?$/.test(bonus) || stage !== "stage 1") throw new Error(`the labels say "${bonus}" and "${stage}"`);
    await shoot("in-depth");
  });
  await step("every map on ksf, with mine on it", async () => {
    await nav("ksf-maps");
    await until("the maps", () => page(`location.pathname === "/surf/ksf-maps" && document.querySelectorAll("#surf-ksf-maps .mb-list li").length > 10`));
    await until("which are mine", () => page(`/[1-9]\\d* finished by me/.test(document.querySelector("#surf-ksf-maps .mb-count").textContent)`));
    if (!(await shell.locator("#nav a[data-page=ksf-maps][aria-current]").count())) throw new Error("it isn't marked in the sidebar");
    await shoot("ksf-maps");
  });
  await step("since last time, a page from the search box, and one pinned and hidden", async () => {
    await shell.fill("#q", "since last");
    await shell.waitForSelector("#found li[data-page=since]");
    await shell.press("#q", "ArrowDown");
    await shell.press("#q", "Enter");
    await until("its four parts", () => page(`location.search === "?since" && ["places", "people", "maps", "goals"].every((x) => /^(?!looking|couldn't|your places are taking)./.test(document.getElementById(x + "-note").textContent))`));
    await shoot("since");
    await shell.click("#settings");
    await shell.click("#tab-sidebar");
    await shell.click("#pin-ksf-compare");
    await shell.waitForSelector("#pinned [data-page=ksf-compare]");
    await shell.uncheck("#show-year");
    await until("it gone", async () => !(await shell.locator("#nav [data-page=year]").count()));
    await shell.screenshot({ path: join(OUT, "sidebar.png") });
    await shell.click("#pages-all");
    await shell.waitForSelector("#own [data-page=year]");
    await shell.click("#done");
    // folded: the icons
    await shell.click("#fold");
    await shell.click("#rail a[data-page=tonight]");
    await until("tonight", () => page(`location.search === "?tonight"`));
    await shell.waitForSelector("#rail a[data-page=tonight][aria-current]");
    await shell.screenshot({ path: join(OUT, "folded.png") });
    await shell.click("#rail-search");
    await until("the search box", () => shell.evaluate(() => document.activeElement?.id === "q" && !document.body.classList.contains("folded")));
  });
  await step("the records a map has had", async () => {
    await shell.fill("#q", "surf_surreal");
    await shell.press("#q", "Enter");
    await until("the map's page", () => page(`!!document.querySelector(".app-records")`));
    // (the site's line about the map on ksf, once: the app only adds its guess under it)
    await until("my time on ksf", () => page(`document.querySelectorAll(".mp-ksf").length === 1 && /ksf ↗/.test(document.querySelector(".mp-ksf").textContent)`));
    await page(`(() => { const form = document.querySelector(".whatif"); form.querySelector("input").value = "1:00.5"; form.requestSubmit(); })()`);
    await until("what a time would get", () => page(`document.querySelectorAll(".whatif ~ .lib-list b").length > 1`), 90000);
    if (/NaN|undefined|null|couldn't/.test(await page(`document.querySelector(".whatif ~ .lib-list").innerText`))) throw new Error("what if didn't work");
    await page(`document.querySelector(".app-records").scrollIntoView()`);
    await until("the records", () => page(`document.querySelectorAll(".app-records li").length > 2 && !!document.querySelector(".app-records .run-chart")`), 120000); // (my ranks can have used up Momentum's minute)
    await shoot("records");
  });
  await step("a 3D replay, from the search box", async () => {
    await shell.fill("#q", "surreal wr");
    await shell.press("#q", "Enter");
    await until("the replay's address", () => page(`location.pathname === "/replay/surf_surreal_wr"`));
    await until("the 3D view", () => page(`!!document.querySelector(".r3-stage canvas") && !document.querySelector(".rv-play").disabled`), 120000);
    await until("it in the recent list", () => shell.locator("#recent-list a").count().then((n) => n === 1));
    await shoot("replay");
    await shell.click("#recent-clear");
    await until("the recent list empty", () => shell.locator("#recent").isHidden());
  });
  await step("the analyzer's map box lists the maps", async () => {
    await page(`location.assign("/replayanalyzer")`);
    await until("the analyzer", () => page(`location.pathname === "/replayanalyzer" && !!document.getElementById("player-maps")`));
    await until("surf_mesa in the list", () => page(`(() => {
      const box = document.getElementById("player-url");
      box.value = "mesa";
      box.focus();
      box.dispatchEvent(new Event("input", { bubbles: true }));
      return document.querySelector("#player-maps:not([hidden]) li")?.textContent === "surf_mesa";
    })()`));
    await shoot("analyzer");
  });
  await step("a replay file from this computer", async () => {
    const run = await app.evaluate(async ({ net }, url) => Buffer.from(await (await net.fetch(url)).arrayBuffer()).toString("base64"), `https://cdn.momentum-mod.org/runs/${HASH}`);
    const file = join(data, "my run.mtv");
    writeFileSync(file, Buffer.from(run, "base64"));
    // (what a double click on it does)
    await app.evaluate(({ app }, path) => void app.emit("second-instance", {}, ["surf", path]), file);
    await until("its page", () => page(`location.pathname + location.search === "/replay/surf_surreal?run=${HASH}"`));
    await until("the 3D view", () => page(`!!document.querySelector(".r3-stage canvas") && !document.querySelector(".rv-play").disabled`), 120000);
    await shoot("file");
  });
  await step("the link of the button on Momentum's website", async () => {
    await nav("maps");
    await until("the maps", () => page(`location.pathname === "/surf/maps"`));
    await app.evaluate(({ app }, link) => void app.emit("second-instance", {}, ["surf", link]), `surfapp://run/${HASH}`);
    await until("its page", () => page(`location.pathname + location.search === "/replay/surf_surreal?run=${HASH}"`));
    // (installed on Windows, the app says by itself that they're its links)
    if (built && process.platform === "win32" && !(await app.evaluate(({ app }) => app.isDefaultProtocolClient("surfapp")))) throw new Error("windows doesn't know the app opens them");
  });
  await step("the replays in the game's folder, a recap and a clip of its worst stage", async () => {
    writeFileSync(join(game, "momtv", "one.mtv"), readFileSync(join(data, "my run.mtv")));
    await nav("replays");
    await until("the run", () => page(`document.querySelector(".lib-map")?.textContent === "surf_surreal"`));
    // (somebody else's when it isn't the owner's: those have no recap)
    if (!(await page(`document.querySelectorAll(".lib-do .more").length > 1`))) return;
    await page(`document.querySelectorAll(".lib-do .more")[1].click()`);
    await until("its recap", () => page(`document.querySelectorAll(".lib-table tbody tr").length > 1`), 120000); // (my ranks can have used up Momentum's minute)
    await shoot("recap");
    if (!(await page(`document.querySelectorAll("#recap .mm-vs-go").length > 1`))) return;
    await page(`document.querySelector("#recap .mm-vs-go").click()`);
    await until("the loop, with its clip button", () => page(`document.querySelector(".app-clip")?.hidden === false`), 120000);
  });
  await step("my replays from momentum mod, and my stats from before 1.0", async () => {
    const post = (path, what) => page(`fetch("/__app/${path}", { method: "POST", body: ${JSON.stringify(JSON.stringify(what))} }).then((r) => r.json())`);
    await nav("replays");
    await until("the button", () => page(`!!document.querySelector("#grab .mm-vs-go:not([disabled])")`));
    await page(`(document.querySelector("#grab-part").open = true, document.querySelector("#grab .mm-vs-go").click())`);
    await until("a few replays", async () => (await post("grab", {})).have > 10, 120000);
    await post("grab", { stop: true });
    await until("it stopped", async () => !(await post("grab", {})).busy);
    const { have } = await post("grab", {});
    if (!(readdirSync(join(game, "momtv")).filter((f) => /^[0-9a-f]{40}\.mtv$/.test(f)).length > 5)) throw new Error("they aren't in the game's folder");
    await until("them in the list", async () => (await post("replays", {})).runs.filter((r) => r.mine).length >= have);
    await until("their rows", () => page(`document.querySelectorAll("#lib-list li").length > 10`));
    await shoot("downloaded");
    await nav("before");
    await until("the button", () => page(`!!document.querySelector("#before-do .mm-vs-go:not([disabled])")`));
    await page(`document.querySelector("#before-do .mm-vs-go").click()`);
    await until("the backup", () => page(`document.querySelectorAll("#before-maps li").length > 10 && document.querySelectorAll("#before-do button:not([disabled])").length === 3`), 240000).catch(async (err) => {
      throw new Error(`${err.message}. the page says: ${await page(`document.querySelector("#before-say").textContent`)}`);
    }); // (my ranks are being worked out too, in the same minute of Momentum's)
    await shoot("before");
    const { list } = await post("before", {});
    if (list.length !== 1 || !(list[0].runs > 100)) throw new Error(`the backup is ${JSON.stringify(list)}`);
    // its points in momentum v2, and one from a file (an old one, without those)
    const points = () => page(`document.querySelector(".before-points").textContent`), one = await points();
    await page(`document.querySelector(".before-points button").click()`);
    if (!/momentum v2/.test(await points()) || (await points()) === one) throw new Error(`the points are still ${await points()}`);
    const old = JSON.parse(readFileSync(join(data, "before 1.0", list[0].name), "utf8")), file = join(data, "momentum stats 2026-12-25.json");
    delete old.points.mm2;
    for (const m of old.maps) delete m.points?.mm2;
    writeFileSync(file, JSON.stringify({ ...old, made: Date.UTC(2026, 11, 25, 20), updated: Date.UTC(2026, 11, 25, 20) }));
    await app.evaluate(({ dialog }, path) => void (dialog.showOpenDialog = async () => ({ filePaths: [path] })), file);
    const load = `[...document.querySelectorAll("#before-do button")].find((b) => b.textContent === "load a backup").click()`;
    await page(load);
    await until("the loaded one", () => page(`document.querySelectorAll("#before-which button").length === 2 && /^\\[12\\/25/.test(document.querySelector("#before-which [aria-pressed=true]").textContent) && document.querySelector(".before-points dd").textContent.startsWith("≈")`));
    await shoot("before-loaded");
    await page(load);
    await until("it's there already", () => page(`/already/.test(document.querySelector("#before-say").textContent) && document.querySelectorAll("#before-which button").length === 2`));
    // the two next to each other, and one with me right now
    const against = (value) => page(`(() => { const s = document.querySelector("#before-with"); s.value = ${JSON.stringify(value)}; s.dispatchEvent(new Event("change")); })()`), said = () => page(`document.querySelector("#before-vs").innerText`);
    for (const value of [list[0].name, "now"]) {
      await against(value);
      await until(`compared with ${value}`, () => page(`!!document.querySelector("#before-vs .before-points")`), 240000);
      if (!/nothing changed|new run/.test(await said()) || /NaN|undefined|null/.test(await said())) throw new Error(await said());
      await shoot(value === "now" ? "before-now" : "before-vs");
      await against("");
    }
    // (the wipe: all but a few of the runs are gone, and they're new ones)
    writeFileSync(file, JSON.stringify({ ...old, made: Date.UTC(2026, 11, 26), updated: Date.now() + 1000, maps: old.maps.slice(0, 40).map((m, i) => ({ ...m, time: m.time * (i % 2 ? 0.99 : 1.02) })), runs: old.runs.slice(0, 60).map((r) => [r[0] + 1e9, ...r.slice(1)]) }));
    await page(load);
    await until("the one from after the wipe", () => page(`document.querySelectorAll("#before-which button").length === 3`));
    await against(list[0].name);
    await until("old me against new me", async () => /20 of your \d+ old pbs/.test(await said()));
    await shoot("before-wiped");
    await against("");
    await page(`document.querySelector("#before-picture summary").click()`);
    await until("the picture", () => page(`!!document.querySelector("#before-picture canvas")`));
    writeFileSync(join(OUT, "before-picture.png"), Buffer.from((await page(`document.querySelector("#before-picture canvas").toDataURL()`)).split(",")[1], "base64"));
    await page(`document.querySelector(".before-points button").click()`);
  });
  await step("milestones, the bonus hunter and a challenge", async () => {
    const fine = async (name) => {
      const said = await page(`document.querySelector("main").innerText`);
      if (/NaN|undefined|null|couldn't/.test(said)) throw new Error(said.slice(0, 500));
      await shoot(name);
    };
    await nav("milestones");
    await until("the milestones", () => page(`document.querySelectorAll("#miles li").length > 10 && !/looking/.test(document.querySelector("#miles-note").textContent)`), 120000);
    await fine("milestones");
    await nav("hunter");
    await until("the bonuses", () => page(`document.querySelectorAll("#hunt li").length > 10 && !/looking|couldn't/.test(document.querySelector("#hunt-note").textContent)`), 240000);
    await fine("hunter");
    await nav("challenge");
    await until("the page", () => page(`document.querySelectorAll("#chal-level button").length === 3`));
    // (a name several players have: the first of them)
    await page(`(document.querySelector("#chal-q").value = "bob", document.querySelector("#chal-form").requestSubmit())`);
    await until("somebody called that", () => page(`(() => { const b = document.querySelector("#chal .lib-actions .mm-vs-go"); if (!b) return false; if (!document.querySelector("#chal-who [aria-pressed=true]")) b.click(); return true; })()`), 120000);
    await until("the three maps", () => page(`document.querySelectorAll("#chal .lib-list li").length === 3`), 120000);
    await fine("challenge");
    await page(`[...document.querySelectorAll("#chal .more")].find((b) => /weeks/.test(b.textContent)).click()`);
    await until("the weeks before", () => page(`document.querySelectorAll("#chal details").length === 4`), 120000);
  });
  await step("tonight", async () => {
    await nav("tonight");
    await until("the page", () => page(`!!document.getElementById("list-new") && !/adding/.test(document.getElementById("session-note").textContent)`));
    await page(`document.getElementById("list-new").click()`);
    await until("a list", () => page(`document.querySelectorAll("#list li").length > 0`), 150000); // (right after a first start: Momentum's minute can be used up twice over)
    for (const [i, game] of [[1, "momentum mod"], [2, "ksf"]]) {
      await page(`document.querySelectorAll("#list-from button")[${i}].click()`);
      await until(`a list for ${game}`, () => page(`!document.getElementById("list-new").disabled && [...document.querySelectorAll("#list small")].length > 0 && [...document.querySelectorAll("#list small")].every((x) => x.textContent.endsWith("· ${game}"))`));
    }
    await shoot("tonight");
  });
  await step("practice, best times, the diary, my year, servers and rivals", async () => {
    const open = async (name, css, what) => {
      await nav(name);
      await until(what, () => page(`document.querySelectorAll(${JSON.stringify(css)}).length > 0`));
      await shoot(name);
    };
    await open("faster", "#practice-note:not(:empty)", "get faster");
    // (the runs in the folder are the owner's: what they'd be worth and the records' starts are looked up)
    await until("the starts looked at", () => page(`/\\S/.test(document.getElementById("starts-note").textContent) && !/to go…/.test(document.getElementById("best-note").textContent + document.getElementById("starts-note").textContent)`), 180000); // (in the background: this opens every page in a row, so Momentum's minute is used up)
    if (/NaN|undefined|couldn't/.test(await page(`document.getElementById("starts").innerText + document.getElementById("starts-note").textContent + document.getElementById("bests").innerText`))) throw new Error("the starts or best times didn't work");
    // (looked at in the background: a run that can't be read would never get done)
    await until("the runs looked at", () => page(`fetch("/__app/faster").then((r) => r.json()).then((d) => d.study.left === 0)`), 120000);
    await open("diary", "#diary-maps li", "the diary's maps");
    await page(`document.querySelector("#diary-maps a").click()`);
    await until("a map's notes", () => page(`!!document.querySelector(".diary-text")`));
    await page(`(() => { const t = document.querySelector(".diary-text"); t.value = "from the smoke test"; t.dispatchEvent(new Event("input")); })()`);
    await until("the note kept", () => page(`document.querySelector(".diary-text + .lib-say").textContent === "saved"`));
    await shoot("diary-map");
    await open("year", ".year-days", "the calendar");
    await sums("year");
    await open("ksf-servers", "#servers li", "the servers");
    await until("the maps to do there", () => page(`/\\S/.test(document.getElementById("todo-note").textContent)`), 120000);
    if (/NaN|undefined|null/.test(await page(`document.querySelector("main").innerText`))) throw new Error("the times from momentum didn't work");
    await shoot("ksf-servers-todo");
    await open("rivals", "#rivals-who button", "who I follow");
    await page(`document.querySelector("#rivals-who button").click()`);
    await until("the maps we've both finished", () => page(`/in common/.test(document.getElementById("rivals-note").textContent)`), 90000);
    if (/object/.test(await page(`document.getElementById("rivals").textContent`))) throw new Error("the times aren't times");
    await shoot("rivals");
  });
  await step("my level on both games, and watching a map", async () => {
    await nav("level");
    await until("its page", () => page(`document.readyState === "complete" && location.search === "?my-level" && document.querySelectorAll("#level-game button").length === 2`));
    for (const game of [0, 1]) {
      await page(`document.querySelectorAll("#level-game button")[${game}].click()`);
      // (what I'm good at doesn't wait for the times to go for, and those don't stay on "looking up")
      await until("what I'm good at", () => page(`document.querySelectorAll("#level li").length > 0`), 60000);
      await until("my level", () => page(`/^(?!.*looking up)./.test(document.getElementById("old-note").textContent)`), 120000);
      const said = await page(`document.querySelector("main").innerText`);
      if (/NaN|undefined|null|couldn't/.test(said)) throw new Error(said.slice(0, 500));
      await shoot(`level-${game ? "ksf" : "momentum"}`);
    }
    await nav("lists");
    await until("the box", () => page(`document.readyState === "complete" && location.search === "?map-lists" && document.getElementById("watch-note").textContent !== ""`));
    await page(`(() => { const box = document.getElementById("watch-map"); box.value = "mesa"; box.form.requestSubmit(); })()`);
    await until("a map that's watched", () => page(`/surf_mesa/.test(document.getElementById("watch").textContent)`));
    await until("its records learned", async () => JSON.parse(readFileSync(join(data, "settings.json"), "utf8")).told?.records?.momentum?.surf_mesa?.time > 0, 120000);
  });
  await step("my week, and tonight with somebody I follow", async () => {
    await nav("week");
    await until("my week", () => page(`document.readyState === "complete" && location.search === "?my-week" && document.querySelectorAll("#week p, #week dl").length > 0`), 120000);
    const said = await page(`document.querySelector("main").innerText`);
    if (/NaN|undefined|null|couldn't add/.test(said)) throw new Error(said.slice(0, 500));
    await shoot("week");
    await sums("week");
    await nav("tonight");
    await until("who I follow", () => page(`document.readyState === "complete" && location.search === "?tonight" && document.querySelectorAll("#list-with button").length > 1`));
    await page(`document.querySelectorAll("#list-with button")[1].click()`);
    await until("maps for two", () => page(`!document.getElementById("list-new").disabled && [...document.querySelectorAll("#list small")].some((x) => /neither you nor|ahead of/.test(x.textContent))`), 90000);
    await shoot("tonight-two");
  });
  await step("the points plan on both games, places at risk and my own lists", async () => {
    await nav("points");
    const planned = () => until("a plan", () => page(`document.getElementById("plan-note").textContent !== "" && !/^looking/.test(document.getElementById("plan-note").textContent)`), 120000);
    await planned();
    for (const game of [0, 1]) {
      await page(`document.querySelectorAll("#plan-game button")[${game}].click()`);
      await planned();
      const said = await page(`document.getElementById("plan-note").textContent`);
      // (with nothing kept yet, the ranks can still be on their way)
      if (/NaN|undefined/.test(said) || (/couldn't/.test(said) && !/still being worked out/.test(said))) throw new Error(said);
      // (my times on the other game: the owner has some on both)
      const other = await page(`document.getElementById("other").hidden ? "" : document.getElementById("other").innerText`);
      if (/NaN|undefined|null|couldn't/.test(other)) throw new Error(other);
      await shoot(`points-${game ? "ksf" : "momentum"}`);
    }
    // (pressed again with the same number: it looks again)
    await page(`document.getElementById("plan-form").requestSubmit()`);
    await until("it looks again", () => page(`document.querySelector("#plan-form button").textContent === "looking again…"`), 5000);
    await until("the new plan", () => page(`document.querySelector("#plan-form button").textContent === "make a plan" && !/couldn't look/.test(document.getElementById("plan-note").textContent)`), 120000);
    await nav("risk");
    await until("who's behind me", () => page(`document.getElementById("risk-note").textContent !== "" && !/^looking/.test(document.getElementById("risk-note").textContent)`), 120000);
    if (/couldn't look/.test(await page(`document.getElementById("risk-note").textContent`))) throw new Error("places at risk didn't work");
    await until("my groups", () => page(`/^(?:how many people|no maps in a group)/.test(document.getElementById("groups-note").textContent)`));
    if (/NaN|undefined|null/.test(await page(`document.getElementById("groups").innerText`))) throw new Error("the groups at risk don't add up");
    await shoot("risk");
    await nav("lists");
    await until("the lists", () => page(`document.getElementById("lists-note").textContent !== ""`));
    await page(`(() => { document.getElementById("lists-name").value = "to learn"; document.getElementById("lists-new").requestSubmit(); })()`);
    await until("a list", () => page(`!!document.querySelector(".map-list-add input")`));
    await page(`(() => { const box = document.querySelector(".map-list-add input"); box.value = "mesa surf_surreal"; box.form.requestSubmit(); })()`);
    await until("its maps", () => page(`document.querySelectorAll(".map-list li").length === 2`));
    await shoot("lists");
  });
  await step("the map of the day, the tier planner, time played and the notifications", async () => {
    const look = async (name, ready) => {
      await nav(name);
      await until(name, () => page(`document.readyState === "complete" && ${ready}`), 120000);
      const said = await page(`document.querySelector("main").innerText`);
      if (/NaN|undefined|null|couldn't/.test(said)) throw new Error(said.slice(0, 500));
      await shoot(name);
    };
    await look("day", `document.querySelectorAll("#day li").length > 0 && !/looking/.test(document.getElementById("day").textContent)`);
    await shell.click("#settings");
    await shell.click("#tab-general"); // (a step before this one was on another part)
    if ((await shell.inputValue("#day-zone")) !== "UTC") throw new Error("the day doesn't start in UTC as it comes");
    await shell.locator("#day-zone").scrollIntoViewIfNeeded();
    await shell.screenshot({ path: join(OUT, "day-zone.png") });
    for (const zone of ["Pacific/Auckland", "America/Los_Angeles", "UTC"]) {
      const day = new Date().toLocaleDateString("en-US", { timeZone: zone, weekday: "short", month: "short", day: "numeric" }).toLowerCase();
      await shell.selectOption("#day-zone", zone);
      await until(`the day in ${zone}`, () => page(`document.getElementById("day-note").textContent.startsWith(${JSON.stringify(day)})`));
    }
    await look("tiers", `document.querySelectorAll(".tier").length > 5`);
    await page(`[...document.querySelectorAll(".tier:not([open]) summary")].at(-1).click()`);
    await until("a tier's maps", () => page(`document.querySelectorAll(".tier[open]").length > 1`));
    await look("played", `document.querySelectorAll("#played-maps li").length > 0 || /nothing yet/.test(document.getElementById("played-note").textContent)`);
    await look("notices", `location.search === "?notifications" && !/looking/.test(document.getElementById("notices-note").textContent)`);
    await shell.click("#settings");
    await shell.click("#tab-notifications");
    if ((await shell.inputValue("#keep-notices")) !== "200") throw new Error("200 notifications aren't what's kept as it comes");
    await shell.selectOption("#keep-notices", "1000");
    await until("a thousand kept", () => page(`fetch("/__app/notices", { headers: { "x-app-page": "1" } }).then((r) => r.json()).then((d) => d.keeps === 1000)`));
  });
  await step("a random map, a warm-up, a target for the week, and stars on a map", async () => {
    await nav("tonight");
    await until("the warm-up", () => page(`location.search === "?tonight" && !!document.querySelector("#warmup p")`));
    await page(`document.querySelector("#random button").click()`);
    await until("a random map", () => page(`!!document.querySelector(".ton-random .lib-map")`));
    await nav("week");
    await until("the target", () => page(`!!document.querySelector(".week-target .more")`), 120000);
    await page(`document.querySelector(".week-target .more").click()`);
    await page(`(() => { const f = document.querySelector(".week-target form"); f.querySelector("input").value = 12; f.requestSubmit(); })()`);
    await until("how far", () => page(`/of 12 new pbs/.test(document.querySelector(".week-target").textContent)`));
    await page(`location.assign("/surf?diary&map=surf_mesa")`).catch(() => {});
    await until("the stars", () => page(`!!document.querySelector(".diary-star")`));
    await page(`document.querySelectorAll(".diary-star")[3].click()`);
    await until("four of them", () => page(`document.querySelector(".diary-rate").textContent === "★★★★☆"`));
  });
  await step("the second screen, in its window and for OBS", async () => {
    await shell.click("#second");
    const second = await until("its window", async () => app.windows().find((w) => w.url().includes("second-screen")));
    await until("what's on it", () => second.evaluate(`!!document.querySelector("section, .quiet") && !/looking/.test(document.body.textContent)`)).catch(async (err) => {
      throw new Error(`${err.message}. it says: ${await second.evaluate("document.body.innerText").catch((e) => e.message)}`);
    });
    await second.screenshot({ path: join(OUT, "screen.png") });
    await second.close();
    await shell.click("#settings");
    await shell.click("#tab-screen");
    // (its keys: an F key nobody else has, and none again)
    await shell.click("#keys-set");
    await shell.press("#keys-set", "Shift+F11");
    await shell.waitForFunction(() => document.getElementById("keys-set").textContent === "shift+f11");
    if (!(await app.evaluate(({ globalShortcut }) => globalShortcut.isRegistered("Shift+F11")))) throw new Error(`the keys don't work: ${await shell.textContent("#keys-say")}`);
    await shell.click("#keys-off");
    await shell.waitForSelector("#keys-off", { state: "hidden" });
    await shell.click("#overlay");
    await shell.waitForSelector("#overlay-at:not([hidden])");
    const url = await shell.textContent("#overlay-url"), said = await (await fetch(`${url}__app/screen`)).json();
    if (!said.at) throw new Error("the page for OBS says nothing");
    await shell.click('[data-obs="session"]');
    await until("how it looks there", async () => (await (await fetch(`${url}__app/screen`)).json()).look.hide.includes("session"));
    await shell.click("#overlay");
    await shell.waitForFunction(() => document.getElementById("overlay-at").hidden);
    if (await fetch(url).then(() => true, () => false)) throw new Error("it's still there after it was turned off");
  });
  await step("a backup, and back", async () => {
    const file = join(data, "backup.json");
    await app.evaluate(({ dialog }, file) => {
      dialog.showSaveDialog = async () => ({ filePath: file });
      dialog.showOpenDialog = async () => ({ filePaths: [file] });
      dialog.showMessageBox = async () => ({ response: 0 });
    }, file);
    await shell.click("#tab-general");
    await shell.click("#backup");
    await shell.waitForFunction(() => /^saved/.test(document.getElementById("backup-say").textContent));
    const d = JSON.parse(readFileSync(file, "utf8"));
    if (!/600/.test(d.page["surf-goals"]) || !Object.values(d.settings.notes).some((n) => n.text === "from the smoke test") || !d.settings.following.length || !d.settings.tags.surf_mesa || !d.page["app-week-target"]) throw new Error("something isn't in the backup");
    const [map] = Object.keys(d.settings.notes);
    d.settings.notes[map].text = "from the backup";
    writeFileSync(file, JSON.stringify(d));
    await shell.click("#restore");
    await until("the note from the backup", () => page(`fetch("/__app/diary", { method: "POST", body: JSON.stringify({ map: ${JSON.stringify(map)}, note: null }) }).then((r) => r.json()).then((d) => d.note === "from the backup")`));
  });
  await step("a ksf map momentum doesn't have, ported from the list", async () => {
    await nav("ksf-maps");
    await until("the list", () => page(`!!document.querySelector("#surf-ksf-maps .mb-list .app-port")`), 120000);
    await page(`(() => { const q = document.querySelector("#surf-ksf-maps input"); q.value = "surf_devs_ksf"; q.dispatchEvent(new Event("input", { bubbles: true })); })()`);
    await until("one map", () => page(`document.querySelectorAll("#surf-ksf-maps .mb-list .surf-item").length === 1 && !!document.querySelector("#surf-ksf-maps .mb-list .app-port")`));
    await page(`[...document.querySelectorAll("#surf-ksf-maps .mb-list .surf-item *")].findLast((x) => /^groups/.test(x.textContent)).click()`);
    await until("where g6 starts", () => page(`/g6over \\d/.test(document.querySelector(".mm-times .gt")?.textContent)`));
    await shoot("ksf-maps-port");
    // (the map itself opens here, not in the browser)
    await page(`document.querySelector("#surf-ksf-maps .mb-list .surf-row").click()`);
    await until("its page", () => page(`location.search === "?ksf-map=surf_devs_ksf" && document.querySelectorAll("#km-top li").length === 10 && !!document.querySelector("#km-do .mm-vs-go")`));
    if (/NaN|undefined|null|couldn't/.test(await page(`document.querySelector("main").innerText`))) throw new Error("the map's page didn't work");
    await shoot("ksf-map");
    await page(`document.querySelector("#km-do .mm-vs-go").click()`);
    await until("it in the game", () => page(`location.pathname === "/port" && document.getElementById("app-in")?.hidden === false`), 120000);
    if (readFileSync(join(game, "maps/surf_devs_ksf.bsp")).toString("latin1", 0, 4) !== "VBSP") throw new Error("the map in the game isn't one");
    await shoot("port-from-list");
  });
  await step("a ksf map, straight into momentum mod", async () => {
    await nav("port");
    await until("surfport", () => page(`location.pathname === "/port" && !!document.getElementById("app-put")`));
    // (the ones the mirror's list of ksf's maps doesn't have are in it too)
    const gone = await page(`Promise.all([fetch("https://main.fastdl.me/maps_ksfthings.html.csv").then((r) => r.text()), fetch("/api/surf?ksf-maps=all").then((r) => r.json())]).then(([list, d]) => { const had = new Set(list.split("\\n").map((l) => l.split(",")[0])); return ["surf_ambiguous", "surf_board_this_fix", "surf_tormentor", ...(d.maps.length > 900 ? [] : ["(ksf's maps)"])].filter((m) => !had.has(m)); })`);
    if (gone.length) throw new Error(`surfport can't find ${gone.join(", ")}`);
    await page(`document.querySelector('[data-map="surf_beginner"]').click()`);
    await until("the finished map", () => page(`!document.getElementById("result").hidden && document.getElementById("download").href.startsWith("blob:")`), 120000);
    await until("it in the game", () => page(`!document.getElementById("app-in").hidden`));
    await shoot("port");
    if (readFileSync(join(game, "maps/surf_beginner.bsp")).toString("latin1", 0, 4) !== "VBSP") throw new Error("the map in the game isn't one");
    const zones = join(game, "maps/zones/local/surf_beginner.json");
    JSON.parse(readFileSync(zones, "utf8"));
    // (once more: it's the same one, though its zones were made again)
    await page(`document.getElementById("search").requestSubmit()`);
    await until("it made again", () => page(`!document.getElementById("result").hidden && document.querySelector(".install strong").textContent === "momentum mod already has this map" && !document.getElementById("app-in").hidden`), 120000);
    // (it's looked at for a newer version, and it's the newest)
    await until("the ported map", () => page(`/2 ported maps/.test(document.querySelector(".app-ported p").textContent)`));
    const rows = await page(`[...document.querySelectorAll("#ported-list .lib-map")].map((x) => x.textContent).sort().join()`);
    if (rows !== "surf_beginner,surf_devs_ksf") throw new Error(`the maps I ported are "${rows}"`);
    await page(`document.getElementById("ported-again").click()`);
    await until("a look for a newer one", () => page(`/up to date/.test(document.querySelector(".app-ported p").textContent)`));
  });
  await step("hidden for a while its page is put away, and comes back where it was", async () => {
    const pages = () => app.evaluate(({ webContents }) => webContents.getAllWebContents().filter((w) => w.getURL().startsWith("https://")).length);
    const window = (what) => app.evaluate(({ BrowserWindow }, what) => BrowserWindow.getAllWindows()[0][what](), what);
    await nav("ksf-maps");
    await until("the maps", () => page(`location.pathname === "/surf/ksf-maps" && document.documentElement.scrollHeight > innerHeight + 1500`));
    // (the buttons in its rows come in after them, and move them)
    const ports = () => page(`document.querySelectorAll("#surf-ksf-maps .app-port").length`), row = () => page(`[...document.querySelectorAll("#surf-ksf-maps .surf-item")].find((x) => x.getBoundingClientRect().bottom > 0).querySelector(".surf-map").textContent`);
    const had = await until("the buttons in its rows", ports);
    await page(`scrollTo({ top: 1200, behavior: "instant" })`);
    const top = await row();
    await app.evaluate(() => void (process.env.SURF_REST = "2"));
    await window("hide");
    await until("no page", async () => (await pages()) === 0, 20000);
    await app.evaluate(() => void delete process.env.SURF_REST);
    await window("show");
    await until("the page, as far down as it was", () => page(`location.pathname === "/surf/ksf-maps" && Math.abs(scrollY - 1200) < 2`), 20000);
    // (and it stays there)
    await until("the buttons in its rows again", async () => (await ports()) === had, 20000);
    await new Promise((r) => setTimeout(r, 500));
    const y = await page(`scrollY`), now = await row();
    if (Math.abs(y - 1200) >= 2 || now !== top) throw new Error(`it's at ${y} (${now}) now, not at 1200 (${top})`);
    await page(`history.back()`);
    await until("the page before it", () => page(`location.pathname !== "/surf/ksf-maps"`));
  });
  await step("the settings", async () => {
    await shell.click("#settings");
    await shell.waitForFunction(() => /surf \d/.test(document.getElementById("about").textContent));
    await shell.screenshot({ path: join(OUT, "settings.png") });
    await shell.click("#news-open");
    await shell.waitForFunction(() => document.querySelectorAll("#news-list section li").length > 0);
    await shell.screenshot({ path: join(OUT, "news.png") });
    await shell.click("#news-done");
  });
  await step("replays and maps deleted, now and once a replay is closed", async () => {
    const kept = () => readdirSync(join(data, "surf", "files"), { recursive: true }).filter((f) => /^(?:maps|replays)\b.*\.\w+$/.test(f)).length;
    if (!kept()) throw new Error("nothing was kept to delete");
    await nav("maps"); // (not with a replay open: then they stay until it's closed)
    await until("the maps", () => page(`location.pathname === "/surf/maps"`));
    await shell.click("#settings");
    await shell.selectOption("#keep-files", "no");
    await until("the kept ones deleted", async () => !kept());
    await shell.locator("#keep-files").scrollIntoViewIfNeeded();
    await shell.screenshot({ path: join(OUT, "keep-files.png") });
    await shell.fill("#q", "surreal wr");
    await shell.press("#q", "Enter");
    await until("the 3D view", () => page(`location.pathname === "/replay/surf_surreal_wr" && !!document.querySelector(".r3-stage canvas") && !document.querySelector(".rv-play").disabled`), 120000);
    await new Promise((r) => setTimeout(r, 4000));
    if (!kept()) throw new Error("they were deleted with the replay still open");
    await nav("maps");
    await until("them deleted", async () => !kept(), 90000);
  });
  await step("closed, it stays by the clock, and opens again", async () => {
    const windows = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
    await until("no window", async () => (await windows()) === 0);
    await app.evaluate(({ app }) => void app.emit("second-instance", {}, ["surf"]));
    await until("the window", async () => (await windows()) === 1);
  });
} catch (err) {
  failed = err;
  await shoot("failed").catch(() => {});
  // (what the page says: the picture takes a download)
  const said = await page(`location.pathname + location.search + "\\n" + document.querySelector("main")?.innerText`).catch(() => "");
  console.error(`the page then: ${String(said).slice(0, 1200)}`);
}
await app.close().catch(() => {});
rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
if (failed) {
  console.error(`✗ ${failed.message}`);
  process.exit(1);
}
console.log(`all good in ${((Date.now() - started) / 1000).toFixed(0)} s`);
