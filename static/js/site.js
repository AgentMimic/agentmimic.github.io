/* AgentMimic project page. Plain JS, no dependencies. */
(function () {
  "use strict";
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- nav shadow ---------- */
  var nav = document.querySelector(".nav");
  function onScroll() { if (nav) nav.classList.toggle("scrolled", window.scrollY > 8); }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- placeholder links (anonymous review) ---------- */
  document.querySelectorAll("[data-placeholder]").forEach(function (a) {
    a.setAttribute("title", "Link withheld for double-blind review");
    a.addEventListener("click", function (e) { e.preventDefault(); });
  });

  /* ---------- tabs: [data-tabs] > [data-tab] buttons + [data-panel] panels ---------- */
  document.querySelectorAll("[data-tabs]").forEach(function (box) {
    var tabs = Array.prototype.slice.call(box.querySelectorAll("[data-tab]"));
    var panels = box.querySelectorAll("[data-panel]");
    function show(key, focus) {
      tabs.forEach(function (t) {
        var on = t.getAttribute("data-tab") === key;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        if (on && focus) t.focus();
      });
      panels.forEach(function (p) { p.hidden = p.getAttribute("data-panel") !== key; });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { show(t.getAttribute("data-tab")); });
      t.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        show(tabs[(i + d + tabs.length) % tabs.length].getAttribute("data-tab"), true);
      });
    });
    var first = tabs.filter(function (t) { return t.getAttribute("aria-selected") === "true"; })[0] || tabs[0];
    if (first) show(first.getAttribute("data-tab"));
  });

  /* ---------- edit stepper ---------- */
  document.querySelectorAll("[data-stepper]").forEach(function (box) {
    var buttons = Array.prototype.slice.call(box.querySelectorAll("[data-go]"));
    var panels = box.querySelectorAll("[data-step]");
    var prev = box.querySelector("[data-prev]");
    var next = box.querySelector("[data-next]");
    var count = box.querySelector("[data-count]");
    var last = panels.length - 1;
    var cur = 0;
    function go(i, focus) {
      cur = Math.max(0, Math.min(last, i));
      buttons.forEach(function (b, k) {
        b.setAttribute("aria-selected", k === cur ? "true" : "false");
        b.tabIndex = k === cur ? 0 : -1;
        b.parentNode.classList.toggle("done", k < cur);
        if (k === cur) {
          if (focus) b.focus();
          /* keep the active step visible in the scrollable row */
          var row = b.closest(".steps"), li = b.parentNode;
          if (row && row.scrollWidth > row.clientWidth) {
            row.scrollTo({ left: li.offsetLeft - row.clientWidth / 2 + li.offsetWidth / 2, behavior: reduceMotion ? "auto" : "smooth" });
          }
        }
      });
      panels.forEach(function (p) { p.hidden = Number(p.getAttribute("data-step")) !== cur; });
      if (prev) prev.disabled = cur === 0;
      if (next) next.disabled = cur === last;
      if (count) count.textContent = cur + " / " + last;
    }
    buttons.forEach(function (b) {
      b.addEventListener("click", function () { go(Number(b.getAttribute("data-go"))); });
      b.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight") { e.preventDefault(); go(cur + 1, true); }
        if (e.key === "ArrowLeft") { e.preventDefault(); go(cur - 1, true); }
      });
    });
    if (prev) prev.addEventListener("click", function () { go(cur - 1); });
    if (next) next.addEventListener("click", function () { go(cur + 1); });
    go(0);
  });

  /* ---------- video cards ----------
     A card becomes .ready when its MP4 loads. Missing files keep the poster and the "Video slot" label.
     Ready videos autoplay (muted, looped) while on screen, unless the viewer prefers reduced motion. */
  var cards = Array.prototype.slice.call(document.querySelectorAll("[data-video]"));
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      var card = en.target, v = card.querySelector("video");
      card._inView = en.isIntersecting;
      if (!card.classList.contains("ready") || card._userPaused) return;
      if (en.isIntersecting && !reduceMotion) play(card); else pause(card);
    });
  }, { threshold: 0.35 }) : null;

  function play(card) {
    var v = card.querySelector("video");
    var p = v.play();
    if (p && p.catch) p.catch(function () {});
  }
  function pause(card) { card.querySelector("video").pause(); }

  cards.forEach(function (card) {
    var v = card.querySelector("video");
    var src = v.querySelector("source");
    function ready() {
      if (card.classList.contains("ready")) return;
      card.classList.add("ready");
      card.classList.remove("blank");
      if (card._inView && !reduceMotion) play(card);
    }
    v.addEventListener("loadeddata", ready);
    v.addEventListener("loadedmetadata", ready);
    v.addEventListener("play", function () { card.classList.add("playing"); });
    v.addEventListener("pause", function () { card.classList.remove("playing"); });
    if (src) src.addEventListener("error", function () { card.classList.add("missing"); });
    if (v.readyState >= 1) ready();
    card.addEventListener("click", function () {
      if (!card.classList.contains("ready")) return;
      if (v.paused) { card._userPaused = false; play(card); } else { card._userPaused = true; pause(card); }
    });
    if (io) io.observe(card);
  });

  /* ---------- hero video ----------
     One clip per motion, the robots side by side. The clips play one after another (each fades from and to white); picking a
     motion (chips on wide screens, a dropdown on phones) loops that motion. Only the clip on screen is loaded. Phones get the
     1920 px MP4, wider screens the 2560 px WebM (or MP4). The labels under the clip follow the robots of each clip.
     Paused off screen, and not autoplayed for reduced motion. */
  var hero = document.querySelector("[data-hero]");
  if (hero) {
    var hv = hero.querySelector("video");
    var mtabs = Array.prototype.slice.call(hero.querySelectorAll("[data-motion]"));
    var sel = hero.querySelector("select");
    var labels = hero.querySelector(".hero-labels");
    var note = hero.querySelector(".hero-note");
    var NAMES = { g1: ["Unitree ", "G1"], h2: ["Unitree ", "H2"], r1: ["Unitree ", "R1"] };
    var cur = 0, cycle = mtabs.length > 1, heroInView = true, heroUserPaused = false;
    var webm = hv.canPlayType && hv.canPlayType('video/webm; codecs="vp9"');
    var small = window.matchMedia ? window.matchMedia("(max-width: 899px)") : { matches: false };
    function heroPlay() { var p = hv.play(); if (p && p.catch) p.catch(function () {}); }
    function srcOf(t) { return small.matches ? t.getAttribute("data-mp4s") : t.getAttribute(webm ? "data-webm" : "data-mp4"); }
    function setLabels(t) {
      if (!labels) return;
      var rs = t.getAttribute("data-robots").split(","), xs = t.getAttribute("data-slots").split(",");
      labels.innerHTML = "";
      rs.forEach(function (r, k) {
        var s = document.createElement("span"), l = document.createElement("span");
        s.style.left = (100 * parseFloat(xs[k])).toFixed(1) + "%";
        l.className = "long"; l.textContent = NAMES[r][0];
        s.appendChild(l); s.appendChild(document.createTextNode(NAMES[r][1]));
        labels.appendChild(s);
      });
      if (note) { note.textContent = t.getAttribute("data-note") || ""; note.hidden = !t.getAttribute("data-note"); }
    }
    /* name of the motion on screen, shown over the clip (the chip row and caption are hidden) */
    var stage = hero.querySelector(".hero-stage");
    var now = document.createElement("div");
    now.className = "hero-now"; now.setAttribute("aria-live", "polite");
    stage.appendChild(now);
    function setNow(i) {
      now.classList.remove("in");
      void now.offsetWidth;
      now.innerHTML = "";
      var b = document.createElement("b"); b.textContent = mtabs[i].textContent.trim();
      var c = document.createElement("span"); c.textContent = (i + 1) + " / " + mtabs.length;
      now.appendChild(b); now.appendChild(c);
      now.classList.add("in");
    }
    /* the clip fills the first screen: its width follows the height left under the title */
    function fitHero() {
      var ar = 2560 / 1240, box = stage.parentNode;
      var top = stage.getBoundingClientRect().top + window.scrollY;
      var lab = 0;   /* the robot labels sit on the clip */
      var avail = window.innerHeight - top - lab - 8;
      var w = Math.min(box.clientWidth, Math.max(avail, 220) * ar);
      stage.style.width = w + "px";
      if (labels) labels.style.width = w + "px";
    }
    fitHero();
    window.addEventListener("resize", fitHero);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitHero);
    function show(i, playIt, keepSrc) {
      cur = i;
      var t = mtabs[i];
      setNow(i);
      mtabs.forEach(function (b, k) {
        b.setAttribute("aria-selected", k === i ? "true" : "false");
        b.tabIndex = k === i ? 0 : -1;
      });
      if (sel) sel.value = t.getAttribute("data-motion");
      setLabels(t);
      if (!keepSrc) {
        Array.prototype.slice.call(hv.querySelectorAll("source")).forEach(function (s) { s.remove(); });
        hv.src = srcOf(t);
        hv.setAttribute("aria-label", t.getAttribute("data-label"));
        if (!playIt) hv.poster = t.getAttribute("data-poster");
        hv.load();
        if (playIt) heroPlay();
      }
      /* keep the active chip visible in a scrolling chip row */
      var row = t.parentNode;
      if (row && row.scrollWidth > row.clientWidth) row.scrollTo({ left: t.offsetLeft - row.clientWidth / 2 + t.offsetWidth / 2, behavior: reduceMotion ? "auto" : "smooth" });
    }
    /* the first clip starts at the frame its poster shows (after the fade-in) */
    hv.addEventListener("loadedmetadata", function first() {
      hv.removeEventListener("loadedmetadata", first);
      if (hv.currentTime < 0.2) hv.currentTime = 0.24;
    });
    if (cycle) {
      hv.loop = false;
      hv.addEventListener("ended", function () { show((cur + 1) % mtabs.length, heroInView && !heroUserPaused); });
    }
    function pick(i) { cycle = false; hv.loop = true; heroUserPaused = false; show(i, !reduceMotion); }
    mtabs.forEach(function (b, i) {
      b.addEventListener("click", function () { pick(i); });
      b.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        var j = (i + d + mtabs.length) % mtabs.length;
        mtabs[j].focus(); pick(j);
      });
    });
    if (sel) sel.addEventListener("change", function () {
      for (var k = 0; k < mtabs.length; k++) if (mtabs[k].getAttribute("data-motion") === sel.value) { pick(k); break; }
    });
    show(0, false, true);               /* labels and selection of the first clip; its sources are in the HTML */
    if (reduceMotion) { hv.removeAttribute("autoplay"); hv.pause(); }
    hero.querySelector(".hero-stage").addEventListener("click", function () {
      if (hv.paused) { heroUserPaused = false; heroPlay(); } else { heroUserPaused = true; hv.pause(); }
    });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          heroInView = en.isIntersecting;
          if (reduceMotion || heroUserPaused) return;
          if (heroInView) heroPlay(); else hv.pause();
        });
      }, { threshold: 0.2 }).observe(hv);
    }
  }

  /* ---------- video cards from the keyboard: Enter or Space plays and pauses a ready card ---------- */
  cards.forEach(function (card) {
    var v = card.querySelector("video");
    card.tabIndex = 0;
    card.setAttribute("aria-label", (v.getAttribute("aria-label") || "Video") + ". Press Enter to play or pause.");
    card.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      card.click();
    });
  });

  /* ---------- FAQ: expand or collapse every answer ---------- */
  document.querySelectorAll(".faq-all").forEach(function (btn) {
    var list = btn.closest("section").querySelectorAll(".faq details");
    btn.hidden = false;
    function sync() {
      var all = Array.prototype.every.call(list, function (d) { return d.open; });
      btn.setAttribute("aria-expanded", all ? "true" : "false");
      btn.firstChild.nodeValue = all ? "Collapse all " : "Expand all ";
    }
    btn.addEventListener("click", function () {
      var open = btn.getAttribute("aria-expanded") !== "true";
      list.forEach(function (d) { d.open = open; });
      sync();
    });
    list.forEach(function (d) { d.addEventListener("toggle", sync); });
  });

  /* ---------- copy BibTeX ---------- */
  document.querySelectorAll("[data-copy]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var el = document.querySelector(btn.getAttribute("data-copy"));
      if (!el) return;
      var text = el.textContent;
      function done() {
        btn.textContent = "Copied";
        btn.classList.add("done");
        setTimeout(function () { btn.textContent = "Copy"; btn.classList.remove("done"); }, 1600);
      }
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(done, fallback);
      } else { fallback(); }
      function fallback() {
        var ta = document.createElement("textarea");
        ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        try { document.execCommand("copy"); done(); } catch (e) {}
        document.body.removeChild(ta);
      }
    });
  });

  /* ---------- figure lightbox ---------- */
  var lb = document.getElementById("lightbox");
  if (lb && typeof lb.showModal === "function") {
    var lbImg = lb.querySelector("img");
    document.querySelectorAll("a.zoom").forEach(function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        var img = a.querySelector("img");
        lbImg.src = a.getAttribute("href");
        lbImg.alt = img ? img.alt : "";
        lb.showModal();
      });
    });
    lb.querySelector("[data-close]").addEventListener("click", function () { lb.close(); });
    lb.addEventListener("click", function (e) { if (e.target === lb || e.target.classList.contains("lb-inner")) lb.close(); });
  }

  /* ---------- highlights carousel: one slide plays, its dot fills, then the next slide; a button pauses it ---------- */
  var hl = document.querySelector("[data-hl]");
  if (hl) {
    var track = hl.querySelector("[data-hl-track]"), slides = Array.prototype.slice.call(track.children);
    var dots = Array.prototype.slice.call(hl.querySelectorAll("[data-hl-dot]"));
    var playBtn = hl.querySelector("[data-hl-play]"), playIcon = hl.querySelector("[data-hl-icon]");
    var PAUSE = "M4 2.5h3.4v13H4zM10.6 2.5H14v13h-3.4z", PLAY = "M5 2.8v12.4L15 9z";
    var at = 0, hlInView = false, playing = !reduceMotion, raf = 0, t0 = 0, dwell = 6, elapsed = 0;
    function pad() { return parseFloat(getComputedStyle(track).scrollPaddingLeft || 0) || 0; }
    function vid(k) { return slides[k].querySelector("video"); }
    function mark() {
      dots.forEach(function (d, k) { d.classList.toggle("on", k === at); d.setAttribute("aria-current", k === at ? "true" : "false"); if (k !== at) d.querySelector("i").style.setProperty("--p", 0); });
    }
    function tick(now) {
      if (!t0) t0 = now - elapsed * 1000;
      elapsed = (now - t0) / 1000;
      var p = Math.min(1, elapsed / dwell);
      dots[at].querySelector("i").style.setProperty("--p", p);
      if (p >= 1) { goTo(at + 1, true); return; }
      raf = requestAnimationFrame(tick);
    }
    function stopClock() { cancelAnimationFrame(raf); raf = 0; t0 = 0; }
    function startClock() { stopClock(); if (playing && hlInView) raf = requestAnimationFrame(tick); }
    function playCurrent(restart) {
      slides.forEach(function (s, k) { var v = vid(k); if (v && k !== at) v.pause(); });
      var v = vid(at);
      if (restart) { elapsed = 0; if (v) { try { v.currentTime = 0; } catch (e) {} } }
      if (v) {
        var d = isFinite(v.duration) && v.duration > 0 ? v.duration : 0;
        dwell = Math.max(4, Math.min(d || 6, 9)) + 0.6;
        if (playing && hlInView) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } else v.pause();
      }
      startClock();
    }
    function goTo(i, smooth) {
      at = (i + slides.length) % slides.length;
      track.scrollTo({ left: slides[at].offsetLeft - pad(), behavior: smooth && !reduceMotion ? "smooth" : "auto" });
      mark(); playCurrent(true);
    }
    slides.forEach(function (s) { var v = s.querySelector("video"); if (v) v.addEventListener("loadedmetadata", function () { if (v === vid(at)) playCurrent(false); }); });
    dots.forEach(function (d, k) { d.addEventListener("click", function () { goTo(k, true); }); });
    function setPlaying(on) {
      playing = on;
      if (playIcon) playIcon.setAttribute("d", on ? PAUSE : PLAY);
      if (playBtn) playBtn.setAttribute("aria-label", on ? "Pause highlights" : "Play highlights");
      if (on) playCurrent(false); else { stopClock(); var v = vid(at); if (v) v.pause(); }
    }
    if (playBtn) playBtn.addEventListener("click", function () { setPlaying(!playing); });
    var settle = null;
    track.addEventListener("scroll", function () {
      clearTimeout(settle);
      settle = setTimeout(function () {
        var x = track.scrollLeft, best = 0, bd = 1e9;
        slides.forEach(function (s, k) { var d = Math.abs(s.offsetLeft - pad() - x); if (d < bd) { bd = d; best = k; } });
        if (best !== at) { at = best; mark(); playCurrent(true); }
      }, 140);
    }, { passive: true });
    /* drag with the mouse (touch and trackpads already scroll natively): follow the pointer, then snap to the nearest slide in the drag direction */
    var dragX = 0, dragLeft = 0, dragging = false, moved = false;
    track.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      dragging = true; moved = false; dragX = e.clientX; dragLeft = track.scrollLeft;
      track.classList.add("dragging"); stopClock();
    });
    window.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      var dx = e.clientX - dragX;
      if (Math.abs(dx) > 4) moved = true;
      if (moved) { e.preventDefault(); track.scrollLeft = dragLeft - dx; }
    });
    function endDrag(e) {
      if (!dragging) return;
      dragging = false; track.classList.remove("dragging");
      var dx = e.clientX - dragX, k = at;
      if (dx < -60) k = Math.min(at + 1, slides.length - 1); else if (dx > 60) k = Math.max(at - 1, 0);
      goTo(k, true);
    }
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
    track.addEventListener("click", function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    track.addEventListener("dragstart", function (e) { e.preventDefault(); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { hlInView = e.isIntersecting; if (hlInView) playCurrent(false); else { stopClock(); slides.forEach(function (s, k) { var v = vid(k); if (v) v.pause(); }); } }); }, { threshold: 0.4 }).observe(track);
    }
    setPlaying(playing); mark();
  }

  /* ---------- baseline comparison: pick a baseline and a motion ---------- */
  var cmp = document.querySelector("[data-cmp]");
  if (cmp) {
    var CLIPS = {
      direct: { label: "Direct transfer", full: "Direct transfer of SONIC (no edits)", items: [
        { key: "direct_squat", name: "Deep squat", set: "official test motion", falls: "5/5" },
        { key: "direct_partydance", name: "Party dance", set: "official test motion", falls: "5/5" },
        { key: "direct_antdance", name: "Dancing ant", set: "unseen test motion", falls: "5/5" } ] },
      trace: { label: "TRACE", full: "TRACE (trained on the H2)", items: [
        { key: "trace_crossover", name: "Cross-over steps with turns", set: "unseen test motion", falls: "4/5" } ] },
      supermimic: { label: "SuperMimic", full: "SuperMimic (trained on the H2)", items: [
        { key: "supermimic_jumps", name: "Jumps", set: "validation motion", falls: "5/5" } ] }
    };
    var cv = cmp.querySelector("[data-cmp-video]"), box = cv.parentNode;
    var bases = Array.prototype.slice.call(cmp.querySelectorAll("[data-cmp-base]"));
    var mbox = cmp.querySelector("[data-cmp-motions]");
    var leftName = cmp.querySelector("[data-cmp-left]"), leftStat = cmp.querySelector("[data-cmp-left-stat]");
    var rightStat = cmp.querySelector("[data-cmp-right-stat]"), cap = cmp.querySelector("[data-cmp-cap]");
    var cmpInView = false, curBase = "direct";
    function load(b, i) {
      var it = CLIPS[b].items[i];
      Array.prototype.forEach.call(mbox.children, function (x, k) { x.setAttribute("aria-pressed", k === i ? "true" : "false"); });
      leftName.textContent = CLIPS[b].full;
      if (leftStat) leftStat.textContent = "Falls " + it.falls;
      if (rightStat) rightStat.textContent = "Falls 0/5";
      if (cap) cap.textContent = it.name;
      box.classList.add("loading");
      cv.poster = "static/images/hero/cmp_" + it.key + ".jpg";
      cv.src = "videos/baselines/" + it.key + "_web.mp4";
      cv.setAttribute("aria-label", it.name + ": " + CLIPS[b].full + " on the left, AgentMimic on the right");
      cv.load();
      if (cmpInView && !reduceMotion) { var p = cv.play(); if (p && p.catch) p.catch(function () {}); }
    }
    cv.addEventListener("loadeddata", function () { box.classList.remove("loading"); });
    function pickBase(b) {
      curBase = b;
      bases.forEach(function (x) { var on = x.getAttribute("data-cmp-base") === b; x.setAttribute("aria-selected", on ? "true" : "false"); x.tabIndex = on ? 0 : -1; });
      mbox.innerHTML = "";
      CLIPS[b].items.forEach(function (it, k) {
        var btn = document.createElement("button"); btn.type = "button"; btn.textContent = it.name;
        btn.addEventListener("click", function () { load(curBase, k); });
        mbox.appendChild(btn);
      });
      mbox.hidden = false;
      load(b, 0);
    }
    bases.forEach(function (x, i) {
      x.addEventListener("click", function () { pickBase(x.getAttribute("data-cmp-base")); });
      x.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return;
        e.preventDefault(); var n = bases[(i + d + bases.length) % bases.length]; n.focus(); pickBase(n.getAttribute("data-cmp-base"));
      });
    });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { cmpInView = e.isIntersecting; if (cmpInView && !reduceMotion) { var p = cv.play(); if (p && p.catch) p.catch(function () {}); } else cv.pause(); }); }, { threshold: 0.3 }).observe(cv);
    }
    pickBase("direct");
  }

  /* overview clip plays while on screen */
  var ov = document.querySelector(".ov-frame video");
  if (ov && "IntersectionObserver" in window && !reduceMotion) {
    new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { var p = ov.play(); if (p && p.catch) p.catch(function () {}); } else ov.pause(); }); }, { threshold: 0.35 }).observe(ov);
  }

  /* ---------- scaling charts (inline SVG, hover or arrow keys to read values) ---------- */
  var CHARTS = {
    motions: { x: [50, 100, 190, 500, 1000, 5000, 10000, 100000], y: [0.7653, 0.80, 0.7916, 0.7611, 0.76, 0.76, 0.7726, 0.76],
      log: true, xmin: 35, xmax: 160000, ymin: 0.55, ymax: 0.85, yt: [0.6, 0.7, 0.8], xt: [100, 1000, 10000, 100000],
      xf: function (v) { return v >= 1000 ? (v / 1000) + "k" : String(v); }, xl: "Tuning motions (clips)", yl: "Normalized return", hi: 2, hiText: "190 clips",
      tip: function (x, y) { return "<b>" + x.toLocaleString() + "</b> clips · return <b>" + y.toFixed(2) + "</b>"; } },
    tokens: { x: [4.3, 93.4, 216.4, 312.9, 547.8, 748.0, 1046.9, 1228.3, 1364.8, 1548.7],
      y: [0.1766, 0.5853, 0.7704, 0.7776, 0.7748, 0.776, 0.7805, 0.7904, 0.7874, 0.795],
      se: [0.008, 0.018, 0.0135, 0.0135, 0.0135, 0.0135, 0.0135, 0.0135, 0.0135, 0.0135],
      log: false, xmin: 0, xmax: 1650, ymin: 0, ymax: 0.85, yt: [0, 0.2, 0.4, 0.6, 0.8], xt: [0, 400, 800, 1200, 1600],
      xf: function (v) { return String(v); }, xl: "Agent tokens (millions)", yl: "Normalized return", hi: 9, hiText: "1,549M tokens",
      tip: function (x, y) { return "<b>" + Math.round(x).toLocaleString() + "M</b> tokens · return <b>" + y.toFixed(2) + "</b>"; } }
  };
  var NS = "http://www.w3.org/2000/svg";
  function el(n, a, parent) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); if (parent) parent.appendChild(e); return e; }
  document.querySelectorAll("[data-chart]").forEach(function (card) {
    var d = CHARTS[card.getAttribute("data-chart")]; if (!d) return;
    var plot = card.querySelector(".ch-plot");
    var W = 600, H = 340, L = 46, R = 18, T = 26, B = 44;
    var fx = function (v) { var a = d.log ? Math.log10(v) : v, lo = d.log ? Math.log10(d.xmin) : d.xmin, hi = d.log ? Math.log10(d.xmax) : d.xmax; return L + (a - lo) / (hi - lo) * (W - L - R); };
    var fy = function (v) { return T + (1 - (v - d.ymin) / (d.ymax - d.ymin)) * (H - T - B); };
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, "aria-hidden": "true" }, plot);
    var g = el("g", { "class": "grid" }, svg), ax = el("g", { "class": "axis" }, svg);
    d.yt.forEach(function (v) { el("line", { x1: L, x2: W - R, y1: fy(v), y2: fy(v) }, g); var t = el("text", { x: L - 10, y: fy(v) + 4, "text-anchor": "end" }, ax); t.textContent = v.toFixed(1); });
    d.xt.forEach(function (v) { var t = el("text", { x: fx(v), y: H - B + 20, "text-anchor": "middle" }, ax); t.textContent = d.xf(v); });
    var xt = el("text", { x: L + (W - L - R) / 2, y: H - 6, "text-anchor": "middle", "class": "axis-title" }, svg); xt.textContent = d.xl;
    if (d.yl) { var yl = el("text", { x: 0, y: 4, "class": "ylab" }, svg); yl.textContent = d.yl; }
    el("line", { x1: L, x2: W - R, y1: H - B, y2: H - B }, ax);
    d.xt.forEach(function (v) { el("line", { x1: fx(v), x2: fx(v), y1: H - B, y2: H - B + 5 }, ax); });
    if (d.se) {
      var up = d.x.map(function (x, i) { return fx(x) + "," + fy(d.y[i] + d.se[i]); }), dn = d.x.map(function (x, i) { return fx(x) + "," + fy(d.y[i] - d.se[i]); }).reverse();
      el("polygon", { points: up.concat(dn).join(" "), "class": "band" }, svg);
    }
    el("polyline", { points: d.x.map(function (x, i) { return fx(x) + "," + fy(d.y[i]); }).join(" "), "class": "line" }, svg);
    d.x.forEach(function (x, i) { el("circle", { cx: fx(x), cy: fy(d.y[i]), r: i === d.hi ? 6 : 4, "class": "pt" + (i === d.hi ? " hi" : "") }, svg); });
    var hx = fx(d.x[d.hi]), hy = fy(d.y[d.hi]);
    var nt = el("text", { x: hx, y: hy - 14, "text-anchor": hx > W - 120 ? "end" : "middle", "class": "note" }, svg); nt.textContent = d.hiText;
    var guide = el("line", { y1: T, y2: H - B, "class": "guide" }, svg), cur = el("circle", { r: 6, "class": "cur" }, svg);
    var tip = document.createElement("div"); tip.className = "ch-tip"; plot.appendChild(tip);
    var idx = d.hi;
    function show(i) {
      idx = Math.max(0, Math.min(d.x.length - 1, i));
      var px = fx(d.x[idx]), py = fy(d.y[idx]);
      guide.setAttribute("x1", px); guide.setAttribute("x2", px); cur.setAttribute("cx", px); cur.setAttribute("cy", py);
      var r = plot.getBoundingClientRect(), s = r.width / W;
      tip.style.left = (px * s) + "px"; tip.style.top = (py * s) + "px"; tip.innerHTML = d.tip(d.x[idx], d.y[idx]);
      plot.classList.add("on");
    }
    function nearest(ev) {
      var r = plot.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * W, best = 0, bd = 1e9;
      d.x.forEach(function (v, i) { var dd = Math.abs(fx(v) - x); if (dd < bd) { bd = dd; best = i; } }); return best;
    }
    plot.addEventListener("pointermove", function (ev) { show(nearest(ev)); });
    plot.addEventListener("pointerleave", function () { plot.classList.remove("on"); });
    plot.addEventListener("focus", function () { show(idx); });
    plot.addEventListener("blur", function () { plot.classList.remove("on"); });
    plot.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") { e.preventDefault(); show(idx + 1); } if (e.key === "ArrowLeft") { e.preventDefault(); show(idx - 1); } });
  });

  /* Why-it-works cards: arrow buttons scroll one card */
  var wt = document.querySelector("[data-why-track]");
  if (wt) {
    var step = function (dir) { var c = wt.querySelector(".why-card"); var w = c ? c.getBoundingClientRect().width + 20 : 400; wt.scrollBy({ left: dir * w, behavior: reduceMotion ? "auto" : "smooth" }); };
    var pv = document.querySelector("[data-why-prev]"), nx = document.querySelector("[data-why-next]");
    if (pv) pv.addEventListener("click", function () { step(-1); });
    if (nx) nx.addEventListener("click", function () { step(1); });
  }
})();

