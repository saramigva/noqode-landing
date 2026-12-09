/* noqode · particle stage
   Thousands of points of light that assemble on arrival, spell the visitor's
   business name as they type it, then become a website, a phone and "Gratis."
   as the pinned hero is scrolled. Hand-written WebGL1, no dependencies. */
(function () {
  'use strict';
  var stage = document.getElementById('top');
  var cv = document.getElementById('fx');
  if (!stage || !cv) return;
  var gl = cv.getContext('webgl', { antialias: false, alpha: true, depth: false, powerPreference: 'high-performance' });
  if (!gl) { document.documentElement.classList.add('no-fx'); return; }

  var small = matchMedia('(max-width: 760px)').matches;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var N = small ? 8000 : 24000;
  var D = 4.2, F = D / 1.2;               // camera distance; visible half-height at z=0 is 1.2

  var pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), tgt = new Float32Array(N * 3), seed = new Float32Array(N);
  for (var i = 0; i < N; i++) {
    seed[i] = Math.random();
    var u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, rr = 5 + Math.random() * 7, s1 = Math.sqrt(1 - u * u);
    pos[i * 3] = s1 * Math.cos(th) * rr; pos[i * 3 + 1] = u * rr; pos[i * 3 + 2] = s1 * Math.sin(th) * rr - 2;
  }

  // ---------- GL ----------
  function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  var prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, [
    'attribute vec3 aPos; attribute float aSeed;',
    'uniform float uT,uRot,uSpin,uTx,uTy,uF,uD,uAspect,uSize,uAlpha;',
    'varying float vSeed; varying float vA;',
    'void main(){',
    ' vec3 p=aPos;',
    ' p*=1.0+uSpin*0.045*sin(uT*1.25+aSeed*6.2831+p.y*3.2);',
    ' p+=0.007*vec3(sin(uT*1.7+aSeed*40.0),cos(uT*1.3+aSeed*31.0),sin(uT*1.1+aSeed*23.0));',
    ' float c=cos(uRot),s=sin(uRot); p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);',
    ' c=cos(uTx); s=sin(uTx); p=vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);',
    ' c=cos(uTy); s=sin(uTy); p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);',
    ' float z=max(uD-p.z,0.3); float k=uF/z;',
    ' gl_Position=vec4(p.x*k/uAspect,p.y*k,0.0,1.0);',
    ' gl_PointSize=uSize*k*(0.55+aSeed*0.95);',
    ' vSeed=aSeed; vA=clamp(1.7-z*0.22,0.3,1.0)*uAlpha;',
    '}'].join('\n')));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, [
    'precision mediump float; varying float vSeed; varying float vA; uniform float uDark;',
    'void main(){',
    ' vec2 d=gl_PointCoord-0.5; float r=length(d); if(r>0.5) discard;',
    ' float a=smoothstep(0.5,0.0,r); a*=a;',
    ' vec3 l1=vec3(0.06,0.06,0.07), l2=vec3(0.22,0.22,0.24), l3=vec3(0.42,0.42,0.44);',
    ' vec3 d1=vec3(0.62,0.61,0.58), d2=vec3(0.86,0.85,0.82), d3=vec3(1.0,1.0,1.0);',
    ' vec3 c1=mix(l1,d1,uDark), c2=mix(l2,d2,uDark), c3=mix(l3,d3,uDark);',
    ' vec3 col=vSeed<0.55?mix(c1,c2,vSeed/0.55):mix(c2,c3,(vSeed-0.55)/0.45);',
    ' if(vSeed>0.982) col=mix(vec3(0.63,0.38,0.24),vec3(0.95,0.74,0.56),uDark);',
    ' float al=min(a*vA*mix(0.9,0.8,uDark),1.0); gl_FragColor=vec4(col*al,al);',
    '}'].join('\n')));
  gl.linkProgram(prog); gl.useProgram(prog);
  var U = {}; ['uT', 'uRot', 'uSpin', 'uTx', 'uTy', 'uF', 'uD', 'uAspect', 'uSize', 'uAlpha', 'uDark'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
  var bPos = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bPos); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
  var aPos = gl.getAttribLocation(prog, 'aPos'); gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
  var bSeed = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bSeed); gl.bufferData(gl.ARRAY_BUFFER, seed, gl.STATIC_DRAW);
  var aSeed = gl.getAttribLocation(prog, 'aSeed'); gl.enableVertexAttribArray(aSeed); gl.vertexAttribPointer(aSeed, 1, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.clearColor(0, 0, 0, 0);
  function setTheme(dark) { gl.uniform1f(U.uDark, dark ? 1 : 0); if (dark) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
  setTheme(document.documentElement.getAttribute('data-theme') === 'dark');
  gl.uniform1f(U.uF, F); gl.uniform1f(U.uD, D);

  var dpr = 1, aspect = 1, W = 1.2;  // W = visible half-width at z=0
  function resize() {
    dpr = Math.min(devicePixelRatio || 1, small ? 2 : 1.75);
    var w = cv.clientWidth, h = cv.clientHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    gl.viewport(0, 0, cv.width, cv.height);
    aspect = w / h; W = 1.2 * aspect;
    gl.uniform1f(U.uAspect, aspect);
    gl.uniform1f(U.uSize, (small ? 2.5 : 2.7) * dpr * Math.max(.8, Math.min(1.3, h / 900)));
    key = ''; // force shape rebuild
  }

  // ---------- shapes ----------
  function sphere(r, cx, cy) {
    var ringN = Math.floor(N * 0.22), ga = Math.PI * (3 - Math.sqrt(5)), sN = N - ringN;
    for (var i = 0; i < sN; i++) {
      var y = 1 - (i / (sN - 1)) * 2, rad = Math.sqrt(1 - y * y), t = ga * i;
      tgt[i * 3] = cx + Math.cos(t) * rad * r; tgt[i * 3 + 1] = cy + y * r; tgt[i * 3 + 2] = Math.sin(t) * rad * r;
    }
    for (var j = sN; j < N; j++) {   // a tilted ring of light around it
      var a = Math.random() * Math.PI * 2, rr = r * (1.45 + Math.random() * 0.28), x = Math.cos(a) * rr, z = Math.sin(a) * rr, yy = (Math.random() - .5) * r * 0.05;
      var tilt = 0.42, y2 = yy * Math.cos(tilt) - z * Math.sin(tilt), z2 = yy * Math.sin(tilt) + z * Math.cos(tilt);
      tgt[j * 3] = cx + x; tgt[j * 3 + 1] = cy + y2; tgt[j * 3 + 2] = z2;
    }
  }
  function braces(h, cx, cy) {
    var cw = 900, ch = 520;
    var pts = sample(cw, ch, function (c) {
      c.lineWidth = 26; c.lineCap = 'round'; c.lineJoin = 'round';
      function brace(xl, xr, tip) {   // xl: stem, xr: ends, tip: point
        var top = 40, bot = ch - 40, mid = ch / 2;
        c.beginPath(); c.moveTo(xr, top);
        c.quadraticCurveTo(xl, top, xl, top + 70); c.lineTo(xl, mid - 62);
        c.quadraticCurveTo(xl, mid, tip, mid); c.quadraticCurveTo(xl, mid, xl, mid + 62);
        c.lineTo(xl, bot - 70); c.quadraticCurveTo(xl, bot, xr, bot); c.stroke();
      }
      brace(190, 270, 120); brace(cw - 190, cw - 270, cw - 120);
      c.fillRect(cw / 2 - 11, ch * 0.27, 22, ch * 0.46);              // the caret
    });
    var width = h * cw / ch;
    for (var i = 0; i < N; i++) {
      var k = (i % (pts.length / 2)) * 2;
      tgt[i * 3] = cx + pts[k] * width + (Math.random() - .5) * 0.01;
      tgt[i * 3 + 1] = cy - pts[k + 1] * h + (Math.random() - .5) * 0.01;
      tgt[i * 3 + 2] = (Math.random() - .5) * h * 0.22;             // extruded: it has thickness when it turns
    }
  }
  var cvs = document.createElement('canvas'), cx2 = cvs.getContext('2d', { willReadFrequently: true });
  function sample(cw, ch, draw) {
    cvs.width = cw; cvs.height = ch; cx2.clearRect(0, 0, cw, ch); cx2.fillStyle = '#fff'; cx2.strokeStyle = '#fff';
    draw(cx2, cw, ch);
    var data = cx2.getImageData(0, 0, cw, ch).data, pts = [];
    for (var y = 0; y < ch; y += 2) for (var x = 0; x < cw; x += 2) if (data[(y * cw + x) * 4 + 3] > 120) pts.push(x / cw - .5, y / ch - .5);
    return pts;
  }
  function place(pts, width, ratio, cx, cy, depth) {   // pts normalised; width in world units; ratio = h/w of source
    var n = pts.length / 2; if (!n) return sphere(.6, cx, cy);
    for (var i = 0; i < N; i++) {
      var k = (n >= N ? Math.floor(i * n / N) : (i % n)) * 2, jit = n >= N ? 0.002 : 0.012;
      tgt[i * 3] = cx + pts[k] * width + (Math.random() - .5) * jit;
      tgt[i * 3 + 1] = cy - pts[k + 1] * width * ratio + (Math.random() - .5) * jit;
      tgt[i * 3 + 2] = (Math.random() - .5) * depth;
    }
  }
  function font(px) { return '900 ' + px + 'px Archivo, "Arial Black", sans-serif'; }
  function textShape(str, maxW, maxH, cx, cy) {
    var cw = 1000, ch = 300;
    var pts = sample(cw, ch, function (c) {
      try { c.fontStretch = 'expanded'; } catch (e) {}
      c.font = font(200); var m = c.measureText(str).width || 1;
      var fs = Math.min(200 * cw * 0.96 / m, ch * 0.78);
      c.font = font(fs); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(str, cw / 2, ch / 2 + fs * 0.04);
    });
    // fit by ink bounds so short and long names both fill the area
    var minx = 1, maxx = -1, miny = 1, maxy = -1;
    for (var i = 0; i < pts.length; i += 2) { minx = Math.min(minx, pts[i]); maxx = Math.max(maxx, pts[i]); miny = Math.min(miny, pts[i + 1]); maxy = Math.max(maxy, pts[i + 1]); }
    var bw = (maxx - minx) || 1, bh = ((maxy - miny) || 1) * ch / cw, scale = Math.min(maxW / bw, maxH / bh);
    var mx = (minx + maxx) / 2, my = (miny + maxy) / 2;
    for (var j = 0; j < pts.length; j += 2) { pts[j] -= mx; pts[j + 1] -= my; }
    place(pts, scale, ch / cw, cx, cy, 0.12);
  }
  function rrect(c, x, y, w, h, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); }
  function fitText(c, str, maxW, px) { c.font = font(px); var m = c.measureText(str).width; if (m > maxW) c.font = font(px * maxW / m); }
  function browserShape(label, width, cx, cy) {
    var cw = 700, ch = 460;
    var pts = sample(cw, ch, function (c) {
      c.lineWidth = 5; rrect(c, 6, 6, cw - 12, ch - 12, 22); c.stroke();
      c.beginPath(); c.moveTo(6, 62); c.lineTo(cw - 6, 62); c.stroke();
      [40, 70, 100].forEach(function (x) { c.beginPath(); c.arc(x, 34, 8, 0, 7); c.fill(); });
      rrect(c, 150, 22, 360, 24, 12); c.lineWidth = 3; c.stroke();
      c.textBaseline = 'alphabetic'; fitText(c, label, 360, 60); c.fillText(label, 50, 170);
      c.fillRect(50, 205, 300, 7); c.fillRect(50, 228, 250, 7); c.fillRect(50, 251, 280, 7);
      c.lineWidth = 5; rrect(c, 50, 300, 170, 54, 27); c.stroke();
      rrect(c, 440, 110, 210, 250, 14); c.stroke();
      c.beginPath(); c.moveTo(455, 340); c.lineTo(520, 260); c.lineTo(565, 310); c.lineTo(595, 285); c.lineTo(635, 340); c.stroke();
      c.beginPath(); c.arc(600, 160, 18, 0, 7); c.stroke();
      c.lineWidth = 4; for (var k = 0; k < 3; k++) { rrect(c, 50 + k * 205, 390, 185, 34, 8); c.stroke(); }
    });
    place(pts, width, ch / cw, cx, cy, 0.08);
  }
  function phoneShape(label, height, cx, cy) {
    var cw = 320, ch = 620;
    var pts = sample(cw, ch, function (c) {
      c.lineWidth = 6; rrect(c, 8, 8, cw - 16, ch - 16, 46); c.stroke();
      rrect(c, 115, 24, 90, 22, 11); c.fill();
      rrect(c, 34, 80, cw - 68, 190, 14); c.lineWidth = 4; c.stroke();
      c.beginPath(); c.moveTo(48, 255); c.lineTo(120, 170); c.lineTo(170, 225); c.lineTo(205, 195); c.lineTo(272, 255); c.stroke();
      c.textBaseline = 'alphabetic'; fitText(c, label, cw - 68, 40); c.fillText(label, 34, 335);
      c.fillRect(34, 362, 220, 6); c.fillRect(34, 382, 180, 6);
      c.lineWidth = 5; rrect(c, 34, 420, cw - 68, 56, 28); c.stroke();
      rrect(c, 34, 500, 116, 70, 10); c.lineWidth = 3; c.stroke(); rrect(c, 170, 500, 116, 70, 10); c.stroke();
    });
    var width = height * cw / ch;
    place(pts, width, ch / cw, cx, cy, 0.08);
  }
  function scatter() {
    for (var i = 0; i < N; i++) {
      var u = seed[i] * 2 - 1, th = (i * 2.399963) % (Math.PI * 2), r = 2.4 + ((i * 7919) % 1000) / 1000 * 3, s1 = Math.sqrt(1 - u * u);
      tgt[i * 3] = s1 * Math.cos(th) * r * aspect; tgt[i * 3 + 1] = u * r; tgt[i * 3 + 2] = s1 * Math.sin(th) * r - 1;
    }
  }

  // ---------- state ----------
  var name = '', lang = 'es', step = 0, key = '', spin = 0, sway = true, rot = 0, alpha = 0, fontsReady = false;
  var words = { es: 'Gratis.', pt: 'Grátis.' }, fallback = { es: 'Tu negocio', pt: 'O teu negócio' };
  function layout() {
    var wide = aspect > 1.05, label = name || fallback[lang];
    if (step === 0) {
      if (name && fontsReady) {
        if (wide) textShape(name, W * 0.8, 0.5, W * 0.5, 0.02); else textShape(name, W * 1.8, 0.5, 0, 0.62);
      } else if (wide) braces(Math.min(1.15, W * 0.42), W * 0.5, 0.02); else braces(W * 0.95, 0, 0.55);
      spin = 0; sway = !(name && fontsReady);
    } else if (step === 1) {
      if (wide) browserShape(label, Math.min(W * 0.95, 2.0), W * 0.42, 0.02); else browserShape(label, W * 1.8, 0, 0.5);
      spin = 0; sway = false;
    } else if (step === 2) {
      if (wide) phoneShape(label, 1.65, W * 0.42, 0.0); else phoneShape(label, 1.15, 0, 0.5);
      spin = 0; sway = false;
    } else if (step === 3) {
      if (wide) textShape(words[lang], W * 1.7, 0.95, 0, 0.18); else textShape(words[lang], W * 1.85, 0.6, 0, 0.42);
      spin = 0; sway = false;
    } else { scatter(); spin = 0.3; sway = false; }
    if (reduce) pos.set(tgt);
  }
  function refresh() {
    var k = step + '|' + name + '|' + lang + '|' + aspect.toFixed(3) + '|' + fontsReady;
    if (k !== key) { key = k; layout(); }
  }

  function progress() {
    var r = stage.getBoundingClientRect(), span = r.height - innerHeight;
    return span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
  }
  function stepFor(p) { return p < 0.14 ? 0 : p < 0.36 ? 1 : p < 0.57 ? 2 : p < 0.9 ? 3 : 4; }

  var mx = 9, my = 9, tx = 0, ty = 0, ptx = 0, pty = 0;
  addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    var nx = e.clientX / innerWidth * 2 - 1, ny = -(e.clientY / innerHeight * 2 - 1);
    mx = nx * W; my = ny * 1.2; ptx = ny * 0.16; pty = nx * 0.22;
  }, { passive: true });
  document.addEventListener('pointerleave', function () { mx = my = 9; ptx = pty = 0; });

  var visible = true, last = performance.now(), t0 = last;
  new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) requestAnimationFrame(frame); }).observe(stage);

  function frame(now) {
    if (!visible) return;
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    var p = progress(), s = stepFor(p);
    if (s !== step) { step = s; document.documentElement.style.setProperty('--fx-step', s); stage.setAttribute('data-step', s); }
    refresh();
    // global alpha: fade in on arrival, fade out as the stage hands over
    var targetA = s === 4 ? Math.max(0, 1 - (p - 0.9) / 0.08) : 1;
    alpha += (targetA - alpha) * (reduce ? 1 : 0.06);
    var f = dt * 60;
    if (!reduce) {
      var R2 = 0.06;
      for (var i = 0; i < N; i++) {
        var i3 = i * 3, kk = 0.022 + seed[i] * 0.03;
        var dx = pos[i3] - mx, dy = pos[i3 + 1] - my, d2 = dx * dx + dy * dy, push = 0;
        if (d2 < R2) push = (1 - d2 / R2) * 0.012;
        vel[i3] = (vel[i3] + (tgt[i3] - pos[i3]) * kk * f + dx * push * f) * 0.86;
        vel[i3 + 1] = (vel[i3 + 1] + (tgt[i3 + 1] - pos[i3 + 1]) * kk * f + dy * push * f) * 0.86;
        vel[i3 + 2] = (vel[i3 + 2] + (tgt[i3 + 2] - pos[i3 + 2]) * kk * f) * 0.86;
        pos[i3] += vel[i3] * f; pos[i3 + 1] += vel[i3 + 1] * f; pos[i3 + 2] += vel[i3 + 2] * f;
      }
      if (sway) rot += (Math.sin((now - t0) / 1000 * 0.55) * 0.62 - rot) * 0.04;
      else if (spin > 0) rot += dt * 0.28 * spin;
      else { var tg = Math.round(rot / (Math.PI * 2)) * Math.PI * 2; rot += (tg - rot) * 0.06; }
      tx += (ptx - tx) * 0.05; ty += (pty - ty) * 0.05;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, bPos); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
    gl.uniform1f(U.uT, reduce ? 0 : (now - t0) / 1000);
    gl.uniform1f(U.uRot, rot); gl.uniform1f(U.uSpin, reduce ? 0 : (sway ? 0.35 : spin));
    gl.uniform1f(U.uTx, tx); gl.uniform1f(U.uTy, ty); gl.uniform1f(U.uAlpha, alpha);
    gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.POINTS, 0, N);
    requestAnimationFrame(frame);
  }

  resize(); addEventListener('resize', resize);
  if (document.fonts && document.fonts.load) document.fonts.load('900 100px Archivo').then(function () { fontsReady = true; key = ''; }, function () { fontsReady = true; });
  else fontsReady = true;
  window.nqFx = {
    name: function (n) { name = (n || '').trim().slice(0, 28); },
    lang: function (l) { lang = l === 'pt' ? 'pt' : 'es'; },
    theme: function (dark) { setTheme(!!dark); }
  };
  requestAnimationFrame(frame);
})();
