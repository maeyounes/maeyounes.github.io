(function () {
  'use strict';

  var GAP = 10;
  var LABEL_H = 28;
  var THUMB_LABEL_H = 20;
  var SPEEDS = [0.25, 0.5, 1];
  var ROLE_CLASS = { ours: 'is-ours', gt: 'is-gt', baseline: 'is-baseline', channel: 'is-channel', stage: 'is-stage', variant: 'is-variant' };

  var DEFAULT_TEXT = {
    grid: 'Grid', slider: 'Slider', focus: 'Focus', lens: 'Magnifier', play: 'Play', pause: 'Pause',
    prevFrame: 'Previous Frame', nextFrame: 'Next Frame', frame: 'Frame', speed: 'Speed',
    left: 'Left', right: 'Right', channel: 'Channel', swap: 'Swap Sides', loading: 'Loading Video',
    error: 'This video could not be played in this browser.', views: 'View',
    focusHint: 'Click a Panel to Enlarge It', backHint: 'Click to Return to the Grid',
    imgError: 'This image could not be loaded.', region: 'Interactive Comparison', divider: 'Slider Divider'
  };

  var hasVFC = typeof HTMLVideoElement !== 'undefined' &&
    'requestVideoFrameCallback' in HTMLVideoElement.prototype;

  function el(tag, cls, parent, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function svgIcon(name) {
    var paths = {
      play: '<path d="M7 4.5v15l12.5-7.5z"/>',
      pause: '<path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z"/>',
      prev: '<path d="M6 5h2.4v14H6zM19 5v14L9.5 12z"/>',
      next: '<path d="M15.6 5H18v14h-2.4zM5 5v14l9.5-7z"/>',
      lens: '<circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" stroke-width="2.2"/>' +
            '<path d="M15 15l5 5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
      swap: '<path d="M7 7h11l-3-3M17 17H6l3 3" fill="none" stroke="currentColor" stroke-width="2" ' +
            'stroke-linecap="round" stroke-linejoin="round"/>'
    };
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + paths[name] + '</svg>';
  }

  function MosaicPlayer(container, spec, opts) {
    opts = opts || {};
    this.opts = {
      views: opts.views || ['grid', 'slider', 'focus'],
      view: opts.view || 'grid',
      toolbar: opts.toolbar !== false,
      transport: opts.transport === undefined ? 'full' : opts.transport,
      lens: opts.lens !== false,
      labels: opts.labels !== false,
      autoplay: opts.autoplay !== false,
      maxHeight: opts.maxHeight || null,
      onFrame: opts.onFrame || null,
      onInteract: opts.onInteract || null,
      title: opts.title || null,
      toolbarExtra: opts.toolbarExtra || null,
      maxScale: opts.maxScale || null,
      label: opts.label || null
    };
    var base = (window.SITE_TEXT && window.SITE_TEXT.player) || {};
    this.T = {};
    for (var k in DEFAULT_TEXT) this.T[k] = base[k] || DEFAULT_TEXT[k];

    this.container = container;
    this.view = this.opts.views.indexOf(this.opts.view) >= 0 ? this.opts.view : this.opts.views[0];
    this.frame = 0;
    this.speed = 1;
    this.zoom = 3;
    this.divider = 0.5;
    this.lensOn = false;
    this.lensHeld = false;
    this.pointer = null;
    this.playing = false;
    this.wantPlay = this.opts.autoplay;
    this.active = false;
    this.alive = true;
    this.dirty = true;
    this.hasContent = false;
    this.seeking = false;
    this.queuedFrame = null;
    this.pendingFrame = null;
    this.resumeAfterSeek = false;
    this.lastVFC = 0;
    this.rects = [];
    this.W = 0; this.H = 0;
    this._listeners = [];
    this.visible = true;
    this.imgs = {};

    this._bindAll();
    this._build();
    this._applySpec(spec, false);
    this._observe();
    this._raf = requestAnimationFrame(this._tick);
  }

  var P = MosaicPlayer.prototype;

  P._bindAll = function () {
    var self = this;
    ['_tick', '_onVFC', '_onKeyShift', '_onResize'].forEach(function (n) { self[n] = self[n].bind(self); });
  };

  P._on = function (target, type, fn, o) {
    target.addEventListener(type, fn, o);
    this._listeners.push([target, type, fn, o]);
  };

  P._build = function () {
    var self = this, T = this.T;
    var root = this.root = el('div', 'mp');
    root.tabIndex = 0;
    root.setAttribute('role', 'group');
    if (this.opts.toolbar) {
      var tb = this.toolbar = el('div', 'mp-toolbar', root);
      if (this.opts.title) el('div', 'mp-title', tb, this.opts.title);
      if (this.opts.views.length > 1) {
        var seg = this.viewSeg = el('div', 'mp-seg', tb);
        seg.setAttribute('role', 'group');
        seg.setAttribute('aria-label', T.views);
        this.viewBtns = {};
        this.opts.views.forEach(function (v) {
          var b = el('button', 'mp-segbtn', seg, T[v]);
          b.type = 'button';
          b.title = T[v] + ' (' + v.charAt(0).toUpperCase() + ')';
          b.addEventListener('click', function () { self.setView(v); self._interact(); });
          self.viewBtns[v] = b;
        });
      }
      this.pickers = el('div', 'mp-pickers', tb);
      if (this.opts.toolbarExtra) tb.appendChild(this.opts.toolbarExtra);
      el('div', 'mp-spacer', tb);
      if (this.opts.lens) {
        var lb = this.lensBtn = el('button', 'mp-lensbtn', tb);
        lb.type = 'button';
        lb.title = T.lens + ' (hold Shift, or press L)';
        lb.setAttribute('aria-pressed', 'false');
        lb.innerHTML = svgIcon('lens') + '<span class="mp-lenslabel"></span>';
        lb.addEventListener('click', function () { self.toggleLens(); self._interact(); });
      }
    }

    var stage = this.stage = el('div', 'mp-stage', root);
    var video = this.video = el('video', 'mp-video', stage);
    video.muted = true;
    video.defaultMuted = true;
    video.loop = true;
    video.playsInline = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    video.setAttribute('loop', '');
    video.setAttribute('preload', 'metadata');
    video.setAttribute('disablepictureinpicture', '');
    video.setAttribute('aria-hidden', 'true');
    video.tabIndex = -1;
    this.canvas = el('canvas', 'mp-canvas', stage);
    this.ctx = this.canvas.getContext('2d');
    this.labelLayer = el('div', 'mp-labels', stage);
    this.status = el('div', 'mp-status', stage);
    this.status.hidden = true;

    var div = this.dividerEl = el('div', 'mp-divider', stage);
    div.tabIndex = 0;
    div.setAttribute('role', 'slider');
    div.setAttribute('aria-label', T.divider);
    div.setAttribute('aria-valuemin', '0');
    div.setAttribute('aria-valuemax', '100');
    el('div', 'mp-divider-knob', div).innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7l-5 5 5 5M15 7l5 5-5 5" fill="none" ' +
      'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    div.hidden = true;

    if (this.opts.transport) this._buildTransport(root);
    this.container.appendChild(root);

    this._on(video, 'loadedmetadata', function () { self._onMeta(); });
    this._on(video, 'loadeddata', function () { self.frameDirty = true; self.dirty = true; self._setStatus(null); });
    this._on(video, 'seeked', function () { self.frameDirty = true; self._onSeeked(); });
    this._on(video, 'play', function () {
      self.playing = true; self._predBase = { f: self.frame, t: performance.now() };
      self._syncButtons(); self._startVFC();
    });
    this._on(video, 'playing', function () { self._predBase = { f: self.frame, t: performance.now() }; });
    this._on(video, 'pause', function () { self.playing = false; self._syncButtons(); });
    this._on(video, 'error', function () {
      if (!self.active || !video.getAttribute('src')) return;
      self._setStatus(self.T.error, true);
    });

    this._on(stage, 'pointermove', function (e) { self._onPointerMove(e); });
    this._on(stage, 'pointerdown', function (e) { self._onPointerDown(e); });
    this._on(stage, 'pointerup', function (e) { self._onPointerUp(e); });
    this._on(stage, 'pointercancel', function (e) { self._onPointerUp(e); });
    this._on(stage, 'pointerleave', function () {
      if (!self.dragDivider) { self.pointer = null; self.dirty = true; self._syncCursor(); }
    });
    this._on(stage, 'pointerenter', function () { self._interact(); });
    this._on(stage, 'click', function (e) { self._onClick(e); });
    this._on(stage, 'wheel', function (e) { self._onWheel(e); }, { passive: false });
    this._on(div, 'keydown', function (e) {
      var step = e.shiftKey ? 0.1 : 0.02;
      if (e.key === 'ArrowLeft') self.divider = clamp(self.divider - step, 0, 1);
      else if (e.key === 'ArrowRight') self.divider = clamp(self.divider + step, 0, 1);
      else if (e.key === 'Home') self.divider = 0;
      else if (e.key === 'End') self.divider = 1;
      else return;
      e.preventDefault(); e.stopPropagation();
      self.dirty = true; self._placeDivider();
    });

    this._on(window, 'keydown', this._onKeyShift);
    this._on(window, 'keyup', this._onKeyShift);
    this._on(root, 'keydown', function (e) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      var t = e.target || {}, tag = (t.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if ((tag === 'BUTTON' || tag === 'A') && (e.key === ' ' || e.key === 'Enter')) return;
      if (t !== root && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
      if (self.handleKey(e)) e.preventDefault();
    });
    this._on(window, 'blur', function () { self.lensHeld = false; self.dirty = true; });
    this._on(document, 'visibilitychange', function () {
      if (document.hidden && self.playing) { self.hiddenPaused = true; self.video.pause(); }
      else if (!document.hidden && self.hiddenPaused) { self.hiddenPaused = false; self.play(); }
    });
  };

  P._buildTransport = function (root) {
    var self = this, T = this.T, mini = this.opts.transport === 'mini';
    var tr = this.transportEl = el('div', 'mp-transport' + (mini ? ' is-mini' : ''), root);
    var pb = this.playBtn = el('button', 'mp-btn mp-play', tr);
    pb.type = 'button';
    pb.addEventListener('click', function () { self.togglePlay(); self._interact(); });
    if (!mini) {
      var b1 = el('button', 'mp-btn', tr); b1.type = 'button';
      b1.innerHTML = svgIcon('prev'); b1.title = T.prevFrame + ' (,)'; b1.setAttribute('aria-label', T.prevFrame);
      b1.addEventListener('click', function () { self.step(-1); self._interact(); });
      var b2 = el('button', 'mp-btn', tr); b2.type = 'button';
      b2.innerHTML = svgIcon('next'); b2.title = T.nextFrame + ' (.)'; b2.setAttribute('aria-label', T.nextFrame);
      b2.addEventListener('click', function () { self.step(1); self._interact(); });
    }
    var sc = this.scrub = el('div', 'mp-scrub', tr);
    sc.tabIndex = 0;
    sc.setAttribute('role', 'slider');
    sc.setAttribute('aria-label', T.frame);
    this.scrubFill = el('div', 'mp-scrub-fill', sc);
    this.scrubThumb = el('div', 'mp-scrub-thumb', sc);
    this.counter = el('div', 'mp-counter', tr);
    if (!mini) {
      var sp = el('div', 'mp-speeds', tr);
      sp.setAttribute('role', 'group');
      sp.setAttribute('aria-label', T.speed);
      this.speedBtns = SPEEDS.map(function (s) {
        var b = el('button', 'mp-chip', sp, s + 'x'); b.type = 'button';
        b.title = T.speed + ' ' + s + 'x';
        b.addEventListener('click', function () { self.setSpeed(s); self._interact(); });
        return b;
      });
    }
    var wasPlaying = false;
    function frameAt(e) {
      var r = sc.getBoundingClientRect();
      return Math.round(clamp((e.clientX - r.left) / r.width, 0, 1) * (self.N - 1));
    }
    this._on(sc, 'pointerdown', function (e) {
      if (e.button !== 0) return;
      self._interact();
      self.scrubbing = true;
      wasPlaying = self.playing || self.wantPlay;
      self.wantPlay = false;
      self.video.pause();
      try { sc.setPointerCapture(e.pointerId); } catch (err) { }
      self.seekTo(frameAt(e));
      e.preventDefault();
    });
    this._on(sc, 'pointermove', function (e) { if (self.scrubbing) self.seekTo(frameAt(e)); });
    function end() {
      if (!self.scrubbing) return;
      self.scrubbing = false;
      if (wasPlaying) self._resumeWhenSeeked();
    }
    this._on(sc, 'pointerup', end);
    this._on(sc, 'pointercancel', end);
    this._on(sc, 'keydown', function (e) {
      var d = { ArrowLeft: -1, ArrowRight: 1, PageDown: -10, PageUp: 10 }[e.key];
      if (e.key === 'Home') { self.pause(); self.seekTo(0); }
      else if (e.key === 'End') { self.pause(); self.seekTo(self.N - 1); }
      else if (d) { self.step(d); }
      else return;
      e.preventDefault(); e.stopPropagation();
    });
  };

  P._applySpec = function (spec, keep) {
    var self = this;
    var prevKeys = this.tiles ? this.tiles.map(function (t) { return t.key; }) : null;
    var prevPair = this.pair ? [this.tiles[this.pair[0]].key, this.tiles[this.pair[1]].key] : null;
    var prevFocus = this.tiles && this.tiles[this.focusIdx] ? this.tiles[this.focusIdx].key : null;
    this.spec = spec;
    this.isImages = !spec.src && (spec.tiles || []).length > 0 && spec.tiles.every(function (t) { return !!t.src; });
    this.N = this.isImages ? 1 : (spec.frames || 200);
    this.fps = spec.fps || 25;
    this.tiles = (spec.tiles || []).slice();
    if (this.isImages) {
      this.tiles = this.tiles.map(function (t, i) {
        return Object.assign({}, t, { x: i * spec.width, y: 0, w: spec.width, h: spec.height });
      });
    }
    if (!this.tiles.length) {
      this.tiles = [{ key: 'all', label: spec.title || '', role: 'ours', x: 0, y: 0, w: spec.width, h: spec.height }];
    }
    var idx = function (key) {
      for (var i = 0; i < self.tiles.length; i++) if (self.tiles[i].key === key) return i;
      return -1;
    };
    var pair = null;
    if (keep && prevPair && idx(prevPair[0]) >= 0 && idx(prevPair[1]) >= 0) pair = [idx(prevPair[0]), idx(prevPair[1])];
    if (!pair && spec.default_pair && idx(spec.default_pair[0]) >= 0 && idx(spec.default_pair[1]) >= 0) {
      pair = [idx(spec.default_pair[0]), idx(spec.default_pair[1])];
    }
    if (!pair) {
      var o = 0;
      for (var i = 0; i < this.tiles.length; i++) if (this.tiles[i].role === 'ours') { o = i; break; }
      pair = [o, o === 0 ? Math.min(1, this.tiles.length - 1) : 0];
    }
    this.pair = pair;
    var f = keep && prevFocus ? idx(prevFocus) : -1;
    if (f < 0) f = pair[0];
    this.focusIdx = f;
    this.aspect = this.tiles[0].w / this.tiles[0].h;
    this._gridStructure();
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', (spec.title ? spec.title + ': ' : '') +
      this.tiles.map(function (t) { return t.label; }).join(', '));
    this.root.setAttribute('aria-label', (this.opts.label || spec.title || this.T.region));
    if (this.transportEl) this.transportEl.hidden = this.isImages;

    this.poster = null;
    if (!this.isImages && spec.poster && !(keep && this.hasContent)) {
      var img = new Image();
      img.onload = function () { if (self.poster === img) self.dirty = true; };
      img.src = spec.poster;
      this.poster = img;
    }
    if (prevKeys === null || keep !== true || prevKeys.join('|') !== this.tiles.map(function (t) { return t.key; }).join('|')) {
      this._buildPickers();
    } else {
      this._syncPickers();
    }
    this._syncButtons();
    this._layout();
  };

  P._gridStructure = function () {
    var t = this.tiles, i;
    this.matrix = null;
    var g = this.spec.extra && this.spec.extra.grid;
    if (g && g.rows && g.cols && g.rows.length > 1) {
      var key = function (r) { return typeof r === 'string' ? r : String(r.key); };
      var lab = function (r) { return typeof r === 'string' ? r : (r.label || String(r.key)); };
      var rk = g.rows.map(key), ck = g.cols.map(key);
      var ok = t.every(function (x) { return rk.indexOf(String(x.row)) >= 0 && ck.indexOf(String(x.col)) >= 0; });
      if (ok) {
        for (i = 0; i < t.length; i++) {
          t[i] = Object.assign({}, t[i], { row: rk.indexOf(String(t[i].row)), col: ck.indexOf(String(t[i].col)) });
        }
        this.matrix = { rows: g.rows.map(lab), cols: g.cols.map(lab) };
      }
    }
    var hasRC = t.every(function (x) { return typeof x.row === 'number' && typeof x.col === 'number'; });
    if (!hasRC) {
      var ys = [], xs = [];
      t.forEach(function (x) { if (ys.indexOf(x.y) < 0) ys.push(x.y); if (xs.indexOf(x.x) < 0) xs.push(x.x); });
      ys.sort(function (a, b) { return a - b; });
      xs.sort(function (a, b) { return a - b; });
      if (ys.length > 1) {
        for (i = 0; i < t.length; i++) { t[i] = Object.assign({}, t[i], { row: ys.indexOf(t[i].y), col: xs.indexOf(t[i].x) }); }
        hasRC = true;
      }
    }
    this.multiRow = hasRC && t.some(function (x) { return x.row > 0; });
    if (this.multiRow) {
      this.gridRows = 1 + Math.max.apply(null, t.map(function (x) { return x.row; }));
      this.gridCols = 1 + Math.max.apply(null, t.map(function (x) { return x.col; }));
    }
  };

  P.setSource = function (spec, o) {
    o = o || {};
    var keep = !!o.keepFrame;
    var f = this.frame;
    var wasPlaying = this.playing || this.wantPlay;
    this._applySpec(spec, keep);
    if (this.active) {
      this.wantPlay = wasPlaying;
      this.pendingFrame = keep ? f : 0;
      this._load();
    } else if (!keep) {
      this.frame = 0;
    }
    this.dirty = true;
  };

  P.activate = function () {
    if (this.active || !this.alive) return;
    this.active = true;
    this.pendingFrame = this.frame || null;
    this._load();
  };

  P._load = function () {
    if (this.isImages) { this._loadImages(); return; }
    var v = this.video;
    this.seeking = false;
    this.queuedFrame = null;
    this.lastVFC = 0;
    v.defaultPlaybackRate = this.speed;
    v.src = this.spec.src;
    v.playbackRate = this.speed;
    try { v.load(); } catch (e) { }
    this._setStatus(this.T.loading, false, true);
    var self = this;
    clearTimeout(this._loadTimer);
    this._loadTimer = setTimeout(function () { if (self.video.readyState < 2) self.dirty = true; }, 4000);
  };

  P._loadImages = function () {
    var self = this;
    this.tiles.forEach(function (t) {
      if (self.imgs[t.src]) return;
      var im = new Image();
      im.decoding = 'async';
      im.onload = function () { self.dirty = true; self._wake(); };
      im.onerror = function () { im._failed = true; self._setStatus(self.T.imgError, true); };
      im.src = t.src;
      self.imgs[t.src] = im;
    });
    this.dirty = true;
  };

  P.deactivate = function () {
    if (!this.active) return;
    this.active = false;
    if (this.isImages) return;
    var v = this.video;
    try { v.pause(); } catch (e) { }
    v.removeAttribute('src');
    try { v.load(); } catch (e) { }
    this.playing = false;
    this._syncButtons();
  };

  P.destroy = function () {
    if (!this.alive) return;
    this.deactivate();
    this.alive = false;
    cancelAnimationFrame(this._raf);
    if (this._vfcId && this.video.cancelVideoFrameCallback) this.video.cancelVideoFrameCallback(this._vfcId);
    clearTimeout(this._loadTimer);
    clearTimeout(this._seekTimer);
    this._listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2], l[3]); });
    this._listeners = [];
    if (this._ro) this._ro.disconnect();
    if (this._io) this._io.disconnect();
    if (this.root.parentNode) this.root.parentNode.removeChild(this.root);
  };

  P._onMeta = function () {
    var self = this;
    var f = this.pendingFrame;
    this.pendingFrame = null;
    if (f != null && f > 0) {
      this.resumeAfterSeek = this.wantPlay;
      this.seekTo(f, true);
    } else if (this.wantPlay) {
      this.play();
    } else {
      this.seekTo(this.frame || 0, true);
    }
    this.dirty = true;
    setTimeout(function () { if (self.alive && self.video.readyState < 2 && !self.playing) self.seekTo(self.frame, true); }, 600);
  };

  P.play = function () {
    if (this.isImages) { this.wantPlay = false; return; }
    this.wantPlay = true;
    if (!this.active) { this._syncButtons(); return; }
    if (!this.visible) { this.offscreenPaused = true; this._syncButtons(); return; }
    this.video.playbackRate = this.speed;
    var p = this.video.play();
    var self = this;
    if (p && p.catch) p.catch(function (e) {
      if (e && e.name === 'NotAllowedError') { self.wantPlay = false; self._syncButtons(); }
    });
    this._syncButtons();
  };

  P.pause = function () {
    this.wantPlay = false;
    this.resumeAfterSeek = false;
    if (!this.active) { this._syncButtons(); return; }
    var wasPlaying = this.playing;
    var f = this._shownFrame();
    this.video.pause();
    if (wasPlaying) {
      this.seekTo(f, true);
    }
    this._syncButtons();
  };

  P._shownFrame = function () {
    if (!this.playing) return this.frame;
    if (hasVFC && performance.now() - this.lastVFC < 250) return this.frame;
    return this._frameFromTime();
  };

  P.togglePlay = function () { if (this.playing || this.wantPlay) this.pause(); else this.play(); };

  P.step = function (d) {
    var base = this._shownFrame();
    if (this.playing || this.wantPlay) { this.wantPlay = false; this.video.pause(); }
    this.seekTo(base + d);
  };

  P.setSpeed = function (s) {
    this.speed = s;
    this.video.defaultPlaybackRate = s;
    this.video.playbackRate = s;
    this._syncButtons();
  };

  P.seekTo = function (f, internal) {
    f = ((Math.round(f) % this.N) + this.N) % this.N;
    this.frame = f;
    this.dirty = true;
    this._updateTransport();
    if (!this.active) return;
    if (this.video.readyState < 1) { this.pendingFrame = f; return; }
    if (this.seeking) { this.queuedFrame = f; return; }
    this.seeking = true;
    var self = this;
    clearTimeout(this._seekTimer);
    this._seekTimer = setTimeout(function () { if (self.seeking) self._onSeeked(); }, 1500);
    try { this.video.currentTime = (f + 0.5) / this.fps; } catch (e) { this.seeking = false; }
  };

  P._onSeeked = function () {
    this.seeking = false;
    clearTimeout(this._seekTimer);
    this.dirty = true;
    if (this.queuedFrame != null) {
      var q = this.queuedFrame;
      this.queuedFrame = null;
      this.seekTo(q);
      return;
    }
    if (this.resumeAfterSeek && !this.scrubbing) {
      this.resumeAfterSeek = false;
      this.play();
    }
  };

  P._resumeWhenSeeked = function () {
    if (this.seeking || this.queuedFrame != null) this.resumeAfterSeek = true;
    else this.play();
  };

  P._frameFromTime = function () {
    return clamp(Math.floor(this.video.currentTime * this.fps + 1e-3), 0, this.N - 1);
  };

  P._wrapFrame = function (t) {
    var f = Math.floor(t * this.fps + 0.5);
    return ((f % this.N) + this.N) % this.N;
  };

  P._pickFrame = function (mediaTime) {
    var N = this.N, fm = this._wrapFrame(mediaTime), fc = this._frameFromTime();
    var now = performance.now(), pick = fm;
    function dist(a, b) { var d = Math.abs(a - b) % N; return Math.min(d, N - d); }
    if (dist(fm, fc) > 2) {
      var base = this._predBase;
      if (base) {
        var pred = (base.f + Math.round((now - base.t) / 1000 * this.fps * this.speed)) % N;
        pick = dist(fm, pred) <= dist(fc, pred) ? fm : fc;
      } else {
        pick = fc;
      }
    }
    this._predBase = { f: pick, t: now };
    return pick;
  };

  P._startVFC = function () {
    if (!hasVFC || this._vfcId) return;
    this._vfcId = this.video.requestVideoFrameCallback(this._onVFC);
  };

  P._onVFC = function (now, meta) {
    this._vfcId = 0;
    if (!this.alive) return;
    this.lastVFC = performance.now();
    if (this.playing && !this.seeking && !this.scrubbing) {
      this.frame = this._pickFrame(meta.mediaTime);
    }
    this.frameDirty = true;
    this.dirty = true;
    if (this.active) this._vfcId = this.video.requestVideoFrameCallback(this._onVFC);
  };

  P._tick = function () {
    if (!this.alive) return;
    if (!this.visible && !this.dragDivider) { this._raf = 0; return; }
    this._raf = requestAnimationFrame(this._tick);
    if (this.playing && !this.seeking && !this.scrubbing) {
      if (!hasVFC || performance.now() - this.lastVFC > 250) {
        var ff = this._frameFromTime();
        if (ff !== this.frame) {
          this.frame = ff;
          this.frameDirty = true;
          this.dirty = true;
        }
      }
    }
    if (this.dirty) {
      this.dirty = false;
      this._draw();
      this._updateTransport();
    }
  };

  P._wake = function () {
    if (this.alive && !this._raf) this._raf = requestAnimationFrame(this._tick);
  };

  P.setView = function (v) {
    if (this.opts.views.indexOf(v) < 0) return;
    this.view = v;
    this._buildPickers();
    this._syncButtons();
    this._layout();
  };

  P.toggleLens = function (on) {
    this.lensOn = on === undefined ? !this.lensOn : !!on;
    this._syncButtons();
    this._syncCursor();
    this.dirty = true;
  };

  P.setPair = function (a, b) {
    this.pair = [a, b];
    this._syncPickers();
    this._layoutLabels();
    this.dirty = true;
  };

  P._lensVisible = function () {
    return this.opts.lens && (this.lensOn || this.lensHeld) && this.pointer && this._hit(this.pointer) &&
      !this.dragDivider;
  };

  P._onKeyShift = function (e) {
    if (e.key !== 'Shift') return;
    var held = e.type === 'keydown';
    if (held !== this.lensHeld) { this.lensHeld = held; this.dirty = true; this._syncCursor(); }
  };

  P._stagePoint = function (e) {
    var r = this.stage.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  P._hit = function (p) {
    for (var i = 0; i < this.rects.length; i++) {
      var r = this.rects[i];
      if (r.kind === 'thumb') continue;
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
        return { rect: r, u: (p.x - r.x) / r.w, v: (p.y - r.y) / r.h };
      }
    }
    return null;
  };

  P._hitAny = function (p) {
    for (var i = 0; i < this.rects.length; i++) {
      var r = this.rects[i];
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return r;
    }
    return null;
  };

  P._onPointerMove = function (e) {
    this.pointer = this._stagePoint(e);
    if (e.shiftKey !== this.lensHeld && e.pointerType === 'mouse') this.lensHeld = e.shiftKey;
    if (this.dragDivider) this._dividerFromPointer();
    this.dirty = true;
    this._syncCursor();
  };

  P._onPointerDown = function (e) {
    this._interact();
    this.pointer = this._stagePoint(e);
    if (this.view === 'slider' && e.button === 0) {
      var r = this._hitAny(this.pointer);
      if (r && r.kind === 'slider') {
        this.dragDivider = true;
        try { this.stage.setPointerCapture(e.pointerId); } catch (err) { }
        this._dividerFromPointer();
        e.preventDefault();
      }
    }
    this.downAt = this.pointer;
  };

  P._onPointerUp = function () {
    if (this.dragDivider) { this.dragDivider = false; this.dirty = true; }
  };

  P._dividerFromPointer = function () {
    var r = this.rects[0];
    if (!r || r.kind !== 'slider') return;
    this.divider = clamp((this.pointer.x - r.x) / r.w, 0, 1);
    this._placeDivider();
    this.dirty = true;
  };

  P._onClick = function (e) {
    if (!this.pointer || this.view === 'slider') return;
    if (this.downAt && Math.abs(this.downAt.x - this.pointer.x) + Math.abs(this.downAt.y - this.pointer.y) > 6) return;
    var r = this._hitAny(this._stagePoint(e));
    if (!r || this.opts.views.indexOf('focus') < 0) return;
    if (this.view === 'grid') { this.focusIdx = r.i; this.setView('focus'); }
    else if (this.view === 'focus') {
      if (r.kind === 'thumb') { this.focusIdx = r.i; this._layout(); }
      else if (r.kind === 'main' && this.opts.views.indexOf('grid') >= 0) this.setView('grid');
    }
  };

  P._onWheel = function (e) {
    if (!this._lensVisible()) return;
    e.preventDefault();
    var d = e.deltaY || e.deltaX;
    if (!d) return;
    this.zoom = clamp(this.zoom * (d > 0 ? 1 / 1.15 : 1.15), 1.5, 8);
    this._syncButtons();
    this.dirty = true;
  };

  P._interact = function () { if (this.opts.onInteract) this.opts.onInteract(this); };

  P._syncCursor = function () {
    var c = '';
    var p = this.pointer;
    if (p) {
      var r = this._hitAny(p);
      if (this._lensVisible()) c = 'crosshair';
      else if (this.view === 'slider' && r) c = 'ew-resize';
      else if (r && this.opts.views.indexOf('focus') >= 0) {
        if (this.view === 'grid' || r.kind === 'thumb') c = 'zoom-in';
        else if (this.view === 'focus' && r.kind === 'main') c = 'zoom-out';
      }
    }
    if (c !== this._cursor) { this._cursor = c; this.stage.style.cursor = c; }
  };

  P.handleKey = function (e) {
    var k = e.key;
    if (!this.isImages) {
      if (k === ' ' || k === 'Spacebar' || k === 'k' || k === 'K') { this.togglePlay(); return true; }
      if (k === ',' || k === '<') { this.step(-1); return true; }
      if (k === '.' || k === '>') { this.step(1); return true; }
      if ((k === 'ArrowLeft' || k === 'ArrowRight') && !(this.playing || this.wantPlay)) {
        this.step(k === 'ArrowLeft' ? -1 : 1); return true;
      }
    } else if ((k === 'ArrowLeft' || k === 'ArrowRight') && this.view === 'slider') {
      this.divider = clamp(this.divider + (k === 'ArrowLeft' ? -0.04 : 0.04), 0, 1);
      this.dirty = true; this._placeDivider(); return true;
    }
    if ((k === 'l' || k === 'L') && this.opts.lens) { this.toggleLens(); return true; }
    if ((k === 'g' || k === 'G') && this.opts.views.indexOf('grid') >= 0 && this.opts.views.length > 1) { this.setView('grid'); return true; }
    if ((k === 's' || k === 'S') && this.opts.views.indexOf('slider') >= 0) { this.setView('slider'); return true; }
    if ((k === 'f' || k === 'F') && this.opts.views.indexOf('focus') >= 0) { this.setView('focus'); return true; }
    return false;
  };

  P._buildPickers = function () {
    if (!this.pickers) return;
    var self = this;
    this.pickers.innerHTML = '';
    this.pickerEls = null;
    if (this.view !== 'slider' || this.tiles.length < 2) { this.pickers.hidden = true; return; }
    this.pickers.hidden = false;
    if (this.matrix) { this._buildMatrixPickers(); return; }
    if (this.tiles.length === 2) {
      var sw0 = el('button', 'mp-btn mp-swap', this.pickers);
      sw0.type = 'button';
      sw0.innerHTML = svgIcon('swap');
      sw0.title = this.T.swap;
      sw0.setAttribute('aria-label', this.T.swap);
      sw0.addEventListener('click', function () { self.setPair(self.pair[1], self.pair[0]); self._interact(); });
      return;
    }
    var useSelect = this.tiles.length > 5 || (this.stage && this.stage.clientWidth > 0 && this.stage.clientWidth < 560);
    function picker(side) {
      var wrap = el('div', 'mp-picker', self.pickers);
      el('span', 'mp-picker-side', wrap, side === 0 ? self.T.left : self.T.right);
      if (useSelect) {
        var s = el('select', 'mp-select', wrap);
        s.setAttribute('aria-label', side === 0 ? self.T.left : self.T.right);
        self.tiles.forEach(function (t, i) { var o = el('option', null, s, t.label); o.value = String(i); });
        s.addEventListener('change', function () {
          var p = self.pair.slice(); p[side] = +s.value; self.setPair(p[0], p[1]); self._interact();
        });
        return { select: s };
      }
      var chips = self.tiles.map(function (t, i) {
        var b = el('button', 'mp-chip ' + (ROLE_CLASS[t.role] || ''), wrap, t.label);
        b.type = 'button';
        b.addEventListener('click', function () {
          var p = self.pair.slice(); p[side] = i; self.setPair(p[0], p[1]); self._interact();
        });
        return b;
      });
      return { chips: chips };
    }
    var a = picker(0);
    var sw = el('button', 'mp-btn mp-swap', this.pickers);
    sw.type = 'button';
    sw.innerHTML = svgIcon('swap');
    sw.title = this.T.swap;
    sw.setAttribute('aria-label', this.T.swap);
    sw.addEventListener('click', function () { self.setPair(self.pair[1], self.pair[0]); self._interact(); });
    var b = picker(1);
    this.pickerEls = [a, b];
    this._syncPickers();
  };

  P._buildMatrixPickers = function () {
    var self = this, M = this.matrix;
    function tileAt(r, c) {
      for (var i = 0; i < self.tiles.length; i++) if (self.tiles[i].row === r && self.tiles[i].col === c) return i;
      return -1;
    }
    function group(label, items, onPick) {
      var wrap = el('div', 'mp-picker', self.pickers);
      el('span', 'mp-picker-side', wrap, label);
      return items.map(function (txt, i) {
        var b = el('button', 'mp-chip', wrap, txt);
        b.type = 'button';
        b.addEventListener('click', function () { onPick(i); self._interact(); });
        return b;
      });
    }
    function cur() {
      var A = self.tiles[self.pair[0]], B = self.tiles[self.pair[1]];
      return { c: A.col, ra: A.row, rb: B.col === A.col ? B.row : (A.row === 0 ? 1 : 0) };
    }
    function set(c, ra, rb) {
      var a = tileAt(ra, c), b = tileAt(rb, c);
      if (a >= 0 && b >= 0) self.setPair(a, b);
    }
    var colChips = group(this.T.channel || 'Channel', M.cols, function (i) { var k = cur(); set(i, k.ra, k.rb); });
    var aChips = group(this.T.left, M.rows, function (i) { var k = cur(); set(k.c, i, k.rb); });
    var sw = el('button', 'mp-btn mp-swap', this.pickers);
    sw.type = 'button';
    sw.innerHTML = svgIcon('swap');
    sw.title = this.T.swap;
    sw.setAttribute('aria-label', this.T.swap);
    sw.addEventListener('click', function () { self.setPair(self.pair[1], self.pair[0]); self._interact(); });
    var bChips = group(this.T.right, M.rows, function (i) { var k = cur(); set(k.c, k.ra, i); });
    this.pickerEls = [{ matrix: true, col: colChips, a: aChips, b: bChips, cur: cur }];
    var k = cur();
    set(k.c, k.ra, k.rb);
    this._syncPickers();
  };

  P._syncPickers = function () {
    var self = this;
    if (!this.pickerEls) return;
    if (this.pickerEls[0] && this.pickerEls[0].matrix) {
      var m = this.pickerEls[0], k = m.cur();
      [[m.col, k.c], [m.a, k.ra], [m.b, k.rb]].forEach(function (g) {
        g[0].forEach(function (b, i) { b.classList.toggle('is-on', i === g[1]); b.setAttribute('aria-pressed', i === g[1] ? 'true' : 'false'); });
      });
      return;
    }
    this.pickerEls.forEach(function (pk, side) {
      if (pk.select) pk.select.value = String(self.pair[side]);
      if (pk.chips) pk.chips.forEach(function (c, i) {
        c.classList.toggle('is-on', i === self.pair[side]);
        c.setAttribute('aria-pressed', i === self.pair[side] ? 'true' : 'false');
      });
    });
  };

  P._syncButtons = function () {
    var self = this;
    if (this.viewBtns) {
      Object.keys(this.viewBtns).forEach(function (v) {
        self.viewBtns[v].classList.toggle('is-on', v === self.view);
        self.viewBtns[v].setAttribute('aria-pressed', v === self.view ? 'true' : 'false');
      });
    }
    if (this.lensBtn) {
      this.lensBtn.classList.toggle('is-on', this.lensOn);
      this.lensBtn.setAttribute('aria-pressed', this.lensOn ? 'true' : 'false');
      this.lensBtn.querySelector('.mp-lenslabel').textContent =
        this.T.lens + ' ' + (Math.round(this.zoom * 10) / 10) + 'x';
    }
    if (this.playBtn) {
      var on = this.playing || this.wantPlay;
      this.playBtn.innerHTML = svgIcon(on ? 'pause' : 'play');
      this.playBtn.title = (on ? this.T.pause : this.T.play) + ' (Space)';
      this.playBtn.setAttribute('aria-label', on ? this.T.pause : this.T.play);
    }
    if (this.speedBtns) {
      this.speedBtns.forEach(function (b, i) { b.classList.toggle('is-on', SPEEDS[i] === self.speed); });
    }
    if (this.root) this.root.setAttribute('data-view', this.view);
  };

  P._updateTransport = function () {
    if (this._lastFrameShown !== this.frame) {
      this._lastFrameShown = this.frame;
      if (this.opts.onFrame) this.opts.onFrame(this.frame, this);
    }
    if (!this.scrub) return;
    var t = this.N > 1 ? this.frame / (this.N - 1) : 0;
    var pct = (t * 100).toFixed(3) + '%';
    this.scrubFill.style.width = pct;
    this.scrubThumb.style.left = pct;
    this.scrub.setAttribute('aria-valuenow', String(this.frame + 1));
    this.scrub.setAttribute('aria-valuemin', '1');
    this.scrub.setAttribute('aria-valuemax', String(this.N));
    var txt = this.T.frame + ' ' + (this.frame + 1) + ' / ' + this.N;
    if (this.counter.textContent !== txt) this.counter.textContent = txt;
  };

  P._setStatus = function (msg, isError, quiet) {
    if (!msg) { this.status.hidden = true; return; }
    this.status.textContent = msg;
    this.status.className = 'mp-status' + (isError ? ' is-error' : '') + (quiet ? ' is-quiet' : '');
    this.status.hidden = false;
  };

  P._observe = function () {
    var self = this;
    if (window.ResizeObserver) {
      this._ro = new ResizeObserver(function () { self._onResize(); });
      this._ro.observe(this.stage);
    }
    this._on(window, 'resize', this._onResize);
    if (window.IntersectionObserver) {
      this._io = new IntersectionObserver(function (entries) {
        var vis = entries[entries.length - 1].isIntersecting;
        self.visible = vis;
        if (vis) { self.dirty = true; self._wake(); }
        if (!vis && self.playing) { self.offscreenPaused = true; self.video.pause(); }
        else if (vis && self.offscreenPaused) { self.offscreenPaused = false; if (self.wantPlay) self.play(); }
        else if (vis && self.wantPlay && self.active && !self.playing && !self.seeking &&
                 self.video.readyState >= 1) { self.play(); }
      }, { threshold: 0.02 });
      this._io.observe(this.stage);
    }
  };

  P._onResize = function () {
    var w = this.stage.clientWidth;
    if (w !== this._lastW || window.innerHeight !== this._lastVH) this._layout();
  };

  P._maxH = function () {
    var m = this.opts.maxHeight;
    if (typeof m === 'function') return m();
    if (typeof m === 'number') return m;
    return Math.max(300, Math.min(780, window.innerHeight - 190));
  };

  P._tileCap = function () {
    var k = this.opts.maxScale;
    return k && this.spec && this.spec.height ? this.spec.height * k : Infinity;
  };

  P._layout = function () {
    var W = this.stage.clientWidth || this.container.clientWidth || 800;
    this._lastW = W;
    this._lastVH = window.innerHeight;
    var maxH = this._maxH();
    var a = this.aspect, n = this.tiles.length, rects = [], H = 0, self = this;
    var lab = this.opts.labels ? LABEL_H : 0;

    if (this.view === 'grid' && this.matrix && W >= 640 && lab) {
      var mr = this.gridRows, mc = this.gridCols, gut = W >= 1100 ? 132 : 104;
      var mtw = (W - gut - GAP * (mc - 1)) / mc;
      var mlim = Math.max(maxH, 520);
      if ((mtw / a) * mr + GAP * (mr - 1) + lab > mlim) mtw = ((mlim - lab - GAP * (mr - 1)) / mr) * a;
      mtw = Math.floor(Math.max(60, mtw));
      var mth = Math.floor(mtw / a);
      var mx0 = Math.floor((W - (gut + mc * mtw + GAP * (mc - 1))) / 2) + gut;
      for (var mi = 0; mi < n; mi++) {
        var mt = this.tiles[mi];
        rects.push({ i: mi, kind: 'grid', x: mx0 + mt.col * (mtw + GAP), y: lab + mt.row * (mth + GAP), w: mtw, h: mth });
      }
      this.matrixGeom = { x0: mx0, gut: gut, tw: mtw, th: mth };
      H = lab + mr * mth + GAP * (mr - 1);
    } else if (this.view === 'grid') {
      this.matrixGeom = null;
      var rows, cols, pos;
      if (this.multiRow) {
        rows = this.gridRows; cols = this.gridCols;
        pos = function (i) { return [self.tiles[i].row, self.tiles[i].col]; };
      } else {
        var best = null;
        [n, Math.min(n, 2)].forEach(function (c, ci) {
          var r = Math.ceil(n / c);
          var sw = (W - GAP * (c - 1)) / c;
          var sh = ((maxH - r * lab - GAP * (r - 1)) / r) * a;
          var s = Math.min(sw, sh) * (ci === 0 ? 1.25 : 1);
          if (!best || s > best.s + 0.5) best = { s: s, c: c, r: r };
        });
        cols = best.c; rows = best.r;
        pos = function (i) { return [Math.floor(i / cols), i % cols]; };
      }
      var tw = (W - GAP * (cols - 1)) / cols;
      var th = tw / a;
      var limitH = this.multiRow ? Math.max(maxH, 520) : maxH;
      var hNeeded = rows * (th + lab) + GAP * (rows - 1);
      if (hNeeded > limitH) {
        th = Math.max(80, (limitH - rows * lab - GAP * (rows - 1)) / rows);
        tw = th * a;
      }
      if (th > this._tileCap()) { th = this._tileCap(); tw = th * a; }
      tw = Math.floor(tw); th = Math.floor(tw / a);
      var gridW = cols * tw + GAP * (cols - 1);
      var x0 = Math.floor((W - gridW) / 2);
      for (var i = 0; i < n; i++) {
        var rc = pos(i);
        var inRow = this.multiRow ? cols : Math.min(cols, n - rc[0] * cols);
        var rowX0 = x0 + Math.floor(((cols - inRow) * (tw + GAP)) / 2);
        rects.push({ i: i, kind: 'grid', x: rowX0 + rc[1] * (tw + GAP), y: rc[0] * (th + lab + GAP) + lab, w: tw, h: th });
      }
      H = rows * (th + lab) + GAP * (rows - 1);
    } else if (this.view === 'slider') {
      var sh2 = Math.min(maxH - lab, W / a, this._tileCap());
      var sw2 = Math.floor(sh2 * a);
      sh2 = Math.floor(sw2 / a);
      rects.push({ i: -1, kind: 'slider', x: Math.floor((W - sw2) / 2), y: lab, w: sw2, h: sh2 });
      H = lab + sh2;
    } else {
      var thumbs = n;
      var side = n <= 5;
      var mainH, mainW, thH, thW;
      thH = Math.min(120, Math.max(48, ((W - GAP * (thumbs - 1)) / thumbs) / a));
      var bottomMainH = Math.min(maxH - GAP - THUMB_LABEL_H - thH - lab, W / a, this._tileCap());
      var sideMainH = 0, sideThH = 0;
      if (side) {
        sideMainH = Math.min(maxH - lab, (W - GAP * 2) / (a * (1 + 1 / thumbs) + 0.0001), this._tileCap());
        sideThH = (sideMainH - (thumbs - 1) * GAP - thumbs * THUMB_LABEL_H) / thumbs;
        if (sideThH < 56) side = false;
      }
      if (side && sideMainH >= bottomMainH) {
        mainH = Math.floor(sideMainH); mainW = Math.floor(mainH * a);
        thH = Math.floor(sideThH); thW = Math.floor(thH * a);
        var totalW = mainW + GAP * 2 + thW;
        var sx0 = Math.floor((W - totalW) / 2);
        rects.push({ i: this.focusIdx, kind: 'main', x: sx0, y: lab, w: mainW, h: mainH });
        for (var j = 0; j < n; j++) {
          rects.push({ i: j, kind: 'thumb', x: sx0 + mainW + GAP * 2,
            y: lab + j * (thH + THUMB_LABEL_H + GAP) + THUMB_LABEL_H, w: thW, h: thH });
        }
        H = lab + mainH;
      } else {
        mainH = Math.floor(Math.max(120, bottomMainH)); mainW = Math.floor(mainH * a);
        if (mainW > W) { mainW = W; mainH = Math.floor(W / a); }
        thH = Math.floor(thH); thW = Math.floor(thH * a);
        var stripW = n * thW + GAP * (n - 1);
        if (stripW > W) { thW = Math.floor((W - GAP * (n - 1)) / n); thH = Math.floor(thW / a); stripW = n * thW + GAP * (n - 1); }
        rects.push({ i: this.focusIdx, kind: 'main', x: Math.floor((W - mainW) / 2), y: lab, w: mainW, h: mainH });
        var tx0 = Math.floor((W - stripW) / 2);
        var ty = lab + mainH + GAP + THUMB_LABEL_H;
        for (var k = 0; k < n; k++) rects.push({ i: k, kind: 'thumb', x: tx0 + k * (thW + GAP), y: ty, w: thW, h: thH });
        H = ty + thH;
      }
    }
    this.rects = rects;
    this.W = W; this.H = Math.ceil(H);
    this.stage.style.height = this.H + 'px';
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    var cw = Math.round(W * dpr), ch = Math.round(this.H * dpr);
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw; this.canvas.height = ch;
      this.hasContent = false;
    }
    this.canvas.style.width = W + 'px';
    this.canvas.style.height = this.H + 'px';
    this.dpr = dpr;
    this._layoutLabels();
    this._placeDivider();
    this.dirty = true;
  };

  P._layoutLabels = function () {
    var L = this.labelLayer, self = this;
    L.innerHTML = '';
    if (!this.opts.labels) return;
    function add(text, role, x, y, w, cls) {
      var s = el('div', 'mp-label ' + (ROLE_CLASS[role] || '') + (cls ? ' ' + cls : ''), L, text);
      s.style.left = x + 'px';
      s.style.top = y + 'px';
      if (w) s.style.width = w + 'px';
      return s;
    }
    if (this.view === 'grid' && this.matrix && this.matrixGeom) {
      var mg = this.matrixGeom;
      this.matrix.cols.forEach(function (c, j) {
        add(c, 'channel', mg.x0 + j * (mg.tw + GAP), 0, mg.tw, 'is-colhead');
      });
      this.matrix.rows.forEach(function (rl, j) {
        var e = add(rl, 'channel', mg.x0 - mg.gut, LABEL_H + j * (mg.th + GAP), mg.gut - 14, 'is-rowhead');
        e.style.height = mg.th + 'px';
      });
      return;
    }
    this.rects.forEach(function (r) {
      if (r.kind === 'grid' || r.kind === 'main') {
        var t = self.tiles[r.i];
        add(t.label, t.role, r.x, r.y - LABEL_H, r.w, r.kind === 'main' ? 'is-main' : '');
      } else if (r.kind === 'thumb') {
        var tt = self.tiles[r.i];
        var lb = add(tt.label, tt.role, r.x, r.y - THUMB_LABEL_H, r.w, 'is-thumb' + (r.i === self.focusIdx ? ' is-current' : ''));
        lb.title = tt.label;
      } else if (r.kind === 'slider') {
        var A = self.tiles[self.pair[0]], B = self.tiles[self.pair[1]];
        var half = Math.floor(r.w / 2) - 8;
        add(A.label, A.role, r.x + 2, r.y - LABEL_H, half, 'is-side is-left');
        add(B.label, B.role, r.x + r.w - half - 2, r.y - LABEL_H, half, 'is-side is-right');
      }
    });
  };

  P._placeDivider = function () {
    var d = this.dividerEl;
    var r = this.rects[0];
    if (this.view !== 'slider' || !r || r.kind !== 'slider') { d.hidden = true; return; }
    d.hidden = false;
    d.style.left = (r.x + this.divider * r.w) + 'px';
    d.style.top = r.y + 'px';
    d.style.height = r.h + 'px';
    d.setAttribute('aria-valuenow', String(Math.round(this.divider * 100)));
  };

  P._frameCopy = function (v) {
    var w = v.videoWidth, h = v.videoHeight;
    var fc = this._fc;
    if (!fc) {
      fc = this._fc = document.createElement('canvas');
      this._fctx = fc.getContext('2d', { alpha: false });
    }
    if (fc.width !== w || fc.height !== h) { fc.width = w; fc.height = h; this.frameDirty = true; }
    if (this.frameDirty || this._fcSrc !== v.currentSrc || (!this.playing && v.currentTime !== this._fcTime)) {
      this._fctx.drawImage(v, 0, 0, w, h);
      this._fcTime = v.currentTime;
      this._fcSrc = v.currentSrc;
      this.frameDirty = false;
    }
    return fc;
  };

  P._source = function () {
    var v = this.video;
    if (this.active && v.readyState >= 2 && v.videoWidth) {
      return { img: this._frameCopy(v), sx: v.videoWidth / this.spec.width, sy: v.videoHeight / this.spec.height, ox: 0, oy: 0, video: true };
    }
    var p = this.poster;
    if (p && p.complete && p.naturalWidth) {
      return { img: p, sx: p.naturalWidth / this.spec.width, sy: p.naturalHeight / this.spec.height, ox: 0, oy: 0, video: false };
    }
    return null;
  };

  P._tileSrc = function (t, shared) {
    if (!this.isImages) return shared;
    var im = this.imgs[t.src];
    if (!im || !im.complete || !im.naturalWidth) return null;
    var k = Math.max(im.naturalWidth / t.w, im.naturalHeight / t.h);
    var padX = (t.w - im.naturalWidth / k) / 2, padY = (t.h - im.naturalHeight / k) / 2;
    return { img: im, sx: k, sy: k, ox: t.x + padX, oy: t.y + padY, iw: im.naturalWidth, ih: im.naturalHeight, video: false };
  };

  P._blit = function (src, t, s, d) {
    if (!src) return;
    var x0 = Math.max(s.x, t.x), y0 = Math.max(s.y, t.y);
    var x1 = Math.min(s.x + s.w, t.x + t.w), y1 = Math.min(s.y + s.h, t.y + t.h);
    if (src.iw) {
      x0 = Math.max(x0, src.ox); y0 = Math.max(y0, src.oy);
      x1 = Math.min(x1, src.ox + src.iw / src.sx); y1 = Math.min(y1, src.oy + src.ih / src.sy);
    }
    if (x1 <= x0 || y1 <= y0) return;
    var kx = d.w / s.w, ky = d.h / s.h;
    var dx = d.x + (x0 - s.x) * kx, dy = d.y + (y0 - s.y) * ky;
    this.ctx.drawImage(src.img, (x0 - src.ox) * src.sx, (y0 - src.oy) * src.sy, (x1 - x0) * src.sx, (y1 - y0) * src.sy,
      dx, dy, (x1 - x0) * kx, (y1 - y0) * ky);
  };

  P._draw = function () {
    var shared = null;
    if (!this.isImages) {
      shared = this._source();
      if (!shared) return;
      if (!shared.video && this.hasContent && this.lastWasVideo) return;
      if (shared.video) this._setStatus(null);
    }
    var ctx = this.ctx, dpr = this.dpr || 1, self = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = this.playing ? 'medium' : 'high';
    var lensHit = this._lensVisible() ? this._hit(this.pointer) : null;
    var any = false;
    function blitTile(t, r) {
      var src = self._tileSrc(t, shared);
      if (src) { self._blit(src, t, t, r); any = true; }
    }

    this.rects.forEach(function (r) {
      if (r.kind === 'slider') {
        var A = self.tiles[self.pair[0]], B = self.tiles[self.pair[1]];
        var dx = r.x + self.divider * r.w;
        ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, dx - r.x, r.h); ctx.clip();
        blitTile(A, r); ctx.restore();
        ctx.save(); ctx.beginPath(); ctx.rect(dx, r.y, r.x + r.w - dx, r.h); ctx.clip();
        blitTile(B, r); ctx.restore();
      } else {
        blitTile(self.tiles[r.i], r);
        if (r.kind === 'thumb' && r.i === self.focusIdx) {
          ctx.strokeStyle = '#367DBD'; ctx.lineWidth = 2;
          ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
        }
      }
    });

    if (lensHit) {
      var u = lensHit.u, v = lensHit.v;
      this.rects.forEach(function (r) {
        if (r.kind === 'thumb') return;
        self._drawLens(shared, r, u, v, r === lensHit.rect);
      });
    }
    if (any) this.hasContent = true;
    this.lastWasVideo = !!(shared && shared.video);
  };

  P._drawLens = function (shared, r, u, v, isHover) {
    var ctx = this.ctx, Z = this.zoom;
    var R = clamp(0.2 * Math.min(r.w, r.h), 34, 130);
    var cx = r.x + u * r.w, cy = r.y + v * r.h;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.closePath();
    ctx.fillStyle = '#000'; ctx.fill();
    ctx.clip();
    var self = this;
    function zoomTile(t, clipFn) {
      var k = Z * r.w / t.w;
      var half = R / k;
      var scx = t.x + u * t.w, scy = t.y + v * t.h;
      if (clipFn) { ctx.save(); clipFn(); }
      self._blit(self._tileSrc(t, shared), t, { x: scx - half, y: scy - half, w: 2 * half, h: 2 * half }, { x: cx - R, y: cy - R, w: 2 * R, h: 2 * R });
      if (clipFn) ctx.restore();
    }
    if (r.kind === 'slider') {
      var A = this.tiles[this.pair[0]], B = this.tiles[this.pair[1]];
      var divX = r.x + this.divider * r.w;
      var bx = cx + Z * (divX - cx);
      zoomTile(A, function () { ctx.beginPath(); ctx.rect(cx - R, cy - R, Math.max(0, bx - (cx - R)), 2 * R); ctx.clip(); });
      zoomTile(B, function () { ctx.beginPath(); ctx.rect(bx, cy - R, Math.max(0, cx + R - bx), 2 * R); ctx.clip(); });
      if (bx > cx - R && bx < cx + R) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(bx - 0.75, cy - R, 1.5, 2 * R);
      }
    } else {
      zoomTile(this.tiles[r.i]);
    }
    ctx.restore();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.lineWidth = isHover ? 2.5 : 1.75;
    ctx.strokeStyle = isHover ? '#5b9be0' : 'rgba(230,236,245,0.75)';
    ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, R + 2.5, 0, Math.PI * 2);
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.stroke();
  };

  MosaicPlayer.tileBackground = function (elem, spec, tileKey) {
    if (!spec || !spec.poster) return false;
    var tiles = spec.tiles || [];
    var t = null;
    for (var i = 0; i < tiles.length; i++) if (tiles[i].key === tileKey) t = tiles[i];
    if (!t) for (var j = 0; j < tiles.length; j++) if (tiles[j].role === 'ours') { t = tiles[j]; break; }
    if (!t) t = tiles[0] || { x: 0, y: 0, w: spec.width, h: spec.height };
    elem.style.backgroundImage = 'url("' + spec.poster + '")';
    elem.style.backgroundSize = (spec.width / t.w * 100) + '% ' + (spec.height / t.h * 100) + '%';
    var px = spec.width === t.w ? 0 : t.x / (spec.width - t.w) * 100;
    var py = spec.height === t.h ? 0 : t.y / (spec.height - t.h) * 100;
    elem.style.backgroundPosition = px + '% ' + py + '%';
    elem.style.aspectRatio = t.w + ' / ' + t.h;
    return true;
  };

  window.MosaicPlayer = MosaicPlayer;
})();
