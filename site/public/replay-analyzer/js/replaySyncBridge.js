export class ReplaySyncBridge {
  constructor({ playerIframe, refIframe, playerPlaceholder, refPlaceholder, playerOpenLink, refOpenLink, playerTitle, refTitle, onPracticeKey, onHarvestTelemetry, onReport }) {
    this.playerIframe = playerIframe;
    this.refIframe = refIframe;
    this.playerPlaceholder = playerPlaceholder;
    this.refPlaceholder = refPlaceholder;
    this.playerOpenLink = playerOpenLink;
    this.refOpenLink = refOpenLink;
    this.playerTitle = playerTitle;
    this.refTitle = refTitle;
    this.onHarvestTelemetry = onHarvestTelemetry || (() => {
    });
    this.onReport = onReport || (() => {
    });
    this.seq = { player: 0, reference: 0 };
    this.sentAt = { player: 0, reference: 0 };
    this.reports = { player: null, reference: null };
    this.wanted = { player: {}, reference: {} };
    this.rate = 1;
    window.addEventListener("message", (e) => {
      if (e.origin !== window.location.origin) return;
      const d = e.data;
      if (!d || d.source !== "surf-replay-viewer") return;
      const side = e.source && e.source === this.playerIframe.contentWindow ? "player" : e.source && e.source === this.refIframe.contentWindow ? "reference" : null;
      if (!side || !this._targetUrls[side]) return;
      if (d.type === "practice-key") return onPracticeKey?.(d.key);
      if (d.type !== "replay-state" || d.seq !== this.seq[side] || !Number.isFinite(Number(d.t))) return;
      const sent = Number(d.at) - performance.timeOrigin;
      const at = Number.isFinite(sent) ? Math.min(performance.now(), sent) : performance.now();
      const report = { t: Number(d.t), playing: Boolean(d.playing), ready: Boolean(d.ready), at };
      this.reports[side] = report;
      this.onReport(side, report);
    });
    this.playerDuration = 0;
    this.refDuration = 0;
    this.hasPlayerPage = false;
    this.hasRefPage = false;
    this._harvestTimers = {};
    this._loadedUrls = { player: null, reference: null };
    this._targetUrls = { player: null, reference: null };
    this.playerIframe.addEventListener("load", () => {
      this._loadedUrls.player = this._targetUrls.player;
      if (this._targetUrls.player) {
        this._resend("player");
        this._tryHarvest(this.playerIframe, "player");
      }
    });
    this.refIframe.addEventListener("load", () => {
      this._loadedUrls.reference = this._targetUrls.reference;
      if (this._targetUrls.reference) {
        this._resend("reference");
        this._tryHarvest(this.refIframe, "reference");
      }
    });
  }
  load(playerReplay, refReplay) {
    this.playerDuration = playerReplay?.runTime || 0;
    this.refDuration = refReplay?.runTime || 0;
    const name = playerReplay?.playerName;
    this.playerTitle.textContent = !name ? "your replay" : /'s\s|\bby\s|^world record/i.test(name) ? name : `your run (${name})`;
    this.refTitle.textContent = refReplay?.playerName ? `reference (${refReplay.playerName})` : "wr / reference replay";
    const pUrl = playerReplay?.pageUrl || null;
    const rUrl = refReplay?.pageUrl || null;
    this.hasPlayerPage = Boolean(pUrl);
    this.hasRefPage = Boolean(rUrl);
    this._setFrame("player", this.playerIframe, this.playerPlaceholder, this.playerOpenLink, pUrl, playerReplay);
    this._setFrame("reference", this.refIframe, this.refPlaceholder, this.refOpenLink, rUrl, refReplay);
    return { hasBothPages: this.hasPlayerPage && this.hasRefPage, hasAnyPage: this.hasPlayerPage || this.hasRefPage };
  }
  _setFrame(side, iframe, placeholder, openLink, url, replay) {
    this._targetUrls[side] = url || null;
    if (url) {
      const sameUrl = iframe.getAttribute("src") === url;
      if (!sameUrl) {
        this.reports[side] = null;
        this.wanted[side] = {};
        clearInterval(this._harvestTimers[side]);
        this._loadedUrls[side] = null;
        iframe.src = url;
      } else if (this._loadedUrls[side] === url && !replay?.hasFrameTelemetry) {
        this._tryHarvest(iframe, side);
      }
      placeholder.classList.add("hidden");
      openLink.href = url;
      openLink.classList.remove("hidden");
    } else {
      clearInterval(this._harvestTimers[side]);
      this._loadedUrls[side] = null;
      this.reports[side] = null;
      this.wanted[side] = {};
      iframe.removeAttribute("src");
      this._renderPlaceholder(placeholder, side, replay);
      placeholder.classList.remove("hidden");
      openLink.classList.add("hidden");
    }
  }
  _renderPlaceholder(placeholder, side, replay) {
    const isRef = side === "reference";
    const title = document.createElement("p");
    title.textContent = isRef ? "This reference replay cannot be embedded in Side-by-Side view." : "Your replay cannot be embedded in Side-by-Side view.";
    const reason = document.createElement("p");
    reason.className = "muted small";
    reason.textContent = replay?.embedUnavailableReason || (isRef ? "No live /replay/ viewer URL could be resolved for this reference run." : "Paste a /replay/<map> link, a Momentum CDN URL, or a 40-character replay hash to embed both runs.");
    const nodes = [title, reason];
    const linkSpecs = [];
    if (replay?.closestPageUrl) {
      linkSpecs.push({ href: replay.closestPageUrl, text: "Open closest /replay page ↗", rel: "noopener" });
    }
    if (replay?.cdnUrl) {
      linkSpecs.push({ href: replay.cdnUrl, text: "Download Momentum CDN replay (.mtv) ↗", rel: "noopener noreferrer" });
    }
    if (linkSpecs.length) {
      const links = document.createElement("div");
      links.style.cssText = "display:flex;gap:12px;flex-wrap:wrap;justify-content:center;margin-top:6px;";
      for (const spec of linkSpecs) {
        const a = document.createElement("a");
        a.className = "mini-link";
        a.href = spec.href;
        a.target = "_blank";
        a.rel = spec.rel;
        a.textContent = spec.text;
        links.append(a);
      }
      nodes.push(links);
    }
    placeholder.replaceChildren(...nodes);
  }
  has(side) {
    return side === "player" ? this.hasPlayerPage : this.hasRefPage;
  }
  report(side) {
    return this.has(side) ? this.reports[side] : null;
  }
  seek(playerTime, refTime, { player = true, ref = true } = {}) {
    if (player) this.seekSide("player", playerTime);
    if (ref) this.seekSide("reference", refTime);
  }
  seekSide(side, time) {
    if (!this.has(side) || !Number.isFinite(time)) return;
    this.wanted[side].time = time;
    this._command(side, "seek", { time, duration: side === "player" ? this.playerDuration : this.refDuration });
  }
  setPlaying(isPlaying) {
    this.setSidePlaying("player", isPlaying);
    this.setSidePlaying("reference", isPlaying);
  }
  setSidePlaying(side, isPlaying) {
    if (!this.has(side)) return;
    this.wanted[side].playing = isPlaying;
    this._command(side, isPlaying ? "play" : "pause", {});
  }
  setLoop(a, b) {
    if (!this.has("player")) return;
    this.wanted.player.loop = { a, b };
    this._command("player", "loop", { a, b });
  }
  setRate(rate) {
    this.rate = rate;
    for (const side of ["player", "reference"]) {
      if (this.has(side)) this._command(side, "rate", { rate });
    }
  }
  _resend(side) {
    const w = this.wanted[side];
    this._command(side, "rate", { rate: this.rate });
    if (w.loop) this._command(side, "loop", w.loop);
    if (Number.isFinite(w.time)) this._command(side, "seek", { time: w.time, duration: side === "player" ? this.playerDuration : this.refDuration });
    if (w.playing) this._command(side, "play", {});
  }
  _command(side, action, payload) {
    this.seq[side]++;
    this.sentAt[side] = performance.now();
    this.reports[side] = null;
    this._commandIframe(side === "player" ? this.playerIframe : this.refIframe, action, { ...payload, seq: this.seq[side] });
  }
  _commandIframe(iframe, action, payload) {
    try {
      const targetOrigin = window.location.origin && window.location.origin !== "null" ? window.location.origin : "*";
      iframe.contentWindow?.postMessage({ source: "surf-replay-analyzer", type: `replay-${action}`, ...payload }, targetOrigin);
    } catch {
    }
    try {
      if (iframe.contentWindow?.__REPLAY_MESSAGE_SYNC__) return;
      const doc = iframe.contentDocument;
      if (!doc) return;
      const video = doc.querySelector("video");
      if (video) {
        if (action === "seek" && Number.isFinite(payload.time)) {
          video.currentTime = payload.time;
        } else if (action === "play") {
          video.play?.().catch(() => {
          });
        } else if (action === "pause") {
          video.pause?.();
        } else if (action === "rate" && Number.isFinite(payload.rate)) {
          video.playbackRate = payload.rate;
        }
        return;
      }
      if (action === "seek" && Number.isFinite(payload.time) && payload.duration > 0) {
        const range = doc.querySelector('input[type="range"]');
        if (range) {
          const min = parseFloat(range.min || "0");
          const max = parseFloat(range.max || "100");
          const frac = Math.max(0, Math.min(1, payload.time / payload.duration));
          const val = min + frac * (max - min);
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
          if (setter) setter.call(range, String(val));
          else range.value = String(val);
          range.dispatchEvent(new Event("input", { bubbles: true }));
          range.dispatchEvent(new Event("change", { bubbles: true }));
        }
      }
    } catch {
    }
  }
  _tryHarvest(iframe, side) {
    clearInterval(this._harvestTimers[side]);
    const expectedUrl = this._targetUrls[side];
    let tries = 0;
    const look = () => {
      if (this._targetUrls[side] !== expectedUrl) {
        clearInterval(this._harvestTimers[side]);
        return;
      }
      tries++;
      try {
        const win = iframe.contentWindow;
        const candidate = win?.__REPLAY_FRAMES__ || win?.replayFrames || win?.replayData?.frames;
        if (Array.isArray(candidate) && candidate.length > 20) {
          clearInterval(this._harvestTimers[side]);
          this.onHarvestTelemetry(side, candidate);
          return;
        }
      } catch {
        clearInterval(this._harvestTimers[side]);
        return;
      }
      if (tries >= 120) clearInterval(this._harvestTimers[side]);
    };
    this._harvestTimers[side] = setInterval(look, 500);
    look();
  }
}
