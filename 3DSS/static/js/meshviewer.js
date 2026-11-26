(function () {
  'use strict';

  var MODES = [
    { key: 'textured', label: 'Textured' },
    { key: 'albedo', label: 'Albedo' },
    { key: 'normals', label: 'Normals' },
    { key: 'roughness', label: 'Roughness' },
    { key: 'clay', label: 'Clay' }
  ];
  var MODE_ID = { textured: 0, albedo: 1, normals: 2, roughness: 3, clay: 4 };
  var DEG = Math.PI / 180;

  function b64bytes(s) {
    if (typeof s !== 'string') {
      var parts = s.map(b64bytes), total = 0, k, o = 0;
      for (k = 0; k < parts.length; k++) total += parts[k].length;
      var all = new Uint8Array(total);
      for (k = 0; k < parts.length; k++) { all.set(parts[k], o); o += parts[k].length; }
      return all;
    }
    var bin = atob(s), n = bin.length, out = new Uint8Array(n);
    for (var i = 0; i < n; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function textureSrc(t) {
    if (typeof t === 'string') return t;
    var bytes = b64bytes(t.b64), parts = [], CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + CH)));
    return 'data:' + (t.mime || 'image/jpeg') + ';base64,' + btoa(parts.join(''));
  }

  function decodeAsset(asset) {
    if (asset._mvDecoded) return asset._mvDecoded;
    var g = asset.geometry, nv = asset.vertices, i;
    var bmin = asset.bbox_min, bmax = asset.bbox_max;
    var ext = [bmax[0] - bmin[0], bmax[1] - bmin[1], bmax[2] - bmin[2]];

    var pb = b64bytes(g.positions), pdv = new DataView(pb.buffer);
    var pos = new Float32Array(nv * 3);
    for (i = 0; i < nv * 3; i++) {
      var ax = i % 3;
      pos[i] = bmin[ax] + pdv.getUint16(i * 2, true) / 65535 * ext[ax];
    }

    var ub = b64bytes(g.uvs), udv = new DataView(ub.buffer);
    var uvs = new Uint16Array(nv * 2);
    for (i = 0; i < nv * 2; i++) uvs[i] = udv.getUint16(i * 2, true);

    var nb = b64bytes(g.normals), ndv = new DataView(nb.buffer);
    var nrm = new Float32Array(nv * 3);
    for (i = 0; i < nv; i++) {
      var x = ndv.getInt16(i * 4, true) / 32767, y = ndv.getInt16(i * 4 + 2, true) / 32767;
      var z = 1 - Math.abs(x) - Math.abs(y), t = Math.max(-z, 0);
      x += x >= 0 ? -t : t;
      y += y >= 0 ? -t : t;
      var l = Math.sqrt(x * x + y * y + z * z) || 1;
      nrm[i * 3] = x / l; nrm[i * 3 + 1] = y / l; nrm[i * 3 + 2] = z / l;
    }

    var ib = b64bytes(g.indices), cnt = g.index_count, idx = new Uint32Array(cnt);
    var p = 0, prev = 0;
    for (i = 0; i < cnt; i++) {
      var v = 0, mul = 1, b;
      do { b = ib[p++]; v += (b & 0x7f) * mul; mul *= 128; } while (b & 0x80);
      prev += (v % 2) ? -(v + 1) / 2 : v / 2;
      if (prev < 0 || prev >= nv) throw new Error('MeshViewer: corrupt index stream');
      idx[i] = prev;
    }

    var center = [(bmin[0] + bmax[0]) / 2, (bmin[1] + bmax[1]) / 2, (bmin[2] + bmax[2]) / 2];
    var radius = 0.5 * Math.sqrt(ext[0] * ext[0] + ext[1] * ext[1] + ext[2] * ext[2]);
    asset._mvDecoded = { pos: pos, uvs: uvs, nrm: nrm, idx: idx, nv: nv,
                         center: center, radius: radius, edges: null };
    return asset._mvDecoded;
  }

  function buildEdges(mesh) {
    if (mesh.edges) return mesh.edges;
    var idx = mesh.idx, nv = mesh.nv, nt = idx.length / 3;
    var keys = new Float64Array(nt * 3), k = 0;
    for (var t = 0; t < nt; t++) {
      for (var e = 0; e < 3; e++) {
        var a = idx[t * 3 + e], b = idx[t * 3 + (e + 1) % 3];
        keys[k++] = a < b ? a * nv + b : b * nv + a;
      }
    }
    keys.sort();
    var out = new Uint32Array(keys.length * 2), n = 0, last = -1;
    for (var j = 0; j < keys.length; j++) {
      var key = keys[j];
      if (key === last) continue;
      last = key;
      var lo = Math.floor(key / nv);
      out[n++] = lo; out[n++] = key - lo * nv;
    }
    mesh.edges = out.subarray(0, n);
    var pos = mesh.pos, sum = 0, cntE = 0, step = Math.max(1, Math.floor(n / 2 / 20000));
    for (var q = 0; q < n; q += 2 * step) {
      var i0 = mesh.edges[q] * 3, i1 = mesh.edges[q + 1] * 3;
      sum += Math.hypot(pos[i0] - pos[i1], pos[i0 + 1] - pos[i1 + 1], pos[i0 + 2] - pos[i1 + 2]);
      cntE++;
    }
    mesh.meanEdge = sum / Math.max(cntE, 1);
    return mesh.edges;
  }

  function perspective(fovy, aspect, near, far) {
    var f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1,
                             0, 0, 2 * far * near * nf, 0]);
  }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function comb(a, wa, b, wb, c, wc) {
    return norm([a[0] * wa + b[0] * wb + c[0] * wc, a[1] * wa + b[1] * wb + c[1] * wc, a[2] * wa + b[2] * wb + c[2] * wc]);
  }
  function lookAt(eye, target, up) {
    var z = norm(sub(eye, target)), x = norm(cross(up, z)), y = cross(z, x);
    return { m: new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
                                  -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]), x: x, y: y, z: z };
  }
  function mul4(a, b) {
    var o = new Float32Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  }

  var VS = [
    '#version 300 es',
    'layout(location = 0) in vec3 aPos;',
    'layout(location = 1) in vec2 aUV;',
    'layout(location = 2) in vec3 aNrm;',
    'uniform mat4 uViewProj;',
    'out vec3 vPos; out vec2 vUV; out vec3 vNrm;',
    'void main() { vPos = aPos; vUV = aUV; vNrm = aNrm; gl_Position = uViewProj * vec4(aPos, 1.0); }'
  ].join('\n');

  var FS = [
    '#version 300 es',
    'precision highp float;',
    'in vec3 vPos; in vec2 vUV; in vec3 vNrm;',
    'uniform sampler2D uAlbedo, uNormalMap, uRough;',
    'uniform int uMode;',
    'uniform vec3 uEye;',
    'uniform vec3 uL0, uL1, uL2;',
    'uniform vec3 uC0, uC1, uC2;',
    'uniform vec3 uSky, uGround;',
    'out vec4 outColor;',
    'const float PI = 3.14159265;',
    'vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }',
    'vec3 toSRGB(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }',
    'vec3 mappedNormal(vec3 N) {',
    '  vec3 m = texture(uNormalMap, vUV).rgb * 2.0 - 1.0;',
    '  vec3 dp1 = dFdx(vPos), dp2 = dFdy(vPos);',
    '  vec2 du1 = dFdx(vUV), du2 = dFdy(vUV);',
    '  float sp = 1.0 / max(length(dp1) + length(dp2), 1e-30);',
    '  float su = 1.0 / max(length(du1) + length(du2), 1e-30);',
    '  dp1 *= sp; dp2 *= sp; du1 *= su; du2 *= su;',
    '  float det = du1.x * du2.y - du2.x * du1.y;',
    '  if (abs(det) < 1e-6) return N;',
    '  float s = det < 0.0 ? -1.0 : 1.0;',
    '  vec3 Pu = (dp1 * du2.y - dp2 * du1.y) * s;',
    '  vec3 Pv = (dp2 * du1.x - dp1 * du2.x) * s;',
    '  vec3 T = Pu - N * dot(N, Pu);',
    '  float lt = dot(T, T);',
    '  if (lt < 1e-12) return N;',
    '  T *= inversesqrt(lt);',
    '  vec3 B = cross(N, T);',
    '  if (dot(B, Pv) < 0.0) B = -B;',
    '  return normalize(T * m.x + B * m.y + N * max(m.z, 0.0));',
    '}',
    'vec3 light(vec3 L, vec3 C, vec3 N, vec3 V, vec3 alb, float a) {',
    '  float NL = dot(N, L);',
    '  if (NL <= 0.0) return vec3(0.0);',
    '  vec3 H = normalize(L + V);',
    '  float NH = max(dot(N, H), 0.0), NV = max(dot(N, V), 1e-3), VH = max(dot(V, H), 0.0);',
    '  float a2 = a * a, d = NH * NH * (a2 - 1.0) + 1.0;',
    '  float D = a2 / (PI * d * d);',
    '  float k = a * 0.5;',
    '  float G = (NL / (NL * (1.0 - k) + k)) * (NV / (NV * (1.0 - k) + k));',
    '  float F = 0.04 + 0.96 * pow(1.0 - VH, 5.0);',
    '  vec3 spec = vec3(D * G * F / (4.0 * NL * NV));',
    '  return (alb * (1.0 - F) / PI + spec) * C * NL;',
    '}',
    'vec3 shade(vec3 alb, float rough, vec3 N, vec3 V) {',
    '  float a = max(rough * rough, 0.003);',
    '  vec3 c = alb * mix(uGround, uSky, N.z * 0.5 + 0.5);',
    '  c += light(uL0, uC0, N, V, alb, a);',
    '  c += light(uL1, uC1, N, V, alb, a);',
    '  c += light(uL2, uC2, N, V, alb, a);',
    '  return c;',
    '}',
    'void main() {',
    '  vec3 N = normalize(vNrm);',
    '  if (!gl_FrontFacing) N = -N;',
    '  vec3 V = normalize(uEye - vPos);',
    '  vec3 col;',
    '  if (uMode == 1) {',
    '    col = texture(uAlbedo, vUV).rgb;',
    '  } else if (uMode == 2) {',
    '    col = mappedNormal(N) * 0.5 + 0.5;',
    '  } else if (uMode == 3) {',
    '    col = vec3(texture(uRough, vUV).r);',
    '  } else if (uMode == 4) {',
    '    col = toSRGB(shade(vec3(0.42), 0.55, N, V));',
    '  } else {',
    '    vec3 alb = toLinear(texture(uAlbedo, vUV).rgb);',
    '    float r = texture(uRough, vUV).r;',
    '    col = toSRGB(shade(alb, r, mappedNormal(N), V));',
    '  }',
    '  outColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  var VS_LINE = [
    '#version 300 es',
    'layout(location = 0) in vec3 aPos;',
    'uniform mat4 uViewProj;',
    'void main() { gl_Position = uViewProj * vec4(aPos, 1.0); }'
  ].join('\n');
  var FS_LINE = [
    '#version 300 es',
    'precision mediump float;',
    'uniform vec4 uColor;',
    'out vec4 outColor;',
    'void main() { outColor = uColor; }'
  ].join('\n');

  function compile(gl, vs, fs) {
    function sh(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        var log = gl.getShaderInfoLog(s);
        gl.deleteShader(s);
        throw new Error('MeshViewer shader: ' + log);
      }
      return s;
    }
    var p = gl.createProgram(), v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, v); gl.attachShader(p, f);
    gl.linkProgram(p);
    gl.deleteShader(v); gl.deleteShader(f);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('MeshViewer link: ' + gl.getProgramInfoLog(p));
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) {
      var name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, '');
      u[name] = gl.getUniformLocation(p, name);
    }
    return { prog: p, u: u };
  }

  var STYLE_ID = 'meshviewer-style';
  var CSS = [
    '.mv-root{position:relative;width:100%;background:#000;overflow:hidden;user-select:none;-webkit-user-select:none;}',
    '.mv-root canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab;outline:none;}',
    '.mv-root canvas.mv-drag{cursor:grabbing;}',
    '.mv-bar{position:absolute;left:10px;top:10px;display:flex;flex-wrap:wrap;gap:6px;z-index:2;}',
    '.mv-btn{font:500 12px/1 system-ui,-apple-system,"Segoe UI",sans-serif;color:#dfe6ef;background:rgba(12,22,40,.78);',
    'border:1px solid rgba(120,150,190,.35);border-radius:4px;padding:6px 10px;cursor:pointer;}',
    '.mv-btn:hover{border-color:rgba(54,125,189,.9);}',
    '.mv-btn.mv-on{background:#367DBD;border-color:#367DBD;color:#fff;}',
    '.mv-sep{width:1px;background:rgba(120,150,190,.35);margin:0 2px;}',
    '.mv-hint{position:absolute;right:10px;bottom:8px;font:12px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif;',
    'color:rgba(220,228,238,.6);pointer-events:none;z-index:2;text-align:right;}',
    '.mv-msg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;',
    'font:14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;color:#c8d2de;pointer-events:none;z-index:3;}'
  ].join('');

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function mount(container, assetOrKey, opts) {
    opts = opts || {};
    var asset = typeof assetOrKey === 'string'
      ? (window.SHOWCASE_ASSETS || {})[assetOrKey] : assetOrKey;
    ensureStyle();

    var root = el('div', 'mv-root');
    if (opts.fill) root.style.height = '100%';
    else root.style.aspectRatio = opts.aspect || '4 / 3';
    var canvas = el('canvas');
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', 'Interactive 3D view of the UV-textured mesh');
    var msg = el('div', 'mv-msg', 'Loading Mesh');
    root.appendChild(canvas);
    root.appendChild(msg);
    container.appendChild(root);

    var destroyed = false;
    var noop = { destroy: function () { if (root.parentNode) root.parentNode.removeChild(root); },
                 setMode: function () {}, setWireframe: function () {}, resetView: function () {} };
    if (!asset) { msg.textContent = 'Mesh Asset Not Found'; return noop; }

    var gl = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true,
                                           premultipliedAlpha: false,
                                           preserveDrawingBuffer: !!opts.preserveDrawingBuffer });
    if (!gl) { msg.textContent = 'WebGL 2 Is Not Available in This Browser'; return noop; }

    var mesh, prog, lineProg;
    try {
      mesh = decodeAsset(asset);
      prog = compile(gl, VS, FS);
      lineProg = compile(gl, VS_LINE, FS_LINE);
    } catch (err) {
      msg.textContent = 'Could Not Initialize the Viewer';
      if (window.console) console.error(err);
      return noop;
    }

    var vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    function attrib(loc, data, size, type, normalized) {
      var b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, type, normalized, 0, 0);
      return b;
    }
    var bPos = attrib(0, mesh.pos, 3, gl.FLOAT, false);
    var bUV = attrib(1, mesh.uvs, 2, gl.UNSIGNED_SHORT, true);
    var bNrm = attrib(2, mesh.nrm, 3, gl.FLOAT, false);
    var bIdx = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bIdx);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    var lineVao = null, bEdge = null, edgeCount = 0;

    var aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    function placeholder(rgba) {
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgba));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      return t;
    }
    var tex = {
      albedo: placeholder([150, 150, 150, 255]),
      normal: placeholder([128, 128, 255, 255]),
      roughness: placeholder([150, 150, 150, 255])
    };
    var pending = 0, failed = false;
    function loadTexture(key, uri, single) {
      if (!uri) return;
      pending++;
      var img = new Image(), src = textureSrc(uri);
      function release() { }
      img.onload = function () {
        release();
        if (destroyed) return;
        var t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        if (single) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img);
        else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT,
                                    Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
        gl.deleteTexture(tex[key]);
        tex[key] = t;
        if (--pending === 0 && !failed) msg.textContent = '';
        requestRender();
      };
      img.onerror = function () {
        release();
        failed = true;
        msg.textContent = 'Could Not Decode the Textures';
      };
      img.src = src;
    }
    msg.textContent = 'Loading Textures';
    loadTexture('albedo', asset.textures && asset.textures.albedo, false);
    loadTexture('normal', asset.textures && asset.textures.normal, false);
    loadTexture('roughness', asset.textures && asset.textures.roughness, true);
    if (pending === 0) msg.textContent = '';

    var FOV = 30 * DEG;
    var home = {
      az: (opts.view && opts.view.azimuth != null ? opts.view.azimuth : 295) * DEG,
      el: (opts.view && opts.view.elevation != null ? opts.view.elevation : 14) * DEG,
      dist: (opts.view && opts.view.distance) || 1.0
    };
    var cam = { az: home.az, el: home.el, dist: home.dist, pan: [0, 0, 0] };
    var mode = MODE_ID[opts.mode] != null ? opts.mode : 'textured';
    var wire = false;
    var autoRotate = opts.autoRotate !== false;
    var visible = true;
    var raf = 0, lastT = 0;

    var buttons = {}, wireBtn = null;
    if (opts.toolbar !== false) {
      var bar = el('div', 'mv-bar');
      MODES.forEach(function (m) {
        var b = el('button', 'mv-btn', m.label);
        b.type = 'button';
        b.addEventListener('click', function () { setMode(m.key); });
        buttons[m.key] = b;
        bar.appendChild(b);
      });
      bar.appendChild(el('span', 'mv-sep'));
      wireBtn = el('button', 'mv-btn', 'Wireframe');
      wireBtn.type = 'button';
      wireBtn.addEventListener('click', function () { setWireframe(!wire); });
      bar.appendChild(wireBtn);
      var reset = el('button', 'mv-btn', 'Reset View');
      reset.type = 'button';
      reset.addEventListener('click', function () { resetView(); });
      bar.appendChild(reset);
      root.appendChild(bar);
      var faces = asset.faces ? Math.round(asset.faces / 1000) + 'K Faces, ' : '';
      var ts = asset.texture_size ? asset.texture_size[0] + ' px Maps' : '';
      root.appendChild(el('div', 'mv-hint', faces + ts + '\nDrag to Orbit, Scroll or Pinch to Zoom, Shift-Drag to Pan'));
      root.lastChild.style.whiteSpace = 'pre-line';
    }
    function syncButtons() {
      for (var k in buttons) buttons[k].classList.toggle('mv-on', k === mode);
      if (wireBtn) wireBtn.classList.toggle('mv-on', wire);
    }
    function setMode(m) {
      if (MODE_ID[m] == null) return;
      mode = m; syncButtons(); requestRender();
    }
    function setWireframe(on) {
      wire = !!on;
      if (wire && !lineVao) {
        var edges = buildEdges(mesh);
        edgeCount = edges.length;
        lineVao = gl.createVertexArray();
        gl.bindVertexArray(lineVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, bPos);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
        bEdge = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bEdge);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, edges, gl.STATIC_DRAW);
        gl.bindVertexArray(null);
      }
      syncButtons(); requestRender();
    }
    function resetView() {
      cam.az = home.az; cam.el = home.el; cam.dist = home.dist; cam.pan = [0, 0, 0];
      requestRender();
    }
    syncButtons();

    var maxDpr = opts.maxPixelRatio || 2;
    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      var w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      var h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    }

    function draw() {
      resize();
      var W = canvas.width, H = canvas.height;
      gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      var R = mesh.radius;
      var d = R / Math.sin(FOV / 2) * 1.02 * cam.dist;
      var c = [mesh.center[0] + cam.pan[0], mesh.center[1] + cam.pan[1], mesh.center[2] + cam.pan[2]];
      var ce = Math.cos(cam.el);
      var eye = [c[0] + d * ce * Math.cos(cam.az), c[1] + d * ce * Math.sin(cam.az), c[2] + d * Math.sin(cam.el)];
      var view = lookAt(eye, c, [0, 0, 1]);
      var near = Math.max(d - R * 1.6, d * 0.02), far = d + R * 1.6;
      var vp = mul4(perspective(FOV, W / H, near, far), view.m);

      var right = view.x, up = view.y, back = view.z;
      var key = comb(back, 0.78, up, 0.55, right, -0.42);
      var fill = comb(back, 0.80, up, -0.05, right, 0.62);
      var rim = comb(back, -0.65, up, 0.55, right, 0.25);

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.BLEND);
      if (wire) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1); }
      else gl.disable(gl.POLYGON_OFFSET_FILL);

      var u = prog.u;
      gl.useProgram(prog.prog);
      gl.uniformMatrix4fv(u.uViewProj, false, vp);
      gl.uniform3fv(u.uEye, eye);
      gl.uniform1i(u.uMode, MODE_ID[mode]);
      gl.uniform3fv(u.uL0, key); gl.uniform3fv(u.uL1, fill); gl.uniform3fv(u.uL2, rim);
      gl.uniform3f(u.uC0, 2.9, 2.8, 2.65);
      gl.uniform3f(u.uC1, 0.85, 0.9, 1.0);
      gl.uniform3f(u.uC2, 1.6, 1.65, 1.8);
      gl.uniform3f(u.uSky, 0.30, 0.32, 0.36);
      gl.uniform3f(u.uGround, 0.10, 0.09, 0.08);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.albedo);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.normal);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex.roughness);
      gl.uniform1i(u.uAlbedo, 0); gl.uniform1i(u.uNormalMap, 1); gl.uniform1i(u.uRough, 2);
      gl.bindVertexArray(vao);
      gl.drawElements(gl.TRIANGLES, mesh.idx.length, gl.UNSIGNED_INT, 0);

      if (wire && lineVao) {
        gl.useProgram(lineProg.prog);
        gl.uniformMatrix4fv(lineProg.u.uViewProj, false, vp);
        var dark = mode === 'clay' || mode === 'roughness';
        var pxPerUnit = H / (2 * d * Math.tan(FOV / 2));
        var edgePx = (mesh.meanEdge || 0) * pxPerUnit;
        var fade = Math.max(0.12, Math.min(1, (edgePx - 1) / 6));
        gl.uniform4f(lineProg.u.uColor, dark ? 0.08 : 0.88, dark ? 0.2 : 0.94, dark ? 0.38 : 1.0,
                     (dark ? 0.6 : 0.35) * fade);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.bindVertexArray(lineVao);
        gl.drawElements(gl.LINES, edgeCount, gl.UNSIGNED_INT, 0);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
      gl.bindVertexArray(null);
    }

    function frame(t) {
      raf = 0;
      if (destroyed) return;
      if (autoRotate && lastT) cam.az += Math.min(t - lastT, 100) * 0.001 * 10 * DEG;
      lastT = t;
      draw();
      if (autoRotate && visible) raf = requestAnimationFrame(frame);
    }
    function requestRender() {
      if (!raf && !destroyed && visible) raf = requestAnimationFrame(frame);
    }
    function stopAuto() { autoRotate = false; lastT = 0; }

    var pointers = {}, npointers = 0, pinch = null;
    function onDown(e) {
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { }
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey };
      npointers++;
      canvas.classList.add('mv-drag');
      stopAuto();
      if (npointers === 2) pinch = null;
      e.preventDefault();
    }
    function pinchState() {
      var ids = Object.keys(pointers);
      var a = pointers[ids[0]], b = pointers[ids[1]];
      return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    }
    function panBy(dx, dy) {
      var R = mesh.radius, d = R / Math.sin(FOV / 2) * cam.dist;
      var s = 2 * d * Math.tan(FOV / 2) / Math.max(canvas.clientHeight, 1);
      var ce = Math.cos(cam.el);
      var back = [ce * Math.cos(cam.az), ce * Math.sin(cam.az), Math.sin(cam.el)];
      var right = norm(cross([0, 0, 1], back)), up = cross(back, right);
      for (var i = 0; i < 3; i++) cam.pan[i] += (-dx * right[i] + dy * up[i]) * s;
      var lim = R * 0.8, l = Math.sqrt(dot(cam.pan, cam.pan));
      if (l > lim) cam.pan = cam.pan.map(function (v) { return v * lim / l; });
    }
    function onMove(e) {
      var p = pointers[e.pointerId];
      if (!p) return;
      if (npointers === 2) {
        p.x = e.clientX; p.y = e.clientY;
        var s = pinchState();
        if (pinch && s.d > 0) {
          cam.dist = Math.min(3, Math.max(0.25, cam.dist * pinch.d / s.d));
          panBy(s.x - pinch.x, s.y - pinch.y);
        }
        pinch = s;
        requestRender();
        return;
      }
      var dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (p.pan || e.shiftKey) panBy(dx, dy);
      else {
        cam.az -= dx * 0.008;
        cam.el = Math.max(-85 * DEG, Math.min(85 * DEG, cam.el + dy * 0.008));
      }
      requestRender();
    }
    function onUp(e) {
      if (!pointers[e.pointerId]) return;
      delete pointers[e.pointerId];
      npointers = Math.max(0, npointers - 1);
      pinch = null;
      if (!npointers) canvas.classList.remove('mv-drag');
    }
    function onWheel(e) {
      e.preventDefault();
      stopAuto();
      var dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      cam.dist = Math.min(3, Math.max(0.25, cam.dist * Math.exp(dy * 0.0012)));
      requestRender();
    }
    function onDbl() { stopAuto(); resetView(); }
    function onCtx(e) { e.preventDefault(); }
    function onLost(e) { e.preventDefault(); msg.textContent = 'WebGL Context Lost'; }
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('dblclick', onDbl);
    canvas.addEventListener('contextmenu', onCtx);
    canvas.addEventListener('webglcontextlost', onLost);

    var ro = window.ResizeObserver ? new ResizeObserver(function () { requestRender(); }) : null;
    if (ro) ro.observe(root);
    else window.addEventListener('resize', requestRender);
    var io = window.IntersectionObserver ? new IntersectionObserver(function (ents) {
      visible = ents[ents.length - 1].isIntersecting;
      if (visible) { lastT = 0; requestRender(); }
    }) : null;
    if (io) io.observe(root);

    requestRender();

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      if (ro) ro.disconnect(); else window.removeEventListener('resize', requestRender);
      if (io) io.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('dblclick', onDbl);
      canvas.removeEventListener('contextmenu', onCtx);
      canvas.removeEventListener('webglcontextlost', onLost);
      [bPos, bUV, bNrm, bIdx, bEdge].forEach(function (b) { if (b) gl.deleteBuffer(b); });
      for (var k in tex) gl.deleteTexture(tex[k]);
      gl.deleteVertexArray(vao);
      if (lineVao) gl.deleteVertexArray(lineVao);
      gl.deleteProgram(prog.prog);
      gl.deleteProgram(lineProg.prog);
      var lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      if (root.parentNode) root.parentNode.removeChild(root);
    }

    return {
      destroy: destroy,
      setMode: setMode,
      setWireframe: setWireframe,
      resetView: resetView,
      canvas: canvas,
      modes: MODES.map(function (m) { return m.key; }),
      _draw: draw
    };
  }

  window.MeshViewer = { mount: mount, modes: MODES.slice() };
})();
