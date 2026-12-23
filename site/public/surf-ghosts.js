const COLOURS = ["#89caff", "#ff92c8", "#adf08a", "#c6a2ff", "#ff9568"];
export const packLimit = (phone) => phone ? 2 : 5;
export function estimate(seconds2, rate = 66) {
  const kb = Math.max(1, Math.ceil((seconds2 + 2) * (rate || 66) * 34 / 1024));
  return kb < 1024 ? "~" + kb + " KB" : "~" + (kb / 1024).toFixed(1) + " MB";
}
function seconds(clock) {
  return String(clock || "").split(":").reduce((t, n) => t * 60 + Number(n), 0);
}
export function createPack(page, hud, { source, el, setText, phone, move, match, makeModel, freeModel, redraw, sample, gapWith }) {
  const limit = packLimit(phone);
  const choices = [], slots = /* @__PURE__ */ new Map(), hashes = /* @__PURE__ */ new Set();
  const summary = el("p", "r3-camera-help");
  const message = el("p", "r3-pack-message");
  message.setAttribute("role", "status");
  const clear = el("button", "r3-opt r3-nav", "Remove all");
  clear.type = "button";
  const help = el("p", "r3-camera-help", "Estimated downloads use run length, or this run’s length for PB and groups. A negative gap means that ghost got there first.");
  const score = el("div", "r3-pack-score");
  score.hidden = true;
  score.append(el("strong", "", "Standings · vs run"));
  hud.append(score);
  page.append(summary, message, clear);
  let runs = [], key = 0;
  let disposed = false, lastScore = -Infinity, dots = false, stableSince = 0;
  const estimateFor = (item) => estimate(item.seconds || move.runTime, Math.round(1 / move.interval));
  function refresh() {
    if (disposed) return;
    const next = [...slots.values()].map((slot) => slot.run).filter(Boolean);
    if (runs.length !== next.length || next.some((r, i) => runs[i] !== r)) {
      runs = next;
      key++;
    }
    if (runs.length <= 2) dots = false;
    stableSince = 0;
    lastScore = -Infinity;
    if (!runs.length) score.hidden = true;
    clear.disabled = !slots.size;
    summary.textContent = slots.size + " / " + limit + " selected" + (phone ? " · phone limit" : "") + " · tap again to remove";
    for (const item of choices) {
      const slot = slots.get(item.key);
      const hash = source.replayHash(item.entry?.replay);
      const reason = hash && (hash === source.hash ? "This run" : hash === source.wrHash ? "WR" : hashes.has(hash) ? "Added" : "");
      item.button.disabled = !slot && (!!reason || slots.size >= limit);
      item.button.setAttribute("aria-pressed", String(!!slot));
      item.button.style.color = slot?.colour || "";
      item.value.textContent = slot ? slot.run ? "Remove" : "Cancel" : reason || estimateFor(item);
      item.name.textContent = item.label + (slot && !slot.run ? " · loading…" : "");
    }
    redraw();
  }
  function remove(key2) {
    const slot = slots.get(key2);
    if (!slot) return;
    slots.delete(key2);
    if (slot.hash) {
      hashes.delete(slot.hash);
      source.release(slot.hash);
    }
    if (slot.run) {
      slot.run.tag.remove();
      slot.run.row.remove();
      freeModel(slot.run.model);
      slot.run = null;
    }
  }
  function reset() {
    for (const key2 of slots.keys()) remove(key2);
    message.textContent = "";
    refresh();
  }
  clear.addEventListener("click", reset);
  async function choose(item) {
    const key2 = item.key;
    message.textContent = "";
    if (slots.has(key2)) {
      remove(key2);
      return refresh();
    }
    if (disposed || slots.size >= limit) return;
    const colour = COLOURS.find((c) => ![...slots.values()].some((s) => s.colour === c));
    const slot = { colour };
    slots.set(key2, slot);
    refresh();
    const current = () => !disposed && slots.get(key2) === slot;
    try {
      const entry = item.entry || await source.compareLink(key2);
      if (!current()) return;
      const hash = source.replayHash(entry?.replay);
      if (!hash) throw new Error(entry?.error || "No replay available");
      if (hash === source.hash) throw new Error("This is the run you’re watching.");
      if (hash === source.wrHash) throw new Error("The WR is already in the viewer.");
      if (hashes.has(hash)) throw new Error("That ghost is already selected.");
      item.entry = entry;
      item.seconds = entry.seconds || seconds(entry.time);
      slot.hash = hash;
      hashes.add(hash);
      const result = await source.load(key2, entry);
      if (!current()) {
        if (!hashes.has(hash)) source.release(hash);
        return;
      }
      if (!result?.move) throw new Error(result?.error || "Movement unavailable");
      const gap = match(result.move, result.anchors);
      const name = result.name || item.label;
      const tag = el("div", "r3-tag r3-pack-tag", name);
      tag.style.color = tag.style.borderColor = colour;
      tag.hidden = true;
      const row = el("div", "r3-score-row");
      const value = el("b", "", "–");
      row.style.color = colour;
      row.append(el("span", "", name), value);
      slot.run = { hash, name, colour, move: result.move, gap, model: makeModel(colour), tag, row, value };
      score.append(row);
      hud.append(tag);
    } catch (e) {
      if (!current()) return;
      remove(key2);
      message.textContent = item.label + " · " + String(e.message || e).slice(0, 110);
    }
    if (!disposed) refresh();
  }
  function add(key2, label, entry) {
    const button = el("button", "r3-opt r3-nav r3-pick"), name = el("span", "", label), value = el("b", "r3-value");
    const item = { key: key2, label, entry, seconds: seconds(entry?.time), button, name, value };
    button.type = "button";
    button.append(name, value);
    button.addEventListener("click", () => choose(item));
    choices.push(item);
    page.append(button);
  }
  add("pb", "My PB");
  for (let i = 1; i <= 6; i++) add("g" + i, "G" + i);
  const boardHead = el("div", "r3-menu-head", "Leaderboard · loading…");
  page.append(boardHead);
  const retry = el("button", "r3-opt r3-nav", "Retry leaderboard");
  retry.type = "button";
  retry.addEventListener("click", board);
  async function board() {
    retry.remove();
    boardHead.textContent = "Leaderboard · loading…";
    try {
      const data = await source.board();
      if (disposed) return;
      if (!Array.isArray(data.entries)) throw new Error("No leaderboard");
      const top = data.entries.filter((r) => r.rank >= 1 && r.rank <= 5);
      boardHead.textContent = top.length ? "Leaderboard" : "No leaderboard times";
      for (const r of top) {
        const label = "#" + r.rank;
        const by = String(r.user?.alias || label);
        if (source.replayHash(r.replay)) add(label, label + " " + by, { replay: r.replay, time: r.time, by, label });
        else page.append(el("p", "r3-camera-help", label + " " + by + " · no replay"));
      }
      page.append(help);
      refresh();
    } catch {
      if (disposed) return;
      boardHead.textContent = "Leaderboard unavailable";
      page.append(retry, help);
    }
  }
  refresh();
  board();
  function lighten() {
    stableSince = 0;
    if (dots || runs.length <= 2) return false;
    dots = true;
    return true;
  }
  function steady(now) {
    if (!dots) return;
    if (!stableSince) stableSince = now;
    if (now - stableSince > 6e3) dots = false;
  }
  function draw(t, frameMs, mvp, eye, size, practice, showHud, renderModel) {
    if (score.hidden === showHud) score.hidden = !showHud;
    const update = showHud && (!Number.isFinite(frameMs) || frameMs - lastScore >= 100);
    if (update) lastScore = frameMs ?? -Infinity;
    for (let i = 0; i < runs.length; i++) {
      const r = runs[i];
      const gap = practice || update ? gapWith(t, r.gap, r.move) : null;
      if (update) {
        const d = gap == null ? null : -Number(gap.toFixed(2));
        r.delta = d ?? Infinity;
        setText(r.value, d == null ? "–" : (d < 0 ? "−" : d > 0 ? "+" : "") + Math.abs(d).toFixed(2));
      }
      const at = practice ? t - (gap ?? 0) : t;
      const pos = sample(r.move, at).pos;
      r.pos = pos;
      const x = pos[0], y = pos[1], z = pos[2] + 36;
      const w = mvp[3] * x + mvp[7] * y + mvp[11] * z + mvp[15];
      const nx = (mvp[0] * x + mvp[4] * y + mvp[8] * z + mvp[12]) / w;
      const ny = (mvp[1] * x + mvp[5] * y + mvp[9] * z + mvp[13]) / w;
      const visible = w > 0 && Math.abs(nx) < 1.1 && Math.abs(ny) < 1.1 && at >= 0 && at <= r.move.runTime;
      const dot = dots && i >= 2;
      const fade = visible ? Math.max(0, Math.min(1, (Math.hypot(x - eye[0], y - eye[1], z - eye[2]) - 54) / 115)) : 0;
      if (fade && !dot) renderModel(r.model, pos, fade, mvp);
      const hide = !fade || !showHud;
      if (r.tag.hidden !== hide) r.tag.hidden = hide;
      r.visible = !hide;
      if (dot !== r.dot) {
        r.dot = dot;
        r.tag.classList.toggle("r3-dot-only", dot);
      }
      if (hide) continue;
      const xPx = (nx * 0.5 + 0.5) * size[0];
      const yPx = (0.5 - ny * 0.5) * size[1];
      let yLabel = yPx - (dot ? 8 : Math.max(10, Math.abs(mvp[9]) * 24 * size[1] / w));
      for (let j = 0; j < i; j++) {
        const prev = runs[j];
        if (prev.visible && Math.abs(prev.x - xPx) < 94 && Math.abs(prev.y - yLabel) < 20) yLabel = prev.y - 20;
      }
      r.x = xPx;
      r.y = yLabel;
      if (dot) r.tag.style.setProperty("--drop", yPx - yLabel + "px");
      r.tag.style.transform = "translate(" + xPx.toFixed(1) + "px," + yLabel.toFixed(1) + "px) translate(-50%,-100%)";
      r.tag.style.opacity = fade;
    }
    if (update) {
      const sorted = runs.slice().sort((a, b) => a.delta - b.delta);
      sorted.forEach((r, i) => {
        if (r.rank !== i) {
          r.row.style.order = (r.rank = i) + 1;
        }
      });
    }
  }
  return { race(list) {
    for (const r of list) {
      add(r.replay, r.label, r);
      choose(choices.at(-1));
    }
  }, get runs() {
    return runs;
  }, get key() {
    return key;
  }, limit, draw, lighten, steady, has: (hash) => hashes.has(hash), destroy() {
    disposed = true;
    reset();
    runs.length = 0;
    score.remove();
  } };
}
