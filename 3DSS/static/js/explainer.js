(function () {
  'use strict';

  var TAU = 2 * Math.PI, RCUT = 3, RCUT2 = RCUT * RCUT;
  var VIEW = { x0: -16, x1: 16, y0: -10, y1: 10 };
  var NX = 48, NY = 30;
  var PW = (VIEW.x1 - VIEW.x0) / NX;
  var SIGMA = 0.25;
  var SPACING = 0.92 * SIGMA;
  var ZMIN = 0, ZMAX = 20;
  var EPS_TERNARY = 1.2;
  var RCUT_TERNARY = 0.8, RCUT_TERNARY2 = RCUT_TERNARY * RCUT_TERNARY;
  var CELL = 1;
  var DEFAULTS = { mode: 'ours', depth: 7, tilt: 22, kernels: false, fx: 5, fy: -0.5 };
  var BACK = { x0: -13, x1: 10.5, y0: -7.5, y1: 7.5, z: 14, tilt: 10 };
  var FRONT_R = 5.2;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function hex(h) { return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; }
  function css(c, a) {
    var r = Math.round(clamp(c[0], 0, 1) * 255), g = Math.round(clamp(c[1], 0, 1) * 255), b = Math.round(clamp(c[2], 0, 1) * 255);
    return a == null ? 'rgb(' + r + ',' + g + ',' + b + ')' : 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }
  function el(tag, cls, parent, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function fmt(v, d) { return (Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d); }

  var BLUE_A = hex('#2a5d9c'), BLUE_B = hex('#69aaea');
  var ORANGE_A = hex('#d8612f'), ORANGE_B = hex('#ffbe73');
  var BG_A = hex('#0c1424'), BG_B = hex('#121d32');

  function bgAt(i, j) { return ((i >> 2) + (j >> 2)) & 1 ? BG_B : BG_A; }

  function patch(surface, cx, cy, z0, tiltDeg, inside, color) {
    var th = tiltDeg * Math.PI / 180, co = Math.cos(th), si = Math.sin(th);
    var out = [], n = Math.ceil(13 / SPACING);
    for (var i = -n; i <= n; i++) {
      for (var j = -n; j <= n; j++) {
        var a = i * SPACING, b = j * SPACING;
        if (!inside(a, b)) continue;
        var c = { surface: surface, a: a, b: b, cx: cx + a * co, cy: cy + b, cz: z0 + a * si, co: co, si: si };
        c.eps = RCUT * SIGMA * Math.abs(si);
        c.zs = c.cz - c.eps; c.ze = c.cz + c.eps;
        c.hx = RCUT * SIGMA * Math.abs(co); c.hy = RCUT * SIGMA;
        c.col = color(a, b);
        out.push(c);
      }
    }
    return out;
  }

  function Scene() {
    this.back = patch(0, (BACK.x0 + BACK.x1) / 2, (BACK.y0 + BACK.y1) / 2, BACK.z, BACK.tilt, function (a, b) {
      return Math.abs(a) <= (BACK.x1 - BACK.x0) / 2 && Math.abs(b) <= (BACK.y1 - BACK.y0) / 2;
    }, function (a, b) {
      var t = clamp((a + 12) / 24, 0, 1);
      var c = mix(BLUE_A, BLUE_B, t);
      var s = 0.06 * Math.sin(b * 0.85 + a * 0.3);
      return [c[0] + s, c[1] + s, c[2] + s];
    });
  }
  Scene.prototype.setFront = function (fx, fy, depth, tilt) {
    this.front = patch(1, fx, fy, depth, tilt, function (a, b) { return a * a + b * b <= FRONT_R * FRONT_R; }, function (a, b) {
      var t = clamp((b + FRONT_R) / (2 * FRONT_R) * 0.75 + (a + FRONT_R) / (2 * FRONT_R) * 0.25, 0, 1);
      return mix(ORANGE_A, ORANGE_B, t);
    });
    this.all = this.back.concat(this.front);
    this.all.sort(function (p, q) { return p.zs - q.zs; });
    var bx = Math.ceil((VIEW.x1 - VIEW.x0) / CELL), by = Math.ceil((VIEW.y1 - VIEW.y0) / CELL);
    var bins = []; for (var k = 0; k < bx * by; k++) bins.push([]);
    this.all.forEach(function (s, idx) {
      var i0 = Math.floor((s.cx - s.hx - VIEW.x0) / CELL), i1 = Math.floor((s.cx + s.hx - VIEW.x0) / CELL);
      var j0 = Math.floor((s.cy - s.hy - VIEW.y0) / CELL), j1 = Math.floor((s.cy + s.hy - VIEW.y0) / CELL);
      for (var j = Math.max(0, j0); j <= Math.min(by - 1, j1); j++) {
        for (var i = Math.max(0, i0); i <= Math.min(bx - 1, i1); i++) bins[j * bx + i].push(s);
      }
    });
    this.bins = bins; this.bx = bx; this.by = by;
  };
  Scene.prototype.candidates = function (x, y) {
    var i = Math.floor((x - VIEW.x0) / CELL), j = Math.floor((y - VIEW.y0) / CELL);
    if (i < 0 || j < 0 || i >= this.bx || j >= this.by) return [];
    return this.bins[j * this.bx + i];
  };

  function hit(s, x, y, rc2) {
    if (Math.abs(s.co) < 1e-4) return null;
    var u = (x - s.cx) / (s.co * SIGMA), v = (y - s.cy) / SIGMA;
    var r2 = u * u + v * v;
    if (r2 >= (rc2 || RCUT2)) return null;
    return { s: s, w: Math.exp(-0.5 * r2), z: s.cz + u * SIGMA * s.si };
  }

  function shadePixel(scene, x, y, bg, mode) {
    var list = scene.candidates(x, y), n = list.length, i, h, s;
    if (mode === 'ternary') {
      var zf = Infinity, hs = [];
      for (i = 0; i < n; i++) { h = hit(list[i], x, y, RCUT_TERNARY2); if (h) { hs.push(h); if (h.z < zf) zf = h.z; } }
      var C = [0, 0, 0], W = 0;
      for (i = 0; i < hs.length; i++) {
        h = hs[i];
        if (h.z <= zf + EPS_TERNARY) { C[0] += h.w * h.s.col[0]; C[1] += h.w * h.s.col[1]; C[2] += h.w * h.s.col[2]; W += h.w; }
      }
      return W > 0 ? [C[0] / W, C[1] / W, C[2] / W] : bg;
    }
    var o0 = 0, o1 = 0, o2 = 0, T = 1, c0 = 0, c1 = 0, c2 = 0, Wl = 0, zmax = -Infinity, a;
    for (i = 0; i < n; i++) {
      s = list[i];
      h = hit(s, x, y);
      if (!h) continue;
      if (Wl > 0 && s.zs > zmax) {
        a = Math.min(1, Wl / TAU);
        o0 += T * a * c0 / Wl; o1 += T * a * c1 / Wl; o2 += T * a * c2 / Wl; T *= 1 - a;
        c0 = c1 = c2 = 0; Wl = 0; zmax = -Infinity;
      }
      zmax = Math.max(zmax, s.ze);
      c0 += h.w * s.col[0]; c1 += h.w * s.col[1]; c2 += h.w * s.col[2]; Wl += h.w;
    }
    if (Wl > 0) { a = Math.min(1, Wl / TAU); o0 += T * a * c0 / Wl; o1 += T * a * c1 / Wl; o2 += T * a * c2 / Wl; T *= 1 - a; }
    return [o0 + T * bg[0], o1 + T * bg[1], o2 + T * bg[2]];
  }

  function mount(root, L, opts) {
    L = L || {};
    var st = {};
    function resetState() { for (var k in DEFAULTS) st[k] = DEFAULTS[k]; st.probe = null; }
    resetState();
    var scene = new Scene();
    var uid = 'xp' + Math.random().toString(36).slice(2, 8);

    root.classList.add('xp');
    var bar = el('div', 'xp-controls', root);
    var seg = el('div', 'xp-seg', bar);
    seg.setAttribute('role', 'group');
    seg.setAttribute('aria-label', L.mode || 'Renderer');
    var modeBtns = {};
    [['ours', L.modeOurs || '3DSS (Ours)'], ['ternary', L.modeTernary || 'Ternary Depth Test']].forEach(function (m) {
      var b = el('button', 'xp-segbtn', seg, m[1]);
      b.type = 'button';
      b.addEventListener('click', function () { st.mode = m[0]; sync(); invalidate(); });
      modeBtns[m[0]] = b;
    });
    function range(label, min, max, step, key, unit) {
      var w = el('label', 'xp-range', bar);
      el('span', 'xp-range-label', w, label);
      var inp = el('input', null, w);
      inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.value = st[key];
      var out = el('output', 'xp-range-val', w);
      inp.addEventListener('input', function () { st[key] = +inp.value; rebuild(); });
      return { inp: inp, out: out, unit: unit || '' };
    }
    var rDepth = range(L.depth || 'Depth', 3, 15, 0.1, 'depth');
    var rTilt = range(L.tilt || 'Tilt', -55, 55, 1, 'tilt', '°');
    var kw = el('label', 'xp-check', bar);
    var kb = el('input', null, kw); kb.type = 'checkbox';
    el('span', null, kw, L.splats || 'Show Kernels');
    kb.addEventListener('change', function () { st.kernels = kb.checked; invalidate(); });
    var reset = el('button', 'xp-reset', bar, L.reset || 'Reset');
    reset.type = 'button';
    reset.addEventListener('click', function () { resetState(); rebuild(); initProbe(); });

    var grid = el('div', 'xp-grid', root);
    var left = el('div', 'xp-col xp-left', grid);
    var right = el('div', 'xp-col xp-right', grid);

    function panel(parent, title, hint, cls) {
      var f = el('figure', 'xp-panel ' + (cls || ''), parent);
      var cap = el('figcaption', 'xp-panel-head', f);
      el('span', 'xp-panel-title', cap, title);
      if (hint) el('span', 'xp-panel-hint', cap, hint);
      return f;
    }
    var sideFig = panel(left, L.sideView || 'View Space', L.sideHint, 'xp-side');
    var side = el('canvas', 'xp-canvas', sideFig);
    side.setAttribute('aria-hidden', 'true');
    var pixFig = panel(left, L.pixelView || 'Screen Space', L.pixelHint, 'xp-pixels');
    var pix = el('canvas', 'xp-canvas', pixFig);
    pix.tabIndex = 0;
    pix.setAttribute('role', 'img');
    pix.setAttribute('aria-label', L.canvasLabel || 'Toy scene');
    pix.setAttribute('aria-describedby', uid + '-sum');

    var rayFig = panel(right, L.rayView || 'Along the Ray', L.rayHint, 'xp-ray');
    var ray = el('canvas', 'xp-canvas', rayFig);
    ray.setAttribute('aria-hidden', 'true');
    var layFig = panel(right, L.layers || 'Surface Layers', null, 'xp-layers');
    if (opts && opts.aside) { opts.aside.classList.add('xp-aside'); right.appendChild(opts.aside); }
    var layBox = el('div', 'xp-layer-box', layFig);
    var sum = el('p', 'xp-sr', layFig);
    sum.id = uid + '-sum';
    sum.setAttribute('aria-live', 'polite');

    var size = { w: 0, ph: 0, sh: 0, rw: 0, dpr: 1 };
    var pixBuf = document.createElement('canvas');
    pixBuf.width = NX; pixBuf.height = NY;
    var pixCtx = pixBuf.getContext('2d');
    var img = pixCtx.createImageData(NX, NY);

    function layout() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.max(200, Math.floor(left.clientWidth));
      var ph = Math.round(w * NY / NX);
      var sh = Math.round(clamp(w * 0.44, 150, 300));
      var rw = Math.max(200, Math.floor(right.clientWidth));
      size = { w: w, ph: ph, sh: sh, rw: rw, dpr: dpr };
      [[pix, w, ph], [side, w, sh], [ray, rw, sh]].forEach(function (c) {
        c[0].style.width = c[1] + 'px'; c[0].style.height = c[2] + 'px';
        c[0].width = Math.round(c[1] * dpr); c[0].height = Math.round(c[2] * dpr);
      });
      invalidate();
    }

    function pxToWorld(cx, cy) { return { x: VIEW.x0 + cx / size.w * (VIEW.x1 - VIEW.x0), y: VIEW.y0 + cy / size.ph * (VIEW.y1 - VIEW.y0) }; }
    function pixelOf(x, y) { return { i: clamp(Math.floor((x - VIEW.x0) / PW), 0, NX - 1), j: clamp(Math.floor((y - VIEW.y0) / PW), 0, NY - 1) }; }
    function pixelCenter(i, j) { return { x: VIEW.x0 + (i + 0.5) * PW, y: VIEW.y0 + (j + 0.5) * PW }; }
    var ZPAD = 14;
    function zToY(z) { return ZPAD + (1 - (z - ZMIN) / (ZMAX - ZMIN)) * (size.sh - 2 * ZPAD - 14); }
    function yToZ(y) { return ZMIN + (1 - (y - ZPAD) / (size.sh - 2 * ZPAD - 14)) * (ZMAX - ZMIN); }
    function xToSide(x) { return (x - VIEW.x0) / (VIEW.x1 - VIEW.x0) * size.w; }

    function initProbe() {
      var c0 = pixelOf(st.fx, st.fy), best = null, bestD = 2;
      for (var j = Math.max(0, c0.j - 3); j <= Math.min(NY - 1, c0.j + 3); j++) {
        for (var i = c0.i; i >= 0; i--) {
          var c = pixelCenter(i, j), t = {};
          shadePixelTrace(scene, c.x, c.y, bgAt(i, j), 'ours', t);
          var front = t.hits.some(function (h) { return h.layer === 0 && h.s.surface === 1; });
          if (!front) break;
          var a = t.layers[0].alpha;
          if (a < 1 && Math.abs(a - 0.5) < bestD) { bestD = Math.abs(a - 0.5); best = { i: i, j: j }; }
        }
      }
      if (!best) best = pixelOf(st.fx - FRONT_R * Math.cos(st.tilt * Math.PI / 180), st.fy);
      st.probe = best;
    }

    function rebuild() {
      scene.setFront(st.fx, st.fy, st.depth, st.tilt);
      sync();
      invalidate();
    }

    function sync() {
      Object.keys(modeBtns).forEach(function (k) {
        modeBtns[k].classList.toggle('is-on', st.mode === k);
        modeBtns[k].setAttribute('aria-pressed', st.mode === k ? 'true' : 'false');
      });
      rDepth.inp.value = st.depth; rDepth.out.textContent = fmt(st.depth, 1);
      rTilt.inp.value = st.tilt; rTilt.out.textContent = Math.round(st.tilt) + rTilt.unit;
      kb.checked = st.kernels;
    }

    var raf = 0;
    function invalidate() { if (!raf) raf = requestAnimationFrame(draw); }

    var trace = null;
    function draw() {
      raf = 0;
      if (!size.w) return;
      var d = img.data, i, j;
      for (j = 0; j < NY; j++) {
        for (i = 0; i < NX; i++) {
          var c = pixelCenter(i, j);
          var col = shadePixel(scene, c.x, c.y, bgAt(i, j), st.mode);
          var o = (j * NX + i) * 4;
          d[o] = clamp(col[0], 0, 1) * 255; d[o + 1] = clamp(col[1], 0, 1) * 255; d[o + 2] = clamp(col[2], 0, 1) * 255; d[o + 3] = 255;
        }
      }
      pixCtx.putImageData(img, 0, 0);
      var pc = pixelCenter(st.probe.i, st.probe.j);
      trace = {};
      trace.out = shadePixelTrace(scene, pc.x, pc.y, bgAt(st.probe.i, st.probe.j), st.mode, trace);
      drawPixels(pc);
      drawSide(pc);
      drawRay();
      drawLayers();
    }

    function drawPixels(pc) {
      var ctx = pix.getContext('2d'), dpr = size.dpr, W = size.w, H = size.ph;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(pixBuf, 0, 0, W, H);
      var cw = W / NX, ch = H / NY;
      ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (var i = 1; i < NX; i++) { ctx.moveTo(Math.round(i * cw) + 0.5, 0); ctx.lineTo(Math.round(i * cw) + 0.5, H); }
      for (var j = 1; j < NY; j++) { ctx.moveTo(0, Math.round(j * ch) + 0.5); ctx.lineTo(W, Math.round(j * ch) + 0.5); }
      ctx.stroke();
      var sx = W / (VIEW.x1 - VIEW.x0), sy = H / (VIEW.y1 - VIEW.y0);
      if (st.kernels) {
        [0, 1].forEach(function (surf) {
          ctx.beginPath();
          scene.all.forEach(function (s) {
            if (s.surface !== surf) return;
            var ex = (s.cx - VIEW.x0) * sx, ey = (s.cy - VIEW.y0) * sy, rx = Math.max(0.5, Math.abs(s.co) * SIGMA * sx);
            ctx.moveTo(ex + rx, ey);
            ctx.ellipse(ex, ey, rx, SIGMA * sy, 0, 0, TAU);
          });
          ctx.strokeStyle = surf ? 'rgba(255,220,190,0.40)' : 'rgba(200,225,255,0.28)';
          ctx.lineWidth = 0.6;
          ctx.stroke();
        });
      }
      (trace.hits || []).forEach(function (h) {
        ctx.beginPath();
        ctx.arc((h.s.cx - VIEW.x0) * sx, (h.s.cy - VIEW.y0) * sy, 1.6, 0, TAU);
        ctx.fillStyle = 'rgba(255,255,255,' + (0.25 + 0.7 * h.w) + ')';
        ctx.fill();
      });
      var rc = (st.mode === 'ternary' ? RCUT_TERNARY : RCUT) * SIGMA;
      ctx.beginPath();
      ctx.ellipse((pc.x - VIEW.x0) * sx, (pc.y - VIEW.y0) * sy, rc * sx, rc * sy, 0, 0, TAU);
      ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
      var px = st.probe.i * cw, py = st.probe.j * ch;
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#000';
      ctx.strokeRect(px - 1, py - 1, cw + 2, ch + 2);
      ctx.lineWidth = 2; ctx.strokeStyle = '#fff';
      ctx.strokeRect(px, py, cw, ch);
      if (hover && (hover.i !== st.probe.i || hover.j !== st.probe.j)) {
        ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.strokeRect(hover.i * cw + 0.5, hover.j * ch + 0.5, cw - 1, ch - 1);
      }
    }

    function drawSide(pc) {
      var ctx = side.getContext('2d'), dpr = size.dpr, W = size.w, H = size.sh;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      var yCam = zToY(0);
      ctx.strokeStyle = 'rgba(160,185,220,0.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, yCam + 0.5); ctx.lineTo(W, yCam + 0.5); ctx.stroke();
      ctx.fillStyle = 'rgba(160,185,220,0.75)'; ctx.font = '11px Inter, system-ui, sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(L.camera || 'Camera', 6, yCam + 3);
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('z', 6, ZPAD + 8);
      ctx.beginPath(); ctx.moveTo(16, ZPAD + 18); ctx.lineTo(16, yCam - 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(12, ZPAD + 24); ctx.lineTo(16, ZPAD + 16); ctx.lineTo(20, ZPAD + 24); ctx.stroke();
      var rx = xToSide(pc.x);
      ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath(); ctx.moveTo(rx + 0.5, yCam); ctx.lineTo(rx + 0.5, ZPAD); ctx.stroke(); ctx.setLineDash([]);
      var kx = W / (VIEW.x1 - VIEW.x0), kz = (zToY(0) - zToY(1));
      var covering = [];
      (trace.hits || []).forEach(function (h) { covering.push(h.s); });
      scene.all.forEach(function (s) {
        var dy = s.cy - pc.y;
        if (Math.abs(dy) > SPACING * 0.5 + 1e-6) return;
        var cx = xToSide(s.cx), cy = zToY(s.cz);
        var tx = kx * SIGMA * s.co, tz = -kz * SIGMA * s.si, len = Math.sqrt(tx * tx + tz * tz);
        var thick = clamp(len * 0.45, 1.2, 4);
        var cov = covering.indexOf(s) >= 0;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.atan2(tz, tx));
        ctx.scale(1, thick / Math.max(len, 1));
        var g = ctx.createRadialGradient(0, 0, 0, 0, 0, len);
        g.addColorStop(0, css(s.col, cov ? 0.95 : 0.7));
        g.addColorStop(0.75, css(s.col, cov ? 0.45 : 0.28));
        g.addColorStop(1, css(s.col, 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, len, 0, TAU); ctx.fill();
        ctx.restore();
        if (cov) {
          ctx.save();
          ctx.translate(cx, cy); ctx.rotate(Math.atan2(tz, tx));
          ctx.beginPath(); ctx.ellipse(0, 0, len, thick, 0, 0, TAU);
          ctx.lineWidth = 0.8; ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.stroke();
          ctx.restore();
        }
      });
      (trace.hits || []).forEach(function (h) {
        ctx.beginPath(); ctx.arc(rx, zToY(h.z), 1.8, 0, TAU);
        ctx.fillStyle = 'rgba(255,255,255,' + (0.3 + 0.7 * h.w) + ')'; ctx.fill();
      });
    }

    function rayDepthMap(hits, extra) {
      var iv = hits.map(function (h) { return [h.s.zs, h.s.ze]; });
      if (extra) iv.push(extra);
      iv.sort(function (p, q) { return p[0] - q[0]; });
      var seg = [];
      iv.forEach(function (v) {
        var last = seg[seg.length - 1];
        if (last && v[0] <= last[1]) last[1] = Math.max(last[1], v[1]); else seg.push([v[0], v[1]]);
      });
      seg.forEach(function (s) { if (s[1] - s[0] < 1e-3) { s[0] -= 0.05; s[1] += 0.05; } });
      var yBot = zToY(0), yTop = ZPAD + 14, lead = 16, n = seg.length;
      var gap = clamp((yBot - yTop) * 0.2, 22, 44);
      var band = clamp((yBot - lead - yTop - gap * (n - 1)) / n, 8, 90);
      var bands = [], y = yBot - lead;
      seg.forEach(function (s) { bands.push({ z0: s[0], z1: s[1], y0: y, y1: y - band }); y -= band + gap; });
      function map(z) {
        var b0 = bands[0];
        if (z < b0.z0) return yBot - lead * clamp(z / Math.max(b0.z0, 1e-6), 0, 1);
        for (var k = 0; k < bands.length; k++) {
          var b = bands[k];
          if (z <= b.z1) {
            if (z >= b.z0) return b.y0 + (z - b.z0) / (b.z1 - b.z0) * (b.y1 - b.y0);
            var p = bands[k - 1];
            return p.y1 + (z - p.z1) / (b.z0 - p.z1) * (b.y0 - p.y1);
          }
        }
        return bands[bands.length - 1].y1;
      }
      return { map: map, bands: bands };
    }

    function drawRay() {
      var ctx = ray.getContext('2d'), dpr = size.dpr, W = size.rw, H = size.sh;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      var hits = (trace.hits || []).slice();
      var x0 = 34, x1 = W - 12, ax = x0 - 10;
      var dm = hits.length ? rayDepthMap(hits, st.mode === 'ternary' ? [trace.zf, trace.zf + EPS_TERNARY] : null) : null;
      var zToY = dm ? dm.map : function (z) { return z <= 0 ? ZPAD + (size.sh - 2 * ZPAD - 14) : ZPAD; };
      ctx.strokeStyle = 'rgba(160,185,220,0.35)'; ctx.lineWidth = 1;
      var breaks = [];
      if (dm) for (var bk = 1; bk < dm.bands.length; bk++) breaks.push((dm.bands[bk - 1].y1 + dm.bands[bk].y0) / 2);
      var yA = zToY(0);
      ctx.beginPath();
      breaks.forEach(function (yb) { ctx.moveTo(ax, yA); ctx.lineTo(ax, yb + 3); yA = yb - 3; });
      ctx.moveTo(ax, yA); ctx.lineTo(ax, ZPAD);
      breaks.forEach(function (yb) {
        ctx.moveTo(ax - 4, yb + 5); ctx.lineTo(ax + 4, yb + 1);
        ctx.moveTo(ax - 4, yb - 1); ctx.lineTo(ax + 4, yb - 5);
      });
      ctx.stroke();
      ctx.fillStyle = 'rgba(160,185,220,0.75)'; ctx.font = '11px Inter, system-ui, sans-serif';
      ctx.save(); ctx.translate(12, (zToY(0) + ZPAD) / 2); ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center'; ctx.fillText('z', 0, 0); ctx.restore();
      ctx.textAlign = 'left';
      if (!hits.length) {
        ctx.fillStyle = 'rgba(200,210,225,0.75)'; ctx.font = '13px Inter, system-ui, sans-serif';
        ctx.fillText(L.noCover ? L.noCover.split(':')[0] : 'No Surfel', x0, H / 2);
        return;
      }
      if (st.mode !== 'ternary') hits.sort(function (p, q) { return p.s.zs - q.s.zs; });
      else hits.sort(function (p, q) { return p.s.zs - q.s.zs; });
      var n = hits.length, slot = (x1 - x0) / n, bw = clamp(slot * 0.55, 1.2, 7);
      function bx(k) { return x0 + (k + 0.5) * slot; }
      var LAB = 'rgba(230,236,245,0.9)';
      if (st.mode === 'ternary') {
        var y0 = zToY(trace.zf), y1 = zToY(trace.zf + EPS_TERNARY);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(x0 - 4, y1, x1 - x0 + 8, y0 - y1);
        ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(x0 - 4, y0); ctx.lineTo(x1 + 4, y0); ctx.moveTo(x0 - 4, y1); ctx.lineTo(x1 + 4, y1); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = LAB; ctx.font = '600 11px Inter, system-ui, sans-serif';
        ctx.fillText(L.kept || 'Kept', x0, y1 - 4);
      } else {
        var start = 0;
        trace.layers.forEach(function (ly, k) {
          var members = [];
          hits.forEach(function (h, idx) { if (h.layer === k) members.push(idx); });
          if (!members.length) return;
          var a = Math.min.apply(null, members), b = Math.max.apply(null, members);
          var top = zToY(ly.ze), bot = zToY(ly.zs);
          var left = bx(a) - slot / 2, right = bx(b) + slot / 2;
          ctx.fillStyle = css(ly.C, 0.16);
          ctx.fillRect(left, top, right - left, bot - top);
          ctx.strokeStyle = css(ly.C, 0.7); ctx.lineWidth = 1;
          ctx.strokeRect(left + 0.5, top + 0.5, right - left - 1, bot - top - 1);
          ctx.fillStyle = LAB; ctx.font = '600 11px Inter, system-ui, sans-serif';
          var label = (L.layer || 'Layer') + ' ' + (k + 1);
          var tx = clamp(left + 3, x0, W - ctx.measureText(label).width - 4);
          ctx.fillText(label, tx, top - 4 < 11 ? bot + 12 : top - 4);
          if (k > 0) {
            var prev = trace.layers[k - 1];
            var yg = zToY(prev.ze);
            ctx.setLineDash([2, 3]); ctx.strokeStyle = 'rgba(120,220,140,0.85)';
            ctx.beginPath(); ctx.moveTo(start, yg); ctx.lineTo(left, yg); ctx.stroke(); ctx.setLineDash([]);
            ctx.fillStyle = 'rgba(140,225,160,0.95)'; ctx.font = '11px Inter, system-ui, sans-serif';
            ctx.fillText(L.gap || 'Gap', start + 4, yg + 13);
          }
          start = right;
        });
      }
      hits.forEach(function (h, k) {
        var x = bx(k), yS = zToY(h.s.zs), yE = zToY(h.s.ze);
        var ok = st.mode !== 'ternary' || h.kept;
        var col = ok ? css(h.s.col, 0.35 + 0.65 * h.w) : 'rgba(140,150,165,0.35)';
        ctx.strokeStyle = col; ctx.lineWidth = bw;
        ctx.beginPath(); ctx.moveTo(x, yS); ctx.lineTo(x, Math.min(yE, yS - 1)); ctx.stroke();
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x - bw, yS); ctx.lineTo(x + bw, yS); ctx.moveTo(x - bw, yE); ctx.lineTo(x + bw, yE); ctx.stroke();
        ctx.beginPath(); ctx.arc(x, zToY(h.z), Math.max(1.2, bw * 0.35), 0, TAU);
        ctx.fillStyle = ok ? '#fff' : 'rgba(200,205,215,0.6)'; ctx.fill();
      });
    }

    function swatch(parent, c, cls) {
      var s = el('span', 'xp-swatch' + (cls ? ' ' + cls : ''), parent);
      s.style.background = css(c);
      return s;
    }

    function drawLayers() {
      layBox.innerHTML = '';
      var t = trace, lines = [];
      if (!t.layers.length) {
        el('p', 'xp-empty', layBox, L.noCover || 'No surfel covers this pixel.');
      }
      t.layers.forEach(function (ly, k) {
        var row = el('div', 'xp-layer', layBox);
        var head = el('div', 'xp-layer-head', row);
        swatch(head, ly.C);
        el('span', 'xp-layer-name', head, st.mode === 'ternary' ? (L.kept || 'Kept') : (L.layer || 'Layer') + ' ' + (k + 1));
        var eq = el('span', 'xp-layer-eq', head);
        if (st.mode === 'ternary') {
          eq.innerHTML = '<i>W</i> = ' + fmt(ly.W, 2) + ', opaque: <i>&alpha;</i> = 1';
        } else {
          eq.innerHTML = '<i>&alpha;</i><sub>' + (k + 1) + '</sub> = min(1, ' + fmt(ly.W, 2) + ' / 2<i>&pi;</i>) = <b>' + fmt(ly.alpha, 2) + '</b>';
        }
        var ratio = ly.W / TAU, SC = 1.25;
        var meter = el('div', 'xp-meter', row);
        var fill = el('div', 'xp-meter-fill', meter);
        fill.style.width = (Math.min(ratio, 1) / SC * 100).toFixed(2) + '%';
        fill.style.background = css(ly.C);
        if (ratio > 1) {
          var over = el('div', 'xp-meter-over', meter);
          over.style.left = (100 / SC).toFixed(2) + '%';
          over.style.width = ((Math.min(ratio, SC) - 1) / SC * 100).toFixed(2) + '%';
        }
        var tick = el('div', 'xp-meter-tick', meter);
        tick.style.left = (100 / SC).toFixed(2) + '%';
        if (k === 0) {
          var scale = el('div', 'xp-meter-scale', row);
          el('span', null, scale, 'W = 0');
          var two = el('span', 'xp-meter-2pi', scale, 'W = 2\u03c0');
          two.style.left = (100 / SC).toFixed(2) + '%';
        }
        lines.push((st.mode === 'ternary' ? 'Opaque layer' : 'Layer ' + (k + 1)) + ': W ' + fmt(ly.W, 2) + ', alpha ' + fmt(ly.alpha, 2));
      });
      var comp = el('div', 'xp-comp', layBox);
      var ch = el('div', 'xp-comp-head', comp);
      el('span', 'xp-layer-name', ch, L.pixel || 'Pixel');
      var eq2 = el('span', 'xp-layer-eq', ch);
      eq2.innerHTML = st.mode === 'ternary' ? '' : '<i>C</i><sub>out</sub> = &Sigma;<sub><i>k</i></sub> <i>T&#772;</i><sub><i>k</i></sub> <i>&alpha;</i><sub><i>k</i></sub> <i>C&#770;</i><sub><i>k</i></sub>';
      var row2 = el('div', 'xp-comp-row', comp);
      var strip = el('div', 'xp-strip', row2);
      t.layers.forEach(function (ly) {
        var share = ly.T * ly.alpha;
        if (share <= 0.0005) return;
        var s = el('span', null, strip);
        s.style.flexGrow = String(share);
        s.style.background = css(ly.C);
      });
      if (t.Tend > 0.0005) {
        var rest = el('span', 'xp-strip-bg', strip);
        rest.style.flexGrow = String(t.Tend);
        rest.title = L.background || 'Background';
      }
      swatch(row2, t.out, 'xp-swatch-big');
      var legend = el('div', 'xp-comp-legend', comp);
      t.layers.forEach(function (ly, k) {
        if (st.mode === 'ternary') return;
        el('span', null, legend, (L.layer || 'Layer') + ' ' + (k + 1) + ': ' + fmt(ly.T * ly.alpha * 100, 0) + '%');
      });
      if (t.Tend > 0.0005) el('span', null, legend, (L.background || 'Background') + ': ' + fmt(t.Tend * 100, 0) + '%');
      if (st.mode === 'ternary') el('p', 'xp-note', layBox, L.ternaryNote || '');
      sum.textContent = 'Pixel ' + (st.probe.i + 1) + ', ' + (st.probe.j + 1) + '. ' + (lines.length ? lines.join('. ') : (L.noCover || '')) + '.';
    }

    var hover = null, drag = null;
    function frontHit(x, y) {
      var co = Math.cos(st.tilt * Math.PI / 180);
      var a = (x - st.fx) / co, b = y - st.fy;
      return a * a + b * b <= (FRONT_R + 0.8) * (FRONT_R + 0.8);
    }
    function local(e, c) { var r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

    pix.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      var p = local(e, pix), w = pxToWorld(p.x, p.y);
      drag = { kind: frontHit(w.x, w.y) ? 'maybe' : 'probe', sx: p.x, sy: p.y, fx: st.fx, fy: st.fy, w0: w };
      try { pix.setPointerCapture(e.pointerId); } catch (err) { }
      if (drag.kind === 'probe') { st.probe = pixelOf(w.x, w.y); invalidate(); }
    });
    pix.addEventListener('pointermove', function (e) {
      var p = local(e, pix), w = pxToWorld(p.x, p.y);
      hover = pixelOf(w.x, w.y);
      if (drag) {
        if (drag.kind === 'maybe' && Math.abs(p.x - drag.sx) + Math.abs(p.y - drag.sy) > 4) drag.kind = 'patch';
        if (drag.kind === 'patch') {
          st.fx = clamp(drag.fx + (w.x - drag.w0.x), VIEW.x0 + 2, VIEW.x1 - 2);
          st.fy = clamp(drag.fy + (w.y - drag.w0.y), VIEW.y0 + 2, VIEW.y1 - 2);
          scene.setFront(st.fx, st.fy, st.depth, st.tilt);
        } else if (drag.kind === 'probe') {
          st.probe = pixelOf(w.x, w.y);
        }
      }
      pix.style.cursor = drag && drag.kind === 'patch' ? 'grabbing' : (frontHit(w.x, w.y) ? 'grab' : 'crosshair');
      invalidate();
    });
    function endDrag(e) {
      if (!drag) return;
      if (drag.kind === 'maybe' && e.type === 'pointerup') {
        var p = local(e, pix), w = pxToWorld(p.x, p.y);
        st.probe = pixelOf(w.x, w.y);
      }
      drag = null;
      invalidate();
    }
    pix.addEventListener('pointerup', endDrag);
    pix.addEventListener('pointercancel', endDrag);
    pix.addEventListener('pointerleave', function () { if (!drag) { hover = null; invalidate(); } });
    pix.addEventListener('keydown', function (e) {
      var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!d) return;
      e.preventDefault();
      if (e.shiftKey) {
        st.fx = clamp(st.fx + d[0] * 0.5, VIEW.x0 + 2, VIEW.x1 - 2);
        st.fy = clamp(st.fy + d[1] * 0.5, VIEW.y0 + 2, VIEW.y1 - 2);
        scene.setFront(st.fx, st.fy, st.depth, st.tilt);
      } else {
        st.probe = { i: clamp(st.probe.i + d[0], 0, NX - 1), j: clamp(st.probe.j + d[1], 0, NY - 1) };
      }
      invalidate();
    });

    var sdrag = null;
    side.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      var p = local(e, side);
      var x = VIEW.x0 + p.x / size.w * (VIEW.x1 - VIEW.x0), z = yToZ(p.y);
      var co = Math.cos(st.tilt * Math.PI / 180), si = Math.sin(st.tilt * Math.PI / 180);
      var a = (x - st.fx) * co + (z - st.depth) * si, n = -(x - st.fx) * si + (z - st.depth) * co;
      if (Math.abs(a) <= FRONT_R + 1 && Math.abs(n) <= 2.2) {
        sdrag = { x0: x, z0: z, fx: st.fx, depth: st.depth };
        try { side.setPointerCapture(e.pointerId); } catch (err) { }
      } else {
        st.probe = { i: pixelOf(x, 0).i, j: st.probe.j };
        invalidate();
      }
    });
    side.addEventListener('pointermove', function (e) {
      var p = local(e, side);
      var x = VIEW.x0 + p.x / size.w * (VIEW.x1 - VIEW.x0), z = yToZ(p.y);
      if (!sdrag) {
        var co = Math.cos(st.tilt * Math.PI / 180), si = Math.sin(st.tilt * Math.PI / 180);
        var a = (x - st.fx) * co + (z - st.depth) * si, n = -(x - st.fx) * si + (z - st.depth) * co;
        side.style.cursor = Math.abs(a) <= FRONT_R + 1 && Math.abs(n) <= 2.2 ? 'grab' : 'crosshair';
        return;
      }
      side.style.cursor = 'grabbing';
      st.depth = clamp(sdrag.depth + (z - sdrag.z0), 3, 15);
      st.fx = clamp(sdrag.fx + (x - sdrag.x0), VIEW.x0 + 2, VIEW.x1 - 2);
      rebuild();
    });
    function endSide() { sdrag = null; }
    side.addEventListener('pointerup', endSide);
    side.addEventListener('pointercancel', endSide);

    var ro = window.ResizeObserver ? new ResizeObserver(function () { layout(); }) : null;
    if (ro) { ro.observe(left); ro.observe(right); } else window.addEventListener('resize', layout);
    scene.setFront(st.fx, st.fy, st.depth, st.tilt);
    initProbe();
    sync();
    layout();
    return { state: st, scene: scene, redraw: invalidate };
  }

  function shadePixelTrace(scene, x, y, bg, mode, holder) {
    var list = scene.candidates(x, y), i, h, hits = [], layers = [];
    holder.hits = hits; holder.layers = layers; holder.mode = mode; holder.bg = bg;
    if (mode === 'ternary') {
      var zf = Infinity;
      for (i = 0; i < list.length; i++) { h = hit(list[i], x, y, RCUT_TERNARY2); if (h) { hits.push(h); if (h.z < zf) zf = h.z; } }
      var C = [0, 0, 0], W = 0;
      hits.forEach(function (q) {
        q.kept = q.z <= zf + EPS_TERNARY;
        if (q.kept) { C[0] += q.w * q.s.col[0]; C[1] += q.w * q.s.col[1]; C[2] += q.w * q.s.col[2]; W += q.w; }
      });
      holder.zf = zf;
      if (W > 0) layers.push({ W: W, alpha: 1, C: [C[0] / W, C[1] / W, C[2] / W], T: 1 });
      holder.Tend = W > 0 ? 0 : 1;
      return W > 0 ? [C[0] / W, C[1] / W, C[2] / W] : bg.slice();
    }
    var Co = [0, 0, 0], T = 1, Cl = [0, 0, 0], Wl = 0, zmax = -Infinity, k = 0, start = 0;
    function flush() {
      var a = Math.min(1, Wl / TAU);
      layers.push({ W: Wl, alpha: a, C: [Cl[0] / Wl, Cl[1] / Wl, Cl[2] / Wl], T: T, zs: start, ze: zmax });
      Co[0] += T * a * Cl[0] / Wl; Co[1] += T * a * Cl[1] / Wl; Co[2] += T * a * Cl[2] / Wl;
      T *= 1 - a; k++;
    }
    for (i = 0; i < list.length; i++) {
      var s = list[i];
      h = hit(s, x, y);
      if (!h) continue;
      if (Wl > 0 && s.zs > zmax) { flush(); Cl = [0, 0, 0]; Wl = 0; zmax = -Infinity; }
      if (Wl === 0) start = s.zs;
      zmax = Math.max(zmax, s.ze);
      Cl[0] += h.w * s.col[0]; Cl[1] += h.w * s.col[1]; Cl[2] += h.w * s.col[2];
      Wl += h.w;
      h.layer = k;
      hits.push(h);
    }
    if (Wl > 0) flush();
    holder.Tend = T;
    return [Co[0] + T * bg[0], Co[1] + T * bg[1], Co[2] + T * bg[2]];
  }

  window.SplatExplainer = { mount: mount, _shade: shadePixel, _Scene: Scene };
})();
