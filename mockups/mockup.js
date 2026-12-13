/*
 * Phase 0 mockup renderer. Classic script: exposes window.renderMockup(config).
 * Draws a frozen frame: figlet banner, Lorenz attractor panel, grapher panel,
 * into a character grid, then paints the grid on a canvas.
 * No modules, no external requests; works from file:// and static servers.
 */
(function () {
  'use strict';

  var FONT_CSS =
    '@font-face{font-family:"JetBrains Mono";src:url("fonts/JetBrainsMono-Regular.woff2") format("woff2");font-weight:400;font-style:normal;font-display:swap}' +
    '@font-face{font-family:"IBM Plex Mono";src:url("fonts/IBMPlexMono-Regular.woff2") format("woff2");font-weight:400;font-style:normal;font-display:swap}' +
    '@font-face{font-family:"Courier Prime";src:url("fonts/CourierPrime-Regular.ttf") format("truetype");font-weight:400;font-style:normal;font-display:swap}' +
    '@font-face{font-family:"Source Serif 4";src:url("fonts/SourceSerif4.ttf") format("truetype");font-weight:400;font-style:normal;font-display:swap}';

  function injectStyles(cfg, gridColor, embed) {
    if (!window.__mockupFontCss) {
      var fs = document.createElement('style');
      fs.textContent = FONT_CSS;
      document.head.appendChild(fs);
      window.__mockupFontCss = true;
    }
    if (embed) return; // embedded canvas: no page-level styles
    var st = document.createElement('style');
    st.textContent =
      'html,body{margin:0;padding:0;height:100%;background:' + cfg.bg + '}' +
      'canvas{display:block}' +
      '#frame{margin:0 auto;outline:1px solid ' + gridColor + '}' +
      '#label{position:fixed;left:10px;bottom:10px;max-width:60ch;z-index:10;' +
      'font-family:"Source Serif 4",Georgia,serif;font-size:13px;line-height:1.45;' +
      'color:' + cfg.fg + ';background:' + cfg.bg + ';border:1px solid ' + gridColor + ';padding:8px 10px}' +
      '#label a{color:' + (cfg.accent || cfg.fg) + '}' +
      '#label .sw{display:inline-block;width:0.9em;height:0.9em;vertical-align:-0.1em;border:1px solid ' + gridColor + '}';
    document.head.appendChild(st);
  }

  function hexMix(hexA, hexB, t) { // mix hexA t toward hexB
    function p(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
    var a = p(hexA), b = p(hexB);
    var c = a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); });
    return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
  }

  // ---------- maths: Lorenz ----------

  function lorenzPoints() {
    var sx = 1, sy = 1, sz = 1, dt = 0.005;
    var sg = 10, rho = 28, be = 8 / 3;
    function d(x, y, z) { return [sg * (y - x), x * (rho - z) - y, x * y - be * z]; }
    function rk4() {
      var k1 = d(sx, sy, sz);
      var k2 = d(sx + k1[0] * dt / 2, sy + k1[1] * dt / 2, sz + k1[2] * dt / 2);
      var k3 = d(sx + k2[0] * dt / 2, sy + k2[1] * dt / 2, sz + k2[2] * dt / 2);
      var k4 = d(sx + k3[0] * dt, sy + k3[1] * dt, sz + k3[2] * dt);
      sx += dt * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]) / 6;
      sy += dt * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]) / 6;
      sz += dt * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]) / 6;
    }
    for (var i = 0; i < 2000; i++) rk4();
    var pts = [];
    var ca = Math.cos(-0.5), sa = Math.sin(-0.5);
    for (i = 0; i < 40000; i++) {
      rk4();
      var xr = sx * ca - sy * sa; // rotate about z axis
      pts.push([xr, sz]);
    }
    return pts;
  }

  // ---------- grid ----------

  function makeGrid(rows, cols) {
    var g = new Array(rows * cols);
    for (var i = 0; i < g.length; i++) g[i] = { ch: ' ', style: 'fg' };
    return g;
  }
  function put(g, cols, r, c, ch, style) {
    if (r < 0 || c < 0 || r >= g.length / cols || c >= cols) return;
    g[r * cols + c] = { ch: ch, style: style };
  }
  function putText(g, cols, r, c, s, style) {
    for (var i = 0; i < s.length; i++) put(g, cols, r, c + i, s[i], style);
  }

  // ---------- scenes ----------

  function drawLorenz(g, cols, area, cfg, cellW, cellH) {
    // area: {r0, c0, h, w}
    var pts = lorenzPoints();
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    pts.forEach(function (p) {
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
    });
    var pad = 1; // cells
    var aw = Math.max(4, area.w - 2 * pad), ah = Math.max(4, area.h - 2 * pad);
    // uniform scale in CSS pixels (keeps aspect, cell aspect included)
    var sc = Math.min((aw * cellW) / (maxX - minX), (ah * cellH) / (maxY - minY));
    var cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    var pixW = area.w * cellW, pixH = area.h * cellH;
    function cellOf(p) {
      var px = (p[0] - cx) * sc + pixW / 2;
      var py = pixH / 2 - (p[1] - cy) * sc;
      return [area.r0 + Math.floor(py / cellH), area.c0 + Math.floor(px / cellW)];
    }

    var styleCurve = 'fg';
    var n = pts.length;
    var headCells = {};
    for (var i = n - 40; i < n; i++) {
      var cc = cellOf(pts[i]);
      headCells[cc[0] * cols + cc[1]] = true;
    }

    if (cfg.lorenz.style === 'ramp') {
      var counts = {};
      var maxC = 0;
      pts.forEach(function (p) {
        var c = cellOf(p), k = c[0] * cols + c[1];
        counts[k] = (counts[k] || 0) + 1;
        if (counts[k] > maxC) maxC = counts[k];
      });
      var ramp = cfg.lorenz.ramp;
      Object.keys(counts).forEach(function (k) {
        var cnt = counts[k];
        var lvl = Math.log(1 + cnt) / Math.log(1 + maxC);
        var idx = Math.max(1, Math.round(lvl * (ramp.length - 1)));
        var kk = +k, r = Math.floor(kk / cols), c = kk % cols;
        put(g, cols, r, c, ramp[idx], (cfg.accent && headCells[kk]) ? 'accent' : styleCurve);
      });
    } else { // ASCII line chars by local direction
      var prev = cellOf(pts[0]);
      for (i = 1; i < n; i++) {
        var cur = cellOf(pts[i]);
        var dc = cur[1] - prev[1], dr = cur[0] - prev[0];
        var ch;
        var slope = dc === 0 ? Infinity : Math.abs(dr / dc);
        if (slope < 0.5) ch = '-';
        else if (slope > 2) ch = '|';
        else ch = (dc * dr < 0) ? '/' : '\\'; // screen y is down
        var k = cur[0] * cols + cur[1];
        put(g, cols, cur[0], cur[1], ch, (cfg.accent && headCells[k]) ? 'accent' : styleCurve);
        prev = cur;
      }
    }
  }

  function drawGrapher(g, cols, area, cfg, cellW, cellH) {
    var gridStyle = 'grid', axisStyle = 'fg';
    var curveStyle = cfg.accent ? 'accent' : 'fg';
    var box = cfg.grapher.style !== 'asclines'; // box-drawing chars for axes/curve
    var CH = box ? { h: '─', v: '│', x: '┼', up: '╱', dn: '╲' }
                 : { h: '-', v: '|', x: '+', up: '/', dn: '\\' };

    var x0 = -2 * Math.PI, x1 = 2 * Math.PI, y0 = -1.5, y1 = 1.5;
    function colOf(x) { return area.c0 + Math.floor((x - x0) / (x1 - x0) * area.w); }
    function rowOf(y) { return area.r0 + Math.floor((y1 - y) / (y1 - y0) * area.h); }
    function xOf(c) { return x0 + (c - area.c0 + 0.5) / area.w * (x1 - x0); }
    function f(x) { return Math.sin(x); }

    // gridlines: x = k*pi/2, y = +-0.5, +-1
    var gl = {};
    for (var k = -4; k <= 4; k++) {
      var c = colOf(k * Math.PI / 2);
      for (var r = area.r0; r < area.r0 + area.h; r++) gl[r * cols + c] = true;
    }
    [-1, -0.5, 0.5, 1].forEach(function (yv) {
      var r = rowOf(yv);
      for (var c = area.c0; c < area.c0 + area.w; c++) gl[r * cols + c] = true;
    });
    Object.keys(gl).forEach(function (kk) {
      var i = +kk, r = Math.floor(i / cols), c = i % cols;
      put(g, cols, r, c, '·', gridStyle);
    });

    // axes
    var ra = rowOf(0), ca = colOf(0);
    for (c = area.c0; c < area.c0 + area.w; c++) put(g, cols, ra, c, CH.h, axisStyle);
    for (r = area.r0; r < area.r0 + area.h; r++) put(g, cols, r, ca, CH.v, axisStyle);
    put(g, cols, ra, ca, CH.x, axisStyle);

    // tick labels are drawn AFTER the curve (see below)

    function rowF(yv) { return area.r0 + (y1 - yv) / (y1 - y0) * area.h; }

    if (cfg.grapher.style === 'ramp') {
      // coverage from perpendicular distance in screen pixels -> even stroke
      var ramp = ' .:-=+*#%@';
      // curve polyline in panel pixel coords, ~4 pts per column
      var NP = area.w * 4;
      var poly = new Array(NP + 1);
      for (var pi = 0; pi <= NP; pi++) {
        var px = x0 + pi / NP * (x1 - x0);
        poly[pi] = [pi / NP * area.w * cellW, rowF(f(px)) * cellH - area.r0 * cellH];
      }
      var thresh = 0.55 * cellW, SUB = 4;
      for (r = area.r0; r < area.r0 + area.h; r++) {
        for (c = area.c0; c < area.c0 + area.w; c++) {
          var cx0 = (c - area.c0) * cellW, cy0 = (r - area.r0) * cellH;
          // only segments overlapping this column's x-range +-cellW
          var i0 = Math.max(0, Math.floor((cx0 - cellW) / (area.w * cellW / NP)));
          var i1 = Math.min(NP, Math.ceil((cx0 + 2 * cellW) / (area.w * cellW / NP)));
          var covered = 0;
          for (var sy = 0; sy < SUB; sy++) {
            for (var sx = 0; sx < SUB; sx++) {
              var qx = cx0 + (sx + 0.5) / SUB * cellW;
              var qy = cy0 + (sy + 0.5) / SUB * cellH;
              var dmin = Infinity;
              for (var si = i0; si < i1; si++) {
                var a = poly[si], b = poly[si + 1];
                var vx = b[0] - a[0], vy = b[1] - a[1];
                var tt = ((qx - a[0]) * vx + (qy - a[1]) * vy) / (vx * vx + vy * vy || 1);
                tt = Math.max(0, Math.min(1, tt));
                var dx = qx - (a[0] + tt * vx), dy = qy - (a[1] + tt * vy);
                var dd = dx * dx + dy * dy;
                if (dd < dmin) dmin = dd;
              }
              if (dmin <= thresh * thresh) covered++;
            }
          }
          var idx = Math.round(covered / (SUB * SUB) * (ramp.length - 1));
          if (idx > 0) put(g, cols, r, c, ramp[idx], curveStyle);
        }
      }
    } else {
      // one pass per column: rows covered by the curve inside this column
      var S = 8;
      for (c = area.c0; c < area.c0 + area.w; c++) {
        var xa = x0 + (c - area.c0) / area.w * (x1 - x0);
        var xb = x0 + (c + 1 - area.c0) / area.w * (x1 - x0);
        var fl = rowF(f(xa)), fr = rowF(f(xb));
        var rMin = Math.min(fl, fr), rMax = Math.max(fl, fr);
        var hasPeak = false, prevDy = 0, py = f(xa);
        for (var s = 1; s <= S; s++) {
          var ys = f(xa + (xb - xa) * s / S);
          var frs = rowF(ys);
          rMin = Math.min(rMin, frs); rMax = Math.max(rMax, frs);
          var dy = ys - py;
          if (prevDy !== 0 && dy !== 0 && Math.sign(dy) !== prevDy) hasPeak = true;
          if (dy !== 0) prevDy = Math.sign(dy);
          py = ys;
        }
        var iMin = Math.max(area.r0, Math.floor(rMin));
        var iMax = Math.min(area.r0 + area.h - 1, Math.floor(rMax));
        if (iMin > iMax) continue;
        var m = ((fr - fl) * cellH) / cellW; // screen slope, aspect included
        if (iMin === iMax) {
          var ch;
          if (hasPeak || Math.abs(m) < 0.5) ch = CH.h;
          else ch = (m < 0) ? CH.up : CH.dn; // screen y down: rising = ╱
          put(g, cols, iMin, c, ch, curveStyle);
        } else {
          var fil = Math.abs(m) > 3 ? CH.v : ((m < 0) ? CH.up : CH.dn);
          for (var rr = iMin; rr <= iMax; rr++) put(g, cols, rr, c, fil, curveStyle);
        }
      }
    }

    // tick labels AFTER the curve: only into blank/'·' cells; shift if occupied
    function putLabel(r0, c0, text) {
      var maxR = area.r0 + area.h - 1, maxC = area.c0 + area.w - 1;
      for (var tryR = r0; tryR <= Math.min(r0 + 3, maxR); tryR++) {
        var cc0 = Math.max(area.c0, c0);
        var ok = true;
        for (var i = 0; i < text.length; i++) {
          if (cc0 + i > maxC) { ok = false; break; }
          var cur = g[tryR * cols + cc0 + i].ch;
          if (cur !== ' ' && cur !== '·') { ok = false; break; }
        }
        if (ok) { putText(g, cols, tryR, cc0, text, gridStyle); return; }
      }
    }
    function putLabelY(r0, c0, text) { // y labels: try column c0 then leftwards
      for (var tryC = c0; tryC >= Math.max(area.c0, c0 - 3); tryC--) {
        var ok = true;
        for (var i = 0; i < text.length; i++) {
          var cur = (r0 < area.r0 || r0 > area.r0 + area.h - 1 || tryC + i >= cols)
            ? ' ' : g[r0 * cols + tryC + i].ch;
          if (tryC + i < 0) { ok = false; break; }
          if (cur !== ' ' && cur !== '·') { ok = false; break; }
        }
        if (ok) { putText(g, cols, r0, tryC, text, gridStyle); return; }
      }
    }
    putLabel(ra + 1, colOf(Math.PI), 'π');
    putLabel(ra + 1, colOf(2 * Math.PI) - 1, '2π');
    putLabel(ra + 1, colOf(-Math.PI) - 1, '−π');
    putLabel(ra + 1, colOf(-2 * Math.PI) - 2, '−2π');
    putLabelY(rowOf(1), ca - 2, '1');
    putLabelY(rowOf(-1), ca - 3, '−1');
  }

  // ---------- banner ----------

  function drawBanner(g, cols, cfg, phone) {
    if (phone) {
      var name = 'Ramiar Chowdhury';
      var start = Math.floor((cols - name.length) / 2);
      putText(g, cols, 1, start, name, 'fg');
      var rule = cfg.grapher.style === 'asclines' ? '-'.repeat(cols) : '─'.repeat(cols);
      putText(g, cols, 2, 0, rule, 'fg');
      return 4; // first content row
    }
    var lines = (window.BANNERS || {})[cfg.banner] || ['Ramiar Chowdhury'];
    var maxLen = Math.max.apply(null, lines.map(function (l) { return l.length; }));
    var c0 = Math.max(0, Math.floor((cols - maxLen) / 2));
    lines.forEach(function (l, i) { putText(g, cols, 1 + i, c0, l, 'fg'); });
    return 1 + lines.length + 1;
  }

  // ---------- paint ----------

  function paint(ctx, g, cols, rows, cellW, cellH, cfg, gridColor, dpr) {
    var colors = { fg: cfg.fg, accent: cfg.accent || cfg.fg, grid: gridColor };
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = cfg.bg;
    ctx.fillRect(0, 0, cols * cellW, rows * cellH);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var cell = g[r * cols + c];
        if (cell.ch === ' ') continue;
        ctx.fillStyle = colors[cell.style];
        ctx.fillText(cell.ch, (c + 0.5) * cellW, (r + 0.55) * cellH);
      }
    }
  }

  // ---------- boot ----------

  window.renderMockup = function (cfg) {
    var gridColor = hexMix(cfg.fg, cfg.bg, 0.78);
    var embed = !!cfg.target;
    injectStyles(cfg, gridColor, embed);

    var phone = !embed && /[?&]view=phone/.test(location.search);
    var canvas = document.createElement('canvas');
    var cssW, cssH, cols;
    if (embed) {
      cols = cfg.cols; cssW = cfg.width; cssH = cfg.height;
      canvas.style.display = 'block';
      canvas.style.width = cssW + 'px';
      canvas.style.height = cssH + 'px';
    } else if (phone) {
      cols = 40; cssW = 390; cssH = 844;
      canvas.id = 'frame';
      canvas.style.width = cssW + 'px';
      canvas.style.height = cssH + 'px';
      // fixed positioning, no flex/auto margins: at a 390px window the frame
      // sits exactly at x=0; wider windows centre it (clamped at left edge)
      canvas.style.position = 'fixed';
      canvas.style.top = '0';
    } else {
      cols = cfg.cols;
      cssW = window.innerWidth; cssH = window.innerHeight;
    }
    (embed ? cfg.target : document.body).appendChild(canvas);
    function placeFrame() {
      if (!phone) return;
      canvas.style.left = Math.max(0, (window.innerWidth - cssW) / 2) + 'px';
    }
    placeFrame();
    window.addEventListener('resize', placeFrame);

    if (!embed) {
    // label overlay
    var label = document.createElement('div');
    label.id = 'label';
    var sw = cfg.accent
      ? '<span class="sw" style="background:' + cfg.accent + '"></span> ' + cfg.accent
      : 'none';
    var other = phone ? location.pathname : location.pathname + '?view=phone';
    label.innerHTML =
      '<div><button id="labelToggle" type="button" style="float:right;font:inherit;border:1px solid ' + gridColor + ';background:' + cfg.bg + ';color:' + cfg.fg + ';padding:0 6px;cursor:pointer">hide label</button>' +
      '<a href="' + other + '">' + (phone ? 'desktop view' : 'phone view') + '</a>' +
      ' · <a href="index.html">← all mockups</a></div>' +
      '<div id="labelBody">Mockup ' + cfg.id + ' — cream ' + cfg.bg + ' · grey ' + cfg.fg +
      ' · accent: ' + sw + ' · Lorenz: ' + cfg.lorenzDesc +
      ' · grapher: ' + cfg.grapherDesc + ' · density: ' + cfg.cols +
      ' cols · canvas font: ' + cfg.fontDesc + ' · UI font: Source Serif 4 · banner: figlet ' + cfg.banner + '</div>';
    document.body.appendChild(label);
    var toggle = label.querySelector('#labelToggle');
    var body = label.querySelector('#labelBody');
    toggle.addEventListener('click', function () {
      var hidden = body.style.display === 'none';
      body.style.display = hidden ? '' : 'none';
      toggle.textContent = hidden ? 'hide label' : 'show label';
    });
    function placeLabel() {
      // phone view + wide window -> dock right of the 390px frame instead of overlaying
      if (phone && window.innerWidth > 800) {
        var left = (window.innerWidth + 390) / 2 + 12;
        label.style.left = left + 'px';
        label.style.maxWidth = Math.max(240, window.innerWidth - left - 10) + 'px';
      } else {
        label.style.left = '';
        label.style.maxWidth = '60ch';
      }
    }
    placeLabel();
    window.addEventListener('resize', placeLabel);
    }

    function draw() {
      if (!phone && !embed) { cssW = window.innerWidth; cssH = window.innerHeight; }
      var dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      var ctx = canvas.getContext('2d');
      var cellW = cssW / cols;
      // pick font size so 'M' advance == cellW
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.font = '100px ' + cfg.fontFamily;
      var w = ctx.measureText('M').width;
      var fontSize = 100 * cellW / w;
      var cellH = Math.round(fontSize * 1.2);
      var rows = Math.max(1, Math.floor(cssH / cellH));
      ctx.font = fontSize + 'px ' + cfg.fontFamily;

      var g = makeGrid(rows, cols);
      var top = drawBanner(g, cols, cfg, phone);

      if (phone) {
        // grapher capped at ~16 rows; Lorenz gets the rest
        var gh = Math.min(16, Math.floor((rows - top) * 0.4));
        var lh = rows - top - gh;
        putText(g, cols, top, 0, 'lorenz  σ=10 ρ=28 β=8/3', 'grid');
        drawLorenz(g, cols, { r0: top + 1, c0: 0, h: lh - 1, w: cols }, cfg, cellW, cellH);
        var gtop = top + lh;
        putText(g, cols, gtop, 0, 'y = a·sin(b·x − t)   a=1 b=1 t=0', 'grid');
        drawGrapher(g, cols, { r0: gtop + 1, c0: 0, h: gh - 1, w: cols }, cfg, cellW, cellH);
      } else {
        var lw = Math.floor((cols - 2) * 0.55);
        var rc0 = lw + 2;
        var rw = cols - rc0;
        var h = rows - top;
        putText(g, cols, top, 0, 'lorenz  σ=10 ρ=28 β=8/3', 'grid');
        putText(g, cols, top, rc0, 'y = a·sin(b·x − t)   a=1 b=1 t=0', 'grid');
        drawLorenz(g, cols, { r0: top + 1, c0: 0, h: h - 1, w: lw }, cfg, cellW, cellH);
        drawGrapher(g, cols, { r0: top + 1, c0: rc0, h: h - 1, w: rw }, cfg, cellW, cellH);
      }
      paint(ctx, g, cols, rows, cellW, cellH, cfg, gridColor, dpr);
    }

    draw();
    window.addEventListener('resize', draw);
    // re-render once web fonts are ready (first paint may use a fallback font)
    var loads = ['"JetBrains Mono"', '"IBM Plex Mono"', '"Courier Prime"', '"Source Serif 4"']
      .map(function (f) { return document.fonts.load('16px ' + f); });
    Promise.all(loads).then(draw).catch(function () {});
  };
})();
