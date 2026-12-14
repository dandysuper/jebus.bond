(function () {
  "use strict";

  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // live clock, Asia/Almaty
  var clock = document.getElementById("clock");
  function tick() {
    clock.textContent = "ALMT " + new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Almaty", hour: "2-digit", minute: "2-digit", hour12: false
    }).format(new Date());
  }
  try { tick(); setInterval(tick, 5000); } catch (e) { clock.remove(); }

  // headings: each word slides up from behind a mask
  $$("[data-split]").forEach(function (el) {
    var words = el.textContent.trim().split(/\s+/);
    el.textContent = "";
    words.forEach(function (w, i) {
      var m = document.createElement("span"), s = document.createElement("span");
      m.className = "m"; s.textContent = w; s.style.setProperty("--i", i);
      m.appendChild(s); el.appendChild(m);
      if (i < words.length - 1) el.appendChild(document.createTextNode(" "));
    });
  });

  var seen = new IntersectionObserver(function (list) {
    list.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add("in"); seen.unobserve(e.target); }
    });
  }, { rootMargin: "0px 0px -2% 0px" });
  $$("[data-split], [data-rise]").forEach(function (el) { seen.observe(el); });

  // the skills sentence lights up word by word as you scroll
  var lit = document.querySelector("[data-light]"), litWords = [];
  (function wrap(node) {
    Array.prototype.slice.call(node.childNodes).forEach(function (n) {
      if (n.nodeType !== 3) return n.tagName === "U" ? (n.classList.add("w"), litWords.push(n)) : wrap(n);
      var f = document.createDocumentFragment();
      n.textContent.split(/( +)/).forEach(function (t) {
        if (!t.trim()) return f.appendChild(document.createTextNode(t));
        var s = document.createElement("span"); s.className = "w"; s.textContent = t; f.appendChild(s); litWords.push(s);
      });
      node.replaceChild(f, n);
    });
  })(lit);

  var tiles = $$(".tile");
  function onScroll() {
    var vh = innerHeight, r = lit.getBoundingClientRect();
    var p = (vh * 0.85 - r.top) / (vh * 0.45 + r.height * 0.4);
    litWords.forEach(function (w, i) { w.classList.toggle("on", p * litWords.length > i + 0.5); });
    if (!still && innerWidth > 760) {
      var t = tiles[0].parentNode.getBoundingClientRect();
      var q = Math.max(-1, Math.min(1, (t.top + t.height / 2 - vh / 2) / vh));
      tiles.forEach(function (el, i) { el.style.setProperty("--y", (q * i * 3).toFixed(2) + "rem"); });
    }
  }
  var queued = false;
  addEventListener("scroll", function () {
    if (queued) return; queued = true;
    requestAnimationFrame(function () { queued = false; onScroll(); });
  }, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();

  // runs a frame loop only while the element is on screen
  function loop(el, draw) {
    var id = 0;
    function frame(t) { draw(t); id = requestAnimationFrame(frame); }
    new IntersectionObserver(function (l) {
      cancelAnimationFrame(id); id = 0;
      if (!l[l.length - 1].isIntersecting) return;
      if (still) draw(0); else id = requestAnimationFrame(frame);
    }).observe(el);
  }

  // thin breathing arcs on both sides
  $$(".arcs").forEach(function (c) {
    var g = c.getContext("2d"), rgb = "255,255,255", peak = c.dataset.arcs === "dark" ? 0.4 : 1;
    loop(c, function (t) {
      var w = c.clientWidth, h = c.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
      if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
      var fade = g.createLinearGradient(0, h * 0.06, 0, h * 0.97);
      fade.addColorStop(0, "rgba(" + rgb + ",0)"); fade.addColorStop(0.35, "rgba(" + rgb + ",1)");
      fade.addColorStop(0.65, "rgba(" + rgb + ",1)"); fade.addColorStop(1, "rgba(" + rgb + ",0)");
      g.strokeStyle = fade;
      for (var i = 0; i < 5; i++) {
        var a = t / 2600 + i * 0.9;
        var top = w * (0.15 + 0.012 * Math.sin(a)), mid = w * (0.0 + 0.022 * Math.sin(a * 0.8 + 1)), end = w * (0.16 + 0.015 * Math.cos(a * 0.7));
        g.globalAlpha = peak * (i < 2 ? 1 : 0.4); g.lineWidth = i < 2 ? 1.5 : 1;
        [0, 1].forEach(function (side) {
          var x = function (v) { return side ? w - v : v; };
          g.beginPath(); g.moveTo(x(top), h * 0.04);
          g.bezierCurveTo(x(mid), h * 0.34, x(mid), h * 0.68, x(end), h * 0.99); g.stroke();
        });
      }
      g.globalAlpha = 1;
    });
  });

  // moving belt: a card gets its tick when it crosses the blue line
  var belt = document.querySelector(".belt"), row = belt.firstElementChild;
  $$("li", row).forEach(function (li) {
    li.insertAdjacentHTML("afterbegin", '<i><svg aria-hidden="true"><use href="#tick"/></svg></i>');
  });
  var count = row.children.length;
  for (var k = 0; k < 2; k++) {
    $$("li", row).slice(0, count).forEach(function (li) {
      var copy = li.cloneNode(true); copy.setAttribute("aria-hidden", "true"); row.appendChild(copy);
    });
  }
  var x = 0, last = 0;
  loop(belt, function (t) {
    var step = row.children[1].offsetLeft - row.children[0].offsetLeft, span = step * count;
    var dt = Math.min(50, t - last); last = t;
    x = still ? step * 2 : (x + dt * 0.045) % span;
    row.style.transform = "translate3d(" + -x + "px,0,0)";
    var line = belt.clientWidth / 2 + x;
    for (var i = 0; i < row.children.length; i++) {
      row.children[i].classList.toggle("done", (i + 0.94) * step < line);
    }
  });
})();