/* Fit the hero clip into the first screen on desktops: its width follows the height left under the header. */
(function(){
  var fig=document.querySelector('.hero-vid'); if(!fig) return;
  var stage=fig.querySelector('.hero-stage');
  function fit(){
    if(innerWidth<735){ fig.style.removeProperty('--hero-fit'); return; }
    fig.style.removeProperty('--hero-fit');
    var top=stage.getBoundingClientRect().top+scrollY;
    var cs=getComputedStyle(stage).aspectRatio.split('/');
    var ar=cs.length>1?parseFloat(cs[0])/parseFloat(cs[1]):(2560/1480);
    var bar=fig.querySelector('.claim-bar');
    var extra=bar?bar.getBoundingClientRect().bottom-stage.getBoundingClientRect().bottom:0;
    var h=Math.max(260,innerHeight-top-extra-20);
    fig.style.setProperty('--hero-fit',Math.round(h*ar)+'px');
  }
  fit(); addEventListener('resize',fit); if(document.fonts&&document.fonts.ready) document.fonts.ready.then(fit);
})();
/* Four robots, one motion: the tabs swap the clip; the clip plays only while it is on screen */
(function(){
  var root=document.querySelector('[data-four]'); if(!root) return;
  var v=root.querySelector('[data-four-video]'), tabs=root.querySelectorAll('[data-four-src]'), seen=false;
  function play(){ if(seen){ var p=v.play(); if(p&&p.catch) p.catch(function(){}); } }
  tabs.forEach(function(b){ b.addEventListener('click',function(){
    tabs.forEach(function(t){ t.setAttribute('aria-selected', t===b?'true':'false'); });
    v.poster=b.getAttribute('data-four-poster'); v.src=b.getAttribute('data-four-src'); v.load(); play();
  }); });
  if('IntersectionObserver' in window){
    new IntersectionObserver(function(es){ es.forEach(function(e){ seen=e.isIntersecting; if(seen) play(); else v.pause(); }); },{threshold:.35}).observe(v);
  } else { seen=true; play(); }
})();
