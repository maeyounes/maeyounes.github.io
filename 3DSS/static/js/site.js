(function () {
  'use strict';

  var errors = [];
  window.addEventListener('error', function (e) { errors.push(String(e.message || e)); });
  window.addEventListener('unhandledrejection', function (e) { errors.push('promise: ' + String(e.reason)); });

  var M = window.MEDIA || {};
  ['videos', 'stills', 'compare', 'groups', 'extra'].forEach(function (k) { M[k] = M[k] || {}; });
  var T = window.SITE_TEXT || {};
  T.names = T.names || {}; T.ui = T.ui || {}; T.pickers = T.pickers || {};
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var state = { players: [], missing: [], mounted: [] };

  function el(tag, cls, parent, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function titleCase(s) {
    return String(s || '').replace(/[_-]+/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }
  function name(key) { return key == null ? '' : (T.names[key] || titleCase(key)); }
  function miss(what) {
    state.missing.push(what);
    if (window.console && console.info) console.info('[3DSS page] skipped, not in the media manifest: ' + what);
  }
  function video(id) { var v = M.videos[id]; if (v) v.id = id; return v || null; }
  function still(id) { return (id && (M.stills[id] || (M.extra.images || {})[id])) || null; }
  function cset(id) {
    var c = M.compare[id];
    if (!c) return null;
    c.id = id;
    (c.tiles || []).forEach(function (t) { if (t.role === 'ours' && t.label === 'Ours') t.label = '3DSS (Ours)'; });
    return c;
  }
  function groupItems(id, lookup) {
    return (M.groups[id] || []).map(function (x) { return lookup(x); }).filter(Boolean);
  }
  function anyItem(id) { return groupItems(id, function (x) { return video(x) || cset(x); }); }
  function hide(node) { if (node) node.hidden = true; }
  function vh() { return window.innerHeight || 800; }

  var lazyIO = window.IntersectionObserver ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var h = e.target._lazy;
      if (!h) return;
      if (e.isIntersecting) h.near(); else if (h.far) h.far();
    });
  }, { rootMargin: '110% 0px 110% 0px' }) : null;
  function lazy(node, near, far) {
    if (!lazyIO) { near(); return; }
    node._lazy = { near: near, far: far };
    lazyIO.observe(node);
  }

  function reserve(host, spec, view) {
    var tiles = spec.tiles || [], n = Math.max(1, tiles.length);
    var tw = spec.width || 1, th = spec.height || 1;
    if (tiles.length && tiles[0].w) { tw = tiles[0].w; th = tiles[0].h; }
    var ar = view === 'slider' ? tw / th : (spec.src ? spec.width / spec.height : n * tw / th);
    host.style.aspectRatio = String(Math.max(0.3, ar));
    host.classList.add('is-pending');
  }

  function playerOpts(o) {
    o = o || {};
    if (reduced) o.autoplay = false;
    return o;
  }

  function lazyPlayer(host, spec, opts) {
    var ctl = { spec: spec, player: null };
    reserve(host, spec, opts.view);
    ctl.setSource = function (s, o) {
      ctl.spec = s;
      if (ctl.player) ctl.player.setSource(s, o);
    };
    lazy(host, function () {
      if (!ctl.player) {
        host.style.aspectRatio = '';
        host.classList.remove('is-pending');
        ctl.player = new window.MosaicPlayer(host, ctl.spec, playerOpts(opts));
        state.players.push(ctl.player);
      }
      ctl.player.activate();
    }, function () {
      if (ctl.player && !ctl.player.isImages) ctl.player.deactivate();
    });
    return ctl;
  }

  function chips(parent, label, items, current, onPick, cls) {
    var g = el('div', 'chips' + (cls ? ' ' + cls : ''), parent);
    el('span', 'chips-label', g, label);
    var row = el('div', 'chips-row', g);
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', label);
    var btns = items.map(function (it) {
      var b = el('button', 'chip', row);
      b.type = 'button';
      if (it.icon) { var i = el('img', 'chip-icon', b); i.src = it.icon; i.alt = ''; i.loading = 'lazy'; }
      el('span', null, b, it.label);
      b.addEventListener('click', function () { onPick(it.value); });
      b._value = it.value;
      return b;
    });
    function sync(v) {
      btns.forEach(function (b) {
        var on = b._value === v;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    function mark(ok) {
      btns.forEach(function (b) { b.classList.toggle('is-na', !ok(b._value)); });
    }
    sync(current);
    if (items.length < 2) g.hidden = true;
    return { el: g, sync: sync, mark: mark };
  }

  var lightbox = (function () {
    var box = document.getElementById('lightbox');
    if (!box) return { open: function () {}, isOpen: function () { return false; } };
    var img = box.querySelector('.lightbox-img');
    var cap = box.querySelector('.lightbox-caption');
    var list = [], idx = 0, lastFocus = null;
    function show(i) {
      idx = (i + list.length) % list.length;
      var it = list[idx];
      img.src = it.src;
      img.alt = it.alt || it.label || '';
      img.classList.toggle('is-light', it.bg === 'light');
      cap.textContent = it.label || '';
      box.querySelector('.lightbox-prev').hidden = list.length < 2;
      box.querySelector('.lightbox-next').hidden = list.length < 2;
    }
    function open(l, i) {
      list = l; lastFocus = document.activeElement;
      box.hidden = false;
      document.body.classList.add('has-lightbox');
      show(i || 0);
      box.querySelector('.lightbox-close').focus();
    }
    function close() {
      box.hidden = true;
      img.removeAttribute('src');
      document.body.classList.remove('has-lightbox');
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    box.addEventListener('click', function (e) { if (e.target.hasAttribute('data-close')) close(); });
    box.querySelector('.lightbox-close').addEventListener('click', close);
    box.querySelector('.lightbox-prev').addEventListener('click', function () { show(idx - 1); });
    box.querySelector('.lightbox-next').addEventListener('click', function () { show(idx + 1); });
    document.addEventListener('keydown', function (e) {
      if (box.hidden) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft' && list.length > 1) show(idx - 1);
      else if (e.key === 'ArrowRight' && list.length > 1) show(idx + 1);
      else if (e.key === 'Tab') {
        var f = Array.prototype.filter.call(box.querySelectorAll('button'), function (b) { return !b.hidden; });
        var k = f.indexOf(document.activeElement);
        e.preventDefault();
        f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
        return;
      } else return;
      e.preventDefault();
    });
    return { open: open, close: close, isOpen: function () { return !box.hidden; } };
  })();

  function stillImg(parent, s, cls, sizes) {
    var im = el('img', cls || null, parent);
    im.loading = 'lazy';
    im.decoding = 'async';
    if (s.width) im.width = s.width;
    if (s.height) im.height = s.height;
    im.alt = s.alt || s.caption || '';
    if (s.srcset && s.srcset.length) {
      im.srcset = s.srcset.map(function (x) { return x.src + ' ' + x.width + 'w'; }).join(', ');
      im.sizes = sizes || '(max-width: 1300px) 100vw, 1240px';
    }
    im.src = s.src;
    return im;
  }

  function mountStill(node) {
    var s = still(node.getAttribute('data-id'));
    if (!s) { hide(node); miss('still ' + node.getAttribute('data-id')); return; }
    var bg = s.bg || 'light';
    var btn = el('button', 'still still-' + bg);
    btn.type = 'button';
    btn.title = T.ui.enlarge || '';
    btn.setAttribute('aria-label', (s.alt || 'Figure') + ', ' + (T.ui.enlarge || 'Enlarge'));
    stillImg(btn, s);
    node.insertBefore(btn, node.firstChild);
    var capEl = node.querySelector('figcaption');
    btn.addEventListener('click', function () {
      lightbox.open([{ src: s.src, alt: s.alt, label: capEl ? capEl.textContent.replace(/\s+/g, ' ').replace(/ Click to enlarge\.$/, '').trim() : '', bg: bg }], 0);
    });
  }

  function parseSchedule(extra) {
    extra = extra || {};
    var segs = (extra.schedule || []).map(function (s) {
      return { start: s.start, end: s.end, label: s.label || null, from: s.from || null, to: s.to || null,
        switchAt: typeof s.switch_at === 'number' ? s.switch_at : (s.start + s.end) / 2 };
    }).filter(function (s) { return typeof s.start === 'number' && typeof s.end === 'number'; });
    var channels = (extra.channels || []).map(function (c) { return typeof c === 'string' ? c : (c.label || c.name); });
    if (!channels.length) segs.forEach(function (s) { [s.label, s.from, s.to].forEach(function (x) { if (x && channels.indexOf(x) < 0) channels.push(x); }); });
    return {
      channels: channels,
      at: function (f) {
        for (var i = 0; i < segs.length; i++) {
          var s = segs[i];
          if (f >= s.start && f < s.end) return s.label || (f < s.switchAt ? s.from : s.to);
        }
        return null;
      },
      holdStart: function (label) {
        for (var i = 0; i < segs.length; i++) if (segs[i].label === label) return segs[i].start;
        return null;
      }
    };
  }

  function mountHero(node) {
    var spec = video(node.getAttribute('data-id'));
    var media = node.closest('.hero-media');
    if (!spec) { if (media) media.classList.add('is-empty'); hide(node); miss('video ' + node.getAttribute('data-id')); return; }
    var legend = media ? media.querySelector('.hero-legend') : null;
    var sched = parseSchedule(spec.extra);
    var items = {}, current = null, player;
    if (legend && sched.channels.length) {
      legend.hidden = false;
      legend.setAttribute('role', 'group');
      legend.setAttribute('aria-label', 'Output Channels');
      sched.channels.forEach(function (c) {
        var b = el('button', 'legend-item', legend, c);
        b.type = 'button';
        b.addEventListener('click', function () {
          var f = sched.holdStart(c);
          if (f != null && player) player.seekTo(f + 2);
        });
        items[c] = b;
      });
    }
    player = new window.MosaicPlayer(node, spec, playerOpts({
      views: ['grid'], toolbar: false, labels: false, transport: false, lens: false,
      maxHeight: function () { return 5000; }, label: spec.title,
      onFrame: function (f) {
        var lab = sched.at(f);
        if (lab === current) return;
        current = lab;
        Object.keys(items).forEach(function (k) {
          items[k].classList.toggle('is-on', k === lab);
          items[k].setAttribute('aria-pressed', k === lab ? 'true' : 'false');
        });
      }
    }));
    state.players.push(player);
    player.activate();
    var pb = el('button', 'hero-play', node);
    pb.type = 'button';
    function syncPlay() {
      var on = player.playing || player.wantPlay;
      pb.innerHTML = on
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
      pb.setAttribute('aria-label', on ? (T.ui.pause || 'Pause') : (T.ui.play || 'Play'));
    }
    pb.addEventListener('click', function () { player.togglePlay(); setTimeout(syncPlay, 0); });
    player.video.addEventListener('play', syncPlay);
    player.video.addEventListener('pause', syncPlay);
    syncPlay();
  }

  function mountVideo(node) {
    var spec = video(node.getAttribute('data-id'));
    if (!spec) { miss('video ' + node.getAttribute('data-id')); return false; }
    lazyPlayer(el('div', 'player-host', node), spec, { view: node.getAttribute('data-view') || 'grid', label: spec.title });
    return true;
  }

  function panoFor(spec) {
    var x = (spec && spec.extra) || {};
    var keys = ['env_pano', 'probe_pano', 'pano', 'env_still'];
    for (var i = 0; i < keys.length; i++) {
      var v = x[keys[i]];
      if (typeof v === 'string') { var s = still(v); if (s) return s; if (/\.(jpe?g|png|webp)$/i.test(v)) return { src: v }; }
      if (v && typeof v === 'object' && v.src) return v;
    }
    var imgs = x.images || [];
    for (var j = 0; j < imgs.length; j++) if (/pano|env/i.test(imgs[j]) && still(imgs[j])) return still(imgs[j]);
    return null;
  }

  function mountEnv(node) {
    var spec = video(node.getAttribute('data-id'));
    var pano = panoFor(spec) || still(M.extra.decomp_env_pano) || still('decomp_env_pano');
    if (!pano) { hide(node); miss('environment panorama for ' + node.getAttribute('data-id')); return; }
    var fig = el('figure', 'env-pano');
    stillImg(fig, pano).alt = T.ui.recoveredEnv || 'Recovered Illumination';
    node.insertBefore(fig, node.firstChild);
  }

  function relightEntries(groupId) {
    return groupItems(groupId, video).map(function (m) {
      var x = m.extra || {};
      var parts = m.id.replace(/^relight_/, '').split('_');
      var scene = x.scene || parts[0];
      var env = x.env || x.environment || parts.slice(1).join('_');
      return { spec: m, scene: scene, env: env, pano: panoFor(m) || still('probe_' + env + '_pano') || still('env_' + env) };
    });
  }

  function mountRelight(node) {
    var entries = relightEntries(node.getAttribute('data-group'));
    if (!entries.length) { miss('group ' + node.getAttribute('data-group')); return false; }
    var scenes = [];
    entries.forEach(function (e) { if (scenes.indexOf(e.scene) < 0) scenes.push(e.scene); });
    var cur = entries[0];
    var startAt = /^scene:(.+)$/.exec(node.getAttribute('data-start') || '');
    if (startAt && scenes.indexOf(startAt[1]) >= 0) {
      cur = entries.filter(function (e) { return e.scene === startAt[1]; })[0];
      scenes.splice(scenes.indexOf(startAt[1]), 1);
      scenes.unshift(startAt[1]);
    }
    var controls = el('div', 'controls', node);
    var host = el('div', 'player-host', node);
    var info = el('div', 'env-strip env-strip-relight', node);
    var envWrap = el('div', 'chips-wrap');
    var sceneGroup, envGroup;
    function envsOf(s) { return entries.filter(function (e) { return e.scene === s; }); }
    function showInfo() {
      info.innerHTML = '';
      info.hidden = !cur.pano;
      if (!cur.pano) return;
      var fig = el('figure', 'env-pano', info);
      stillImg(fig, cur.pano).alt = name(cur.env);
      var t = el('p', 'env-strip-text', info);
      el('strong', null, t, (T.ui.heldOutEnv || 'Held-Out Illumination') + ': ' + name(cur.env) + '.');
      t.appendChild(document.createTextNode(' The environment map used for the relighting above, never seen during optimization.'));
    }
    function buildEnvs() {
      envWrap.innerHTML = '';
      envGroup = chips(envWrap, T.pickers.env || 'Light', envsOf(cur.scene).map(function (e) {
        return { value: e.env, label: name(e.env), icon: e.pano ? (e.pano.thumb || e.pano.src) : null };
      }), cur.env, pickEnv, 'chips-env');
    }
    function apply(next) {
      if (!next || next === cur) return;
      var sceneChanged = next.scene !== cur.scene;
      cur = next;
      ctl.setSource(cur.spec, { keepFrame: true });
      sceneGroup.sync(cur.scene);
      if (sceneChanged) buildEnvs(); else envGroup.sync(cur.env);
      showInfo();
    }
    function pickEnv(env) { apply(envsOf(cur.scene).filter(function (x) { return x.env === env; })[0]); }
    function pickScene(s) {
      var list = envsOf(s), i = envsOf(cur.scene).indexOf(cur);
      apply(list[Math.min(Math.max(i, 0), list.length - 1)]);
    }
    sceneGroup = chips(controls, T.pickers.scene || 'Scene', scenes.map(function (s) { return { value: s, label: name(s) }; }), cur.scene, pickScene);
    controls.appendChild(envWrap);
    buildEnvs();
    var ctl = lazyPlayer(host, cur.spec, { view: node.getAttribute('data-view') || 'grid', label: cur.spec.title });
    showInfo();
    return true;
  }

  function mountSwitch(node) {
    var dim = node.getAttribute('data-pick') || 'model';
    var gid = node.getAttribute('data-group');
    var list = groupItems(gid, video).map(function (m) {
      var x = m.extra || {};
      var key = x[dim] || x.model || x.object || x.scene || m.id.replace(/^[a-z]+_/, '');
      return { spec: m, key: key, label: x[dim + '_label'] || x.model_label || name(key) };
    });
    if (!list.length) { miss('group ' + gid); return false; }
    var cur = list[0];
    var controls = el('div', 'controls', node);
    var host = el('div', 'player-host', node);
    var ctl = lazyPlayer(host, cur.spec, { view: node.getAttribute('data-view') || 'grid', label: cur.spec.title });
    var g = chips(controls, T.pickers[dim] || titleCase(dim), list.map(function (e) { return { value: e.key, label: e.label }; }), cur.key, function (k) {
      var e = list.filter(function (x) { return x.key === k; })[0];
      if (!e || e === cur) return;
      cur = e;
      ctl.setSource(e.spec, { keepFrame: true });
      g.sync(k);
    });
    if (list.length < 2) controls.hidden = true;
    return true;
  }

  function keyOf(v) { return String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''); }
  function dimsOf(c) {
    var p = c.id.split('_');
    var d = { scene: p[1] || keyOf(c.scene), channel: p.slice(2).join('_') || keyOf(c.channel), env: c.env ? keyOf(c.env) : null };
    var lab = { scene: c.scene, channel: c.channel, env: c.env };
    if (/_relight$/.test(c.id) && p.length >= 4) {
      d.env = d.env || p.slice(2, -1).join('_');
      d.channel = 'relight';
    }
    d._label = function (k) { var key = d[k]; return T.names[key] || (k !== 'env' && lab[k]) || name(key); };
    return d;
  }
  var CHANNEL_ORDER = ['relight', 'nvs', 'albedo', 'normal', 'normal_zoom_a', 'normal_zoom_b', 'geometry'];

  function moveNotes(node, after) {
    var notes = Array.prototype.slice.call(node.querySelectorAll(':scope > [data-when]'));
    notes.forEach(function (n) { after.appendChild(n); });
    return notes;
  }
  function syncNotes(notes, cur) {
    notes.forEach(function (n) {
      var w = (n.getAttribute('data-when') || '').split(':');
      n.hidden = String(cur[w[0]]) !== w[1];
    });
  }

  function mountCompare(node) {
    var view = node.getAttribute('data-view') || 'slider';
    var opts = { view: view, views: ['slider', 'grid', 'focus'], transport: false, maxScale: 1.6 };
    var one = node.getAttribute('data-id');
    if (one) {
      var c = cset(one);
      if (!c) { miss('compare ' + one); return false; }
      if ((c.tiles || []).length < 2) opts.views = ['grid'];
      opts.label = c.title;
      lazyPlayer(el('div', 'player-host', node), c, opts);
      return true;
    }
    var gid = node.getAttribute('data-group');
    var sets = groupItems(gid, cset);
    if (!sets.length) { miss('group ' + gid); return false; }
    var dims = (node.getAttribute('data-pick') || 'scene').split(',').map(function (s) { return s.trim(); });
    var entries = sets.map(function (c) { return { spec: c, d: dimsOf(c) }; });
    var values = {}, labels = {};
    dims.forEach(function (k) {
      values[k] = []; labels[k] = {};
      entries.forEach(function (e) {
        if (e.d[k] == null || values[k].indexOf(e.d[k]) >= 0) return;
        values[k].push(e.d[k]); labels[k][e.d[k]] = e.d._label(k);
      });
      if (k === 'channel') values[k].sort(function (a, b) {
        var ia = CHANNEL_ORDER.indexOf(a), ib = CHANNEL_ORDER.indexOf(b);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      });
    });
    var start = node.getAttribute('data-start');
    var cur = entries[0];
    if (start) {
      var sp = start.split(':');
      cur = entries.filter(function (e) { return e.d[sp[0]] === sp[1]; })[0] || cur;
    }
    var controls = el('div', 'controls', node);
    var host = el('div', 'player-host', node);
    var notesBox = el('div', 'notes', node);
    var notes = moveNotes(node, notesBox);
    var groups = {};
    function find(want) {
      var best = null, bestScore = -1;
      entries.forEach(function (e) {
        var s = 0;
        dims.forEach(function (k, i) { if (e.d[k] === want[k]) s += (k === want._pick ? 100 : 1) + (dims.length - i) * 0.01; });
        if (s > bestScore) { bestScore = s; best = e; }
      });
      return best;
    }
    function pick(k, v) {
      var want = {}; dims.forEach(function (x) { want[x] = cur.d[x]; });
      want[k] = v; want._pick = k;
      var next = find(want);
      if (!next || next === cur) return;
      cur = next;
      ctl.setSource(cur.spec, { keepFrame: true });
      sync();
    }
    function available(k, v) {
      return entries.some(function (e) {
        return e.d[k] === v && dims.every(function (x) { return x === k || e.d[x] === cur.d[x]; });
      });
    }
    function sync() {
      dims.forEach(function (k) {
        if (!groups[k]) return;
        groups[k].sync(cur.d[k]);
        groups[k].mark(function (v) { return available(k, v); });
      });
      syncNotes(notes, cur.d);
    }
    var envPanos = M.extra.env_panos || {};
    dims.forEach(function (k) {
      if (values[k].length < 2) return;
      groups[k] = chips(controls, T.pickers[k] || titleCase(k), values[k].map(function (v) {
        var pano = k === 'env' ? (envPanos[v] || still('env_' + v)) : null;
        return { value: v, label: labels[k][v], icon: pano ? (pano.thumb || pano.src) : null };
      }), cur.d[k], function (v) { pick(k, v); }, k === 'env' ? 'chips-env' : '');
    });
    if (!controls.children.length) controls.hidden = true;
    opts.label = cur.spec.title;
    var ctl = lazyPlayer(host, cur.spec, opts);
    sync();
    return true;
  }

  var scriptCache = {};
  function loadScript(src) {
    if (scriptCache[src]) return scriptCache[src];
    scriptCache[src] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { delete scriptCache[src]; s.remove(); reject(new Error('failed to load ' + src)); };
      document.body.appendChild(s);
    });
    return scriptCache[src];
  }

  function webglInfo(w, objKey) {
    if (!w) return null;
    if (typeof w === 'string') {
      var found = ((M.extra.webgl || {}).assets || []).filter(function (a) { return a.script === w || a.key === objKey; })[0];
      w = found ? Object.assign({ script: w }, found) : { script: w, asset_key: objKey };
    }
    var asset = w.script || w.asset_script || w.asset_js || w.src || w.asset;
    if (!asset) return null;
    return { asset: asset, key: w.asset_key || w.key || objKey, bytes: w.bytes || w.asset_bytes || null, viewer: w.viewer_script || 'static/js/meshviewer.js' };
  }

  function meshbakeObjects(gid) {
    var list = M.extra.meshbake_objects || (M.extra.meshbake || {}).objects || [];
    var objs = list.map(function (o) {
      return {
        key: o.key, label: o.label || name(o.key),
        pipeline: video(o.pipeline), materials: video(o.materials),
        images: (o.images || []).map(function (id) { var s = still(id); if (s) s.id = id; return s; }).filter(Boolean),
        webgl: webglInfo(o.webgl, o.key)
      };
    }).filter(function (o) { return o.pipeline || o.materials; });
    if (objs.length) return objs;
    var byKey = {};
    (M.groups[gid] || []).forEach(function (id) {
      var m = /^meshbake_(.+)_(pipeline|materials)$/.exec(id);
      if (!m || !video(id)) return;
      var o = byKey[m[1]] || (byKey[m[1]] = { key: m[1], label: name(m[1]), images: [], webgl: null });
      o[m[2]] = video(id);
    });
    return Object.keys(byKey).map(function (k) {
      var o = byKey[k];
      o.images = Object.keys(M.stills).filter(function (id) { return id.indexOf(k + '_tex_') === 0; }).map(function (id) { var s = M.stills[id]; s.id = id; return s; });
      return o;
    });
  }

  function withoutRows(spec, keys) {
    if (!spec || !keys.length) return spec;
    var tiles = spec.tiles.filter(function (t) { return keys.indexOf(String(t.row)) < 0; });
    if (tiles.length === spec.tiles.length) return spec;
    var out = Object.assign({}, spec, { tiles: tiles });
    var g = (spec.extra || {}).grid;
    if (g && g.rows) {
      out.extra = Object.assign({}, spec.extra, {
        grid: Object.assign({}, g, { rows: g.rows.filter(function (r) { return keys.indexOf(String(r.key)) < 0; }) })
      });
    }
    var keep = tiles.map(function (t) { return t.key; });
    if (out.default_pair) out.default_pair = out.default_pair.filter(function (k) { return keep.indexOf(k) >= 0; });
    return out;
  }

  function mountMeshbake(node) {
    var gid = node.getAttribute('data-group');
    var objs = meshbakeObjects(gid);
    if (!objs.length) { miss('group ' + gid); return false; }
    var hideRows = (node.getAttribute('data-hide-rows') || '').split(',').map(function (k) { return k.trim(); }).filter(Boolean);
    objs.forEach(function (o) { o.materials = withoutRows(o.materials, hideRows); });
    var caps = {};
    Array.prototype.forEach.call(node.querySelectorAll('[data-part]'), function (c) { caps[c.getAttribute('data-part')] = c; c.remove(); });
    var cur = objs[0];
    var controls = el('div', 'controls', node);
    function part(title, key) {
      var p = el('div', 'mb-part mb-' + key, node);
      el('h4', 'part-title', p, title);
      var host = el('div', 'player-host', p);
      if (caps[key]) p.appendChild(caps[key]);
      return { el: p, host: host };
    }
    var pp = part(T.ui.pipelineTitle || 'Pipeline', 'pipeline');
    var mp = part(T.ui.materialsTitle || 'Materials', 'materials');
    var up = part(T.ui.uvTitle || 'Texture Maps', 'uv');
    var wp = part(T.ui.webglTitle || '3D Viewer', 'webgl');
    var pc = null, mc = null;
    var viewer = { handle: null, gen: 0 };

    function buildUV() {
      up.host.innerHTML = '';
      up.el.hidden = !cur.images.length;
      if (!cur.images.length) return;
      var grid = el('div', 'uv-grid', up.host);
      var list = cur.images.map(function (im) { return { src: im.src, label: im.label || im.caption || im.alt || '', alt: im.alt || im.label }; });
      cur.images.forEach(function (im, i) {
        var b = el('button', 'uv-item', grid);
        b.type = 'button';
        b.title = T.ui.enlarge || '';
        var th = el('img', null, b);
        th.loading = 'lazy'; th.decoding = 'async';
        th.src = im.thumb || im.src;
        th.alt = im.alt || im.label || '';
        el('span', 'uv-label', b, im.label || im.caption || '');
        b.addEventListener('click', function () { lightbox.open(list, i); });
      });
    }
    function unmountViewer() {
      try { if (viewer.handle && viewer.handle.destroy) viewer.handle.destroy(); } catch (e) { }
      viewer.handle = null;
    }
    function buildViewer() {
      unmountViewer();
      viewer.gen++;
      var gen = viewer.gen, w = cur.webgl;
      wp.host.innerHTML = '';
      wp.host.className = 'webgl-host';
      wp.el.hidden = !w;
      if (!w) return;
      var bgEl = null;
      if (cur.pipeline && window.MosaicPlayer && window.MosaicPlayer.tileBackground) {
        bgEl = el('div', 'webgl-bg', wp.host);
        if (!window.MosaicPlayer.tileBackground(bgEl, cur.pipeline, 'textured')) { bgEl.remove(); bgEl = null; }
      }
      var intro = el('div', 'webgl-intro', wp.host);
      var btn = el('button', 'btn btn-primary', intro, (T.ui.webglButton || 'Load the 3D Viewer') + (w.bytes ? ' (' + (w.bytes / 1048576).toFixed(1) + ' MB)' : ''));
      btn.type = 'button';
      btn.addEventListener('click', function () {
        btn.disabled = true;
        btn.textContent = T.ui.webglLoading || 'Loading';
        loadScript(w.viewer).then(function () { return loadScript(w.asset); }).then(function () {
          if (gen !== viewer.gen) return;
          var reg = window.SITE_ASSETS || {}, reg2 = window.SHOWCASE_ASSETS || {};
          var asset = reg[w.key || cur.key] || reg2[w.key || cur.key];
          if (!window.MeshViewer || !asset) throw new Error('viewer or asset missing');
          intro.remove();
          if (bgEl) bgEl.remove();
          wp.host.classList.add('is-mounted');
          var mountEl = el('div', 'webgl-mount', wp.host);
          viewer.handle = window.MeshViewer.mount(mountEl, asset, { fill: true });
        }).catch(function (err) {
          if (gen !== viewer.gen) return;
          if (window.console) console.warn(err);
          btn.disabled = false;
          btn.textContent = T.ui.webglButton || 'Load the 3D Viewer';
          var e = intro.querySelector('.webgl-error') || el('p', 'webgl-error', intro);
          e.textContent = T.ui.webglError || 'The 3D viewer could not be started.';
        });
      });
    }
    function show(first) {
      pp.el.hidden = !cur.pipeline;
      mp.el.hidden = !cur.materials;
      if (cur.pipeline) { if (!pc) pc = lazyPlayer(pp.host, cur.pipeline, { view: 'grid', label: cur.pipeline.title }); else if (!first) pc.setSource(cur.pipeline, { keepFrame: true }); }
      if (cur.materials) { if (!mc) mc = lazyPlayer(mp.host, cur.materials, { view: 'grid', label: cur.materials.title }); else if (!first) mc.setSource(cur.materials, { keepFrame: true }); }
      buildUV();
      buildViewer();
    }
    var g = chips(controls, T.pickers.object || 'Object', objs.map(function (o) { return { value: o.key, label: o.label }; }), cur.key, function (k) {
      var o = objs.filter(function (x) { return x.key === k; })[0];
      if (!o || o === cur) return;
      cur = o; g.sync(k); show(false);
    });
    if (objs.length < 2) controls.hidden = true;
    show(true);
    return true;
  }

  function requirementMet(req) {
    return req.split(/\s+/).some(function (r) {
      var p = r.split(':'), kind = p[0], id = p[1];
      if (kind === 'video') return !!video(id);
      if (kind === 'still') return !!still(id);
      if (kind === 'compare') return !!cset(id);
      if (kind === 'group') return anyItem(id).length > 0;
      return true;
    });
  }

  var MOUNT = {
    hero: function (n) { mountHero(n); return true; },
    still: function (n) { mountStill(n); return true; },
    video: mountVideo,
    env: function (n) { mountEnv(n); return true; },
    relight: mountRelight,
    'switch': mountSwitch,
    compare: mountCompare,
    meshbake: mountMeshbake,
    explainer: function (n) {
      if (!window.SplatExplainer) { miss('explainer script'); return false; }
      lazy(n, function () {
        if (n._mounted) return;
        n._mounted = true;
        var block = n.closest('.explainer-block');
        var aside = block ? block.querySelector('.try') : null;
        try { window.SplatExplainer.mount(n, T.explainer || {}, { aside: aside }); }
        catch (e) { errors.push('explainer: ' + e.message); if (window.console) console.error(e); }
      });
      return true;
    }
  };

  function mountAll() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-requires]'), function (b) {
      var req = b.getAttribute('data-requires');
      if (!requirementMet(req)) { b.hidden = true; miss('block ' + req); }
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-mount]'), function (n) {
      var kind = n.getAttribute('data-mount');
      var block = n.closest('[data-requires]');
      if (block && block.hidden) return;
      try {
        var ok = MOUNT[kind] ? MOUNT[kind](n) : false;
        if (ok === false) { var b = n.closest('.block, .ablation') || n; b.hidden = true; }
        else state.mounted.push(kind + ':' + (n.getAttribute('data-id') || n.getAttribute('data-group') || ''));
      } catch (e) {
        errors.push(kind + ': ' + e.message);
        if (window.console) console.error(e);
        (n.closest('.block, .ablation') || n).hidden = true;
      }
    });
  }

  function initNav() {
    var nav = document.getElementById('nav');
    var links = Array.prototype.slice.call(document.querySelectorAll('.nav-links a'));
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    function onScroll() { nav.classList.toggle('is-scrolled', window.scrollY > 24); }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    if (!window.IntersectionObserver) return;
    var current = null;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var id = e.target.id;
        if (id === current) return;
        current = id;
        links.forEach(function (a) { a.classList.remove('is-current'); a.removeAttribute('aria-current'); });
        var a = byId[id];
        if (a) {
          a.classList.add('is-current');
          a.setAttribute('aria-current', 'true');
          var strip = a.parentNode;
          if (strip.scrollWidth > strip.clientWidth) {
            strip.scrollTo({ left: a.offsetLeft - strip.clientWidth / 2 + a.offsetWidth / 2, behavior: reduced ? 'auto' : 'smooth' });
          }
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Array.prototype.forEach.call(document.querySelectorAll('main > section[id]'), function (s) { io.observe(s); });
  }

  function initReveal() {
    var items = document.querySelectorAll('.reveal');
    if (reduced || !window.IntersectionObserver) {
      Array.prototype.forEach.call(items, function (n) { n.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    Array.prototype.forEach.call(items, function (n) { io.observe(n); });
  }

  function initCopy() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-copy]'), function (btn) {
      var target = document.querySelector(btn.getAttribute('data-copy'));
      var label = btn.querySelector('.copy-label');
      if (!target) return;
      function done(ok) {
        label.textContent = ok ? (T.ui.copied || 'Copied') : (T.ui.copyFailed || 'Select and Copy');
        btn.classList.toggle('is-done', ok);
        clearTimeout(btn._t);
        btn._t = setTimeout(function () { label.textContent = T.ui.copy || 'Copy'; btn.classList.remove('is-done'); }, 1800);
      }
      function fallback() {
        var r = document.createRange();
        r.selectNodeContents(target);
        var sel = window.getSelection();
        sel.removeAllRanges(); sel.addRange(r);
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        if (ok) sel.removeAllRanges();
        done(ok);
      }
      btn.addEventListener('click', function () {
        var text = target.textContent;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
        } else fallback();
      });
    });
  }

  function initField() {
    var c = document.querySelector('.hero-field');
    if (!c || !c.getContext) return;
    var ctx = c.getContext('2d');
    var seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    function draw() {
      var r = c.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.max(1, Math.round(r.width * dpr));
      c.height = Math.max(1, Math.round(r.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, r.width, r.height);
      seed = 7;
      var W = r.width, H = r.height, n = Math.round(Math.min(260, W * H / 5200));
      for (var i = 0; i < n; i++) {
        var band = i % 3, t = rnd();
        var x = t * W * 1.1 - W * 0.05;
        var base = [0.28, 0.62, 0.86][band] * H;
        var y = base + Math.sin(t * 6.3 + band * 2.1) * H * 0.09 + (rnd() - 0.5) * H * 0.05;
        var slope = Math.cos(t * 6.3 + band * 2.1) * 0.55;
        var rx = 10 + rnd() * 26, ry = rx * (0.22 + rnd() * 0.18);
        var g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
        var a = 0.05 + rnd() * 0.09;
        var hue = band === 1 ? '92,157,221' : (band === 0 ? '54,125,189' : '120,150,200');
        g.addColorStop(0, 'rgba(' + hue + ',' + a + ')');
        g.addColorStop(1, 'rgba(' + hue + ',0)');
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.atan(slope));
        ctx.scale(1, ry / rx);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    var t = 0;
    window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(draw, 150); });
    draw();
  }

  document.addEventListener('mousedown', function (e) {
    var b = e.target.closest && e.target.closest('.chip, .mp-segbtn, .mp-chip, .legend-item');
    if (b) e.preventDefault();
  });

  function init() {
    initNav();
    initField();
    mountAll();
    initReveal();
    initCopy();
  }

  window.SITE_APP = { state: state, errors: errors, media: M };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
