window.surfCards = (h) => {
  const { CARD_INK, KIND_WORDS, PTS_SYSTEMS, fmt, kindWord, ptsOf, shortDate, vsLabel, $ptsSys } = h;
  const CARD_W = 1200;
  const CARD_H = 630;
  const CARD_FONT = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  const cardFont = (size, weight = 700) => `${weight} ${size}px ${CARD_FONT}`;
  function cardPicture(srcs, ms = 5e3) {
    return new Promise((resolve) => {
      const list = [...srcs];
      const img = new Image();
      let done = false;
      const finish = (x) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        img.onload = img.onerror = null;
        resolve(x);
      };
      const timer = setTimeout(() => finish(null), ms);
      const next = () => list.length ? img.src = list.shift() : finish(null);
      img.crossOrigin = "anonymous";
      img.referrerPolicy = "no-referrer";
      img.decoding = "async";
      img.onload = () => {
        try {
          const t = document.createElement("canvas").getContext("2d");
          t.drawImage(img, 0, 0, 1, 1);
          t.getImageData(0, 0, 1, 1);
          finish(img.naturalWidth ? img : null);
        } catch {
          next();
        }
      };
      img.onerror = next;
      next();
    });
  }
  async function cardFonts(text) {
    try {
      await Promise.all([600, 700, 800].map((w) => document.fonts.load(cardFont(40, w), text || "surf")));
    } catch {
    }
    try {
      await document.fonts.ready;
    } catch {
    }
  }
  function cardRect(ctx, x, y, w, h2, r) {
    const q = Math.max(0, Math.min(r, w / 2, h2 / 2));
    ctx.beginPath();
    ctx.moveTo(x + q, y);
    ctx.arcTo(x + w, y, x + w, y + h2, q);
    ctx.arcTo(x + w, y + h2, x, y + h2, q);
    ctx.arcTo(x, y + h2, x, y, q);
    ctx.arcTo(x, y, x + w, y, q);
    ctx.closePath();
  }
  function cardFit(ctx, text, max, size, weight = 800, min = Math.ceil(size * 0.6)) {
    text = String(text ?? "");
    let s = size;
    ctx.font = cardFont(s, weight);
    while (s > min && ctx.measureText(text).width > max) ctx.font = cardFont(s = Math.max(min, s - 2), weight);
    if (ctx.measureText(text).width <= max) return text;
    const chars = [...text];
    while (chars.length > 1 && ctx.measureText(`${chars.join("")}…`).width > max) chars.pop();
    return `${chars.join("").trimEnd()}…`;
  }
  function cardChip(ctx, text, x, y, { size = 18, weight = 600, color = CARD_INK.muted, fill = "rgba(255, 255, 255, 0.07)", align = "left" } = {}) {
    ctx.font = cardFont(size, weight);
    const w = Math.ceil(ctx.measureText(text).width + size * 1.2);
    const h2 = Math.round(size * 1.8);
    const left = align === "right" ? x - w : x;
    ctx.fillStyle = fill;
    cardRect(ctx, left, y, w, h2, 8);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, left + size * 0.6, y + h2 / 2 + 1);
    ctx.textBaseline = "alphabetic";
    return w;
  }
  function cardHeading(ctx, text, x, y, size = 24, hashes = "##") {
    ctx.font = cardFont(size, 800);
    ctx.textAlign = "left";
    ctx.fillStyle = CARD_INK.faint;
    ctx.fillText(`${hashes} `, x, y);
    ctx.fillStyle = CARD_INK.muted;
    ctx.fillText(text, x + ctx.measureText(`${hashes} `).width, y);
  }
  function cardCanvas(accent = CARD_INK.pink, dots = 0.3) {
    const c = document.createElement("canvas");
    c.width = CARD_W;
    c.height = CARD_H;
    const ctx = c.getContext("2d");
    const bg = ctx.createLinearGradient(0, 0, 0, CARD_H);
    bg.addColorStop(0, "#2a2829");
    bg.addColorStop(1, "#131213");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    const glow = ctx.createRadialGradient(CARD_W * 0.8, 0, 0, CARD_W * 0.8, 0, CARD_W * 0.62);
    glow.addColorStop(0, `rgba(${accent}, 0.16)`);
    glow.addColorStop(1, `rgba(${accent}, 0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    const len = CARD_W * 0.866 + CARD_H * 0.5;
    ctx.fillStyle = CARD_INK.text;
    for (let y = 17; y < CARD_H; y += 34) {
      for (let x = 17; x < CARD_W; x += 34) {
        const t = ((x - CARD_W / 2) * 0.866 + (y - CARD_H / 2) * 0.5) / len + 0.5;
        const a = Math.min(1, Math.max(0, (t - 0.3) / 0.7)) * dots;
        if (a < 0.01) continue;
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(x, y, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.textBaseline = "alphabetic";
    return { c, ctx };
  }
  function cardSite(ctx) {
    ctx.font = cardFont(20, 600);
    ctx.textAlign = "left";
    ctx.fillStyle = CARD_INK.site;
    ctx.fillText("ibemeowing.xyz/surf", 60, CARD_H - 32);
  }
  async function compareCard({ v, kind, u, other, n, side }) {
    const left = other ? other.alias : "me";
    const right = u.alias;
    const close = [...v.maps || []].sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff)).slice(0, 3);
    const rows = side.slice(0, 5);
    const many = KIND_WORDS[kind][1];
    await cardFonts(`${left} ${right} ${close.map(vsLabel).join(" ")} ${rows.map((r) => r.label).join(" ")} 0123456789:.,+-–#%/ abcdefghijklmnopqrstuvwxyz·…`);
    const { c, ctx } = cardCanvas(CARD_INK.pink, 0.16);
    const X0 = 60;
    const X1 = CARD_W - 60;
    const pink = `rgb(${CARD_INK.pink})`;
    const blue = `rgb(${CARD_INK.blue})`;
    cardHeading(ctx, kind === "main" ? "head to head" : `head to head · ${many}`, X0, 70);
    ctx.font = cardFont(20, 600);
    ctx.textAlign = "right";
    ctx.fillStyle = CARD_INK.faint;
    ctx.fillText("surf · momentum mod", X1, 70);
    const nameW = (X1 - X0 - 110) / 2;
    ctx.textAlign = "left";
    ctx.fillStyle = pink;
    ctx.fillText(cardFit(ctx, left, nameW, 56, 800, 26), X0, 146);
    ctx.textAlign = "right";
    ctx.fillStyle = blue;
    ctx.fillText(cardFit(ctx, right, nameW, 56, 800, 26), X1, 146);
    ctx.textAlign = "center";
    ctx.font = cardFont(26, 700);
    ctx.fillStyle = CARD_INK.faint;
    ctx.fillText("vs", CARD_W / 2, 140);
    if (v.shared) {
      ctx.font = cardFont(88, 800);
      const a = fmt(v.ahead);
      const b = fmt(v.behind);
      const aw = ctx.measureText(a).width;
      const bw = ctx.measureText(b).width;
      ctx.textAlign = "left";
      ctx.fillStyle = pink;
      ctx.fillText(a, X0, 250);
      ctx.textAlign = "right";
      ctx.fillStyle = blue;
      ctx.fillText(b, X1, 250);
      const bx = X0 + aw + 32;
      const bwid = X1 - bw - 32 - bx;
      const by = 204;
      const bh = 18;
      ctx.save();
      cardRect(ctx, bx, by, bwid, bh, bh / 2);
      ctx.clip();
      ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
      ctx.fillRect(bx, by, bwid, bh);
      const segs = [[v.ahead, pink], [v.tied, "rgba(255, 255, 255, 0.3)"], [v.behind, blue]].filter(([k]) => k > 0);
      const total = segs.reduce((s, [k]) => s + k, 0) || 1;
      const room = bwid - 3 * (segs.length - 1);
      let x = bx;
      segs.forEach(([k, color], i) => {
        const w = i === segs.length - 1 ? Math.max(0, bx + bwid - x) : Math.max(4, room * k / total);
        ctx.fillStyle = color;
        ctx.fillRect(x, by, w, bh);
        x += w + 3;
      });
      ctx.restore();
      ctx.textAlign = "center";
      ctx.fillStyle = CARD_INK.soft;
      const note = `${fmt(v.shared)} ${kindWord(kind, v.shared)} ${other ? "both of them have" : "we've both"} finished${v.tied ? ` · ${fmt(v.tied)} tied` : ""}`;
      ctx.fillText(cardFit(ctx, note, bwid, 19, 600, 12), bx + bwid / 2, 256);
      ctx.fillStyle = CARD_INK.muted;
      ctx.textAlign = "left";
      ctx.fillText(cardFit(ctx, `${left} faster`, nameW - 40, 19, 600, 12), X0, 288);
      ctx.textAlign = "right";
      ctx.fillText(cardFit(ctx, `${right} faster`, nameW - 40, 19, 600, 12), X1, 288);
    } else {
      ctx.textAlign = "left";
      ctx.fillStyle = CARD_INK.soft;
      ctx.fillText(cardFit(ctx, `no ${many} ${other ? "they've" : "we've"} both finished yet`, X1 - X0, 30, 700, 16), X0, 240);
    }
    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    ctx.fillRect(X0, 312, X1 - X0, 2);
    const panels = [rows.length ? "side" : null, close.length ? "close" : null].filter(Boolean);
    const gap = 64;
    const pw = panels.length > 1 ? (X1 - X0 - gap) / 2 : Math.min(X1 - X0, 640);
    let px = X0;
    for (const p of panels) {
      if (p === "side") {
        cardHeading(ctx, "stats side by side", px, 352, 19, "###");
        rows.forEach((r, i) => {
          const y = 368 + i * 38;
          const mid = y + 19;
          if (i) {
            ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
            ctx.fillRect(px, y, pw, 1);
          }
          ctx.textBaseline = "middle";
          ctx.font = cardFont(17, 600);
          ctx.textAlign = "center";
          ctx.fillStyle = CARD_INK.muted;
          ctx.fillText(r.label, px + pw / 2, mid + 1);
          for (const [num, mine] of [[r.a, true], [r.b, false]]) {
            const win = r.win === (mine ? "me" : "them");
            const text = fmt(num);
            ctx.font = cardFont(21, win ? 800 : 700);
            const w = ctx.measureText(text).width + 16;
            const x = mine ? px : px + pw - w;
            if (win) {
              ctx.fillStyle = `rgba(${mine ? CARD_INK.pink : CARD_INK.blue}, 0.24)`;
              cardRect(ctx, x, mid - 15, w, 30, 7);
              ctx.fill();
            }
            ctx.textAlign = "left";
            ctx.fillStyle = win || r.win === "even" ? CARD_INK.text : CARD_INK.muted;
            ctx.fillText(text, x + 8, mid + 1);
          }
          ctx.textBaseline = "alphabetic";
        });
      } else {
        cardHeading(ctx, kind === "main" ? "closest maps" : `closest ${many}`, px, 352, 19, "###");
        close.forEach((m, i) => {
          const y = 368 + i * 62;
          if (i) {
            ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
            ctx.fillRect(px, y, pw, 1);
          }
          const ahead = m.ahead === "me" || m.ahead === "them";
          const chipText = ahead ? `${m.ahead === "me" ? n.a : n.b} by ${Math.abs(m.diff).toFixed(3)}` : "tied";
          const chipW = cardChip(ctx, chipText, px + pw, y + 10, { size: 16, weight: 700, color: CARD_INK.text, fill: ahead ? `rgba(${m.ahead === "me" ? CARD_INK.pink : CARD_INK.blue}, 0.24)` : "rgba(255, 255, 255, 0.1)", align: "right" });
          const tier = m.tier != null ? `t${m.tier}` : "";
          ctx.font = cardFont(17, 600);
          const tw = tier ? ctx.measureText(tier).width + 12 : 0;
          ctx.textAlign = "left";
          ctx.fillStyle = CARD_INK.text;
          const name = cardFit(ctx, vsLabel(m), pw - chipW - tw - 20, 22, 800, 14);
          ctx.fillText(name, px, y + 30);
          if (tier) {
            const nw = ctx.measureText(name).width;
            ctx.font = cardFont(17, 600);
            ctx.fillStyle = CARD_INK.faint;
            ctx.fillText(tier, px + nw + 12, y + 30);
          }
          ctx.fillStyle = CARD_INK.muted;
          ctx.fillText(cardFit(ctx, `${n.a} ${m.me.time} · ${n.b} ${m.them.time}`, pw, 17, 600, 12), px, y + 54);
        });
      }
      px += pw + gap;
    }
    cardSite(ctx);
    ctx.font = cardFont(20, 600);
    ctx.textAlign = "right";
    ctx.fillStyle = CARD_INK.site;
    ctx.fillText(shortDate(Date.now()), X1, CARD_H - 32);
    return c;
  }
  async function pbCard({ d, pb, pics, accent, picture = true }) {
    const short = d.map.replace(/^surf_/i, "");
    const picP = picture ? cardPicture(pics) : Promise.resolve(null);
    await cardFonts(`## ${d.map} ${pb.time} ${d.wr?.by || ""} my pb rank group points top behind the wr set world record by 0123456789:.,+-–#%/ abcdefghijklmnopqrstuvwxyz·…`);
    const img = await picP;
    const { c, ctx } = cardCanvas(accent, 0.22);
    const X0 = 60;
    const X1 = CARD_W - 60;
    const PW = 480;
    const PH = 270;
    const PX = X1 - PW;
    const PY = 52;
    ctx.save();
    cardRect(ctx, PX, PY, PW, PH, 16);
    ctx.clip();
    ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
    ctx.fillRect(PX, PY, PW, PH);
    if (img) {
      const s = Math.max(PW / img.naturalWidth, PH / img.naturalHeight);
      const w = img.naturalWidth * s;
      const h2 = img.naturalHeight * s;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, PX + (PW - w) / 2, PY + (PH - h2) / 2, w, h2);
    } else {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = CARD_INK.faint;
      ctx.fillText(cardFit(ctx, short, PW - 48, 40, 800, 18), PX + PW / 2, PY + PH / 2);
      ctx.textBaseline = "alphabetic";
    }
    ctx.restore();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    ctx.lineWidth = 2;
    cardRect(ctx, PX, PY, PW, PH, 16);
    ctx.stroke();
    const LW = PX - 44 - X0;
    ctx.textAlign = "left";
    const title = cardFit(ctx, `## ${d.map}`, LW, 60, 800, 26);
    ctx.fillStyle = CARD_INK.faint;
    ctx.fillText("## ", X0, 112);
    ctx.fillStyle = CARD_INK.text;
    ctx.fillText(title.slice(3), X0 + ctx.measureText("## ").width, 112);
    const plural = (k, one, many) => `${k} ${k === 1 ? one : many}`;
    const chips = [d.tier != null ? `t${d.tier}` : "no tier yet", d.type, d.stages ? plural(d.stages, "stage", "stages") : null, d.bonuses ? plural(d.bonuses, "bonus", "bonuses") : null, d.status].filter(Boolean);
    let cx = X0;
    for (const t of chips) {
      ctx.font = cardFont(17, 600);
      if (cx + ctx.measureText(t).width + 17 * 1.2 > X0 + LW) break;
      cx += cardChip(ctx, t, cx, 136, { size: 17 }) + 8;
    }
    ctx.font = cardFont(22, 700);
    ctx.fillStyle = CARD_INK.muted;
    ctx.fillText("my pb", X0, 224);
    ctx.fillStyle = `rgb(${accent})`;
    ctx.fillText(cardFit(ctx, pb.time, LW, 100, 800, 48), X0, 314);
    const tiles = [["rank", pb.rank === 1 ? "wr" : pb.rank != null ? `#${fmt(pb.rank)}` : "–", pb.total ? ` /${fmt(pb.total)}` : ""], ["group", pb.group || "–"], ptsOf(pb) != null && [`points (${PTS_SYSTEMS[$ptsSys()].name})`, fmt(ptsOf(pb))], pb.top != null && ["top", `${pb.top}%`], ["behind the wr", pb.rank === 1 ? "it's mine :3" : pb.wrGap ? `+${pb.wrGap}` : "–"], pb.date && ["set", shortDate(pb.date)]].filter(Boolean);
    const TW = (X1 - X0) / 3;
    const lines = Math.ceil(tiles.length / 3);
    ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
    cardRect(ctx, X0, 350, X1 - X0, 22 + lines * 92, 14);
    ctx.fill();
    tiles.forEach(([label, value, small = ""], i) => {
      const x = X0 + 28 + i % 3 * TW;
      const y = 392 + Math.floor(i / 3) * 92;
      ctx.textAlign = "left";
      ctx.font = cardFont(18, 600);
      ctx.fillStyle = CARD_INK.muted;
      ctx.fillText(label, x, y);
      ctx.font = cardFont(20, 600);
      const sw = small ? ctx.measureText(small).width : 0;
      ctx.fillStyle = CARD_INK.text;
      const v = cardFit(ctx, value, TW - 48 - sw, 36, 800, 20);
      ctx.fillText(v, x, y + 44);
      if (small) {
        const vw = ctx.measureText(v).width;
        ctx.font = cardFont(20, 600);
        ctx.fillStyle = CARD_INK.faint;
        ctx.fillText(small, x + vw, y + 44);
      }
    });
    cardSite(ctx);
    if (d.wr?.time && pb.rank !== 1) {
      const rest = cardFit(ctx, ` ${d.wr.time}${d.wr.by ? ` by ${d.wr.by}` : ""}`, 520, 20, 600, 14);
      const rw = ctx.measureText(rest).width;
      ctx.textAlign = "right";
      ctx.fillStyle = CARD_INK.site;
      ctx.fillText(rest, X1, CARD_H - 32);
      ctx.fillStyle = CARD_INK.gold;
      ctx.font = cardFont(20, 800);
      ctx.fillText("world record", X1 - rw, CARD_H - 32);
    }
    return c;
  }
  return { compareCard, pbCard };
};
