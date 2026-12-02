/* =====================================================================
   JakeRewards — Christmas theme layer (behaviour)
   Runs only when <html> has the "xmas" class (set by the small snippet in
   each page's <head>: 1 Dec – 6 Jan US Eastern, or ?xmas=1 to preview,
   ?xmas=0 to switch off for this tab).
===================================================================== */
(function(){
  var root = document.documentElement;
  if(!root.classList.contains('xmas')) return;
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FINE = window.matchMedia && matchMedia('(pointer: fine)').matches;
  var MOBILE = window.innerWidth < 700;
  var rnd = function(a, b){ return a + Math.random() * (b - a); };
  var LITE = false;
  /* light mode: if this device can't keep a smooth frame rate, drop the parallax and thin the snow */
  (function(){
    /* keeps watching (2.5 s windows while the page is visible); one slow window flips to lite for the rest of the visit */
    var ts = [];
    function goLite(){ LITE = true; root.classList.add('xm-lite'); BASE = Math.round(BASE * .55); if(typeof flakes !== 'undefined') flakes.length = Math.min(flakes.length, BASE); }
    function tick(t){
      if(LITE) return;
      if(document.hidden){ ts = []; return setTimeout(function(){ requestAnimationFrame(tick); }, 1000); }
      ts.push(t);
      if(t - ts[0] < 2500) return requestAnimationFrame(tick);
      var d = []; for(var i = 1; i < ts.length; i++) d.push(ts[i] - ts[i - 1]); d.sort(function(a, b){ return a - b; });
      ts = [];
      if(d.length > 3 && d[d.length >> 1] > 24) return goLite();
      setTimeout(function(){ requestAnimationFrame(tick); }, 4000);
    }
    setTimeout(function(){ requestAnimationFrame(tick); }, 1500);
  })();
  var store = { get: function(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } },
                set: function(k, v){ try{ localStorage.setItem(k, v); }catch(e){} } };

  /* =================== SNOW (3 depth layers, wind, puffs) =================== */
  var snowOn = !RM;
  var cv = document.createElement('canvas'); cv.className = 'xm-snow'; cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  var ctx = cv.getContext('2d');
  var W = 0, H = 0, DPR = 1;
  var flakes = [], puffs = [], wind = 0, windTarget = 0, mouseX = -1, storm = 0, running = false, last = 0;
  var BASE = 60;

  /* pre-drawn flake sprites: soft dot, bokeh, and two crystal shapes */
  function sprite(sz, draw){ var c = document.createElement('canvas'); c.width = c.height = sz; draw(c.getContext('2d'), sz); return c; }
  var SP_DOT = sprite(16, function(g, s){ var r = g.createRadialGradient(s/2, s/2, 0, s/2, s/2, s/2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.45, 'rgba(240,248,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
  var SP_BOKEH = sprite(64, function(g, s){ var r = g.createRadialGradient(s/2, s/2, 0, s/2, s/2, s/2); r.addColorStop(0, 'rgba(255,255,255,.75)'); r.addColorStop(.55, 'rgba(225,240,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
  function crystal(g, s, fancy){
    g.translate(s/2, s/2); g.strokeStyle = '#ffffff'; g.lineCap = 'round'; g.shadowColor = 'rgba(200,230,255,.9)'; g.shadowBlur = s * .08;
    for(var k = 0; k < 6; k++){
      g.save(); g.rotate(k * Math.PI / 3);
      g.lineWidth = s * .055; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -s * .42); g.stroke();
      g.lineWidth = s * .04;
      [[.2, .12], [.31, .09]].forEach(function(p, i){ if(!fancy && i) return; g.beginPath(); g.moveTo(0, -s * p[0]); g.lineTo(s * p[1], -s * (p[0] + p[1])); g.moveTo(0, -s * p[0]); g.lineTo(-s * p[1], -s * (p[0] + p[1])); g.stroke(); });
      g.restore();
    }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, s * .06, 0, 6.283); g.fill();
  }
  var SP_CRY = [sprite(48, function(g, s){ crystal(g, s, true); }), sprite(48, function(g, s){ crystal(g, s, false); })];

  function size(){
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W; cv.height = H;
    BASE = Math.round(Math.min(MOBILE ? 55 : 150, Math.max(40, W * H / 11000)));
  }
  function flake(top){
    var z = Math.random();                       // 0 = far, 1 = near
    var layer = z < .7 ? 0 : z < .93 ? 1 : z < .965 ? 2 : 3;   // 0 dots, 1 crystals, 2 big crystals, 3 bokeh
    return { x: rnd(0, W), y: top ? rnd(-H, 0) : rnd(0, H), layer: layer,
      r: layer === 0 ? rnd(1.6, 3.4) : layer === 1 ? rnd(7, 11) : layer === 2 ? rnd(13, 19) : rnd(22, 40),
      vy: layer === 0 ? rnd(.35, .7) : layer === 1 ? rnd(.6, 1.05) : layer === 2 ? rnd(1.05, 1.5) : rnd(1.5, 2.1),
      sway: rnd(0, Math.PI * 2), swaySp: rnd(.004, .012), swayAmp: rnd(.2, .8),
      rot: rnd(0, 6.28), vr: rnd(-.012, .012), sp: Math.random() < .5 ? 0 : 1,
      a: layer === 0 ? rnd(.45, .85) : layer === 1 ? rnd(.55, .85) : layer === 2 ? rnd(.45, .7) : rnd(.15, .28) };
  }
  function target(){ return Math.round(BASE * ((snowOn ? 1 : 0) + storm * 3)); }
  function fill(){ var n = target(); while(flakes.length < n) flakes.push(flake(true)); }
  function draw(t){
    if(!running) return;
    var dt = Math.min(48, t - (last || t)) / 16.67; last = t;
    if(storm > 0){ storm = Math.max(0, storm - .0035 * dt); fill(); }
    if(mouseX >= 0) windTarget = (mouseX / W - .5) * 1.6;
    wind += (windTarget + storm * 4 - wind) * .02 * dt;
    ctx.clearRect(0, 0, W, H);
    var keep = target();
    for(var i = flakes.length - 1; i >= 0; i--){
      var f = flakes[i];
      f.sway += f.swaySp * dt; f.rot += f.vr * dt;
      f.y += f.vy * dt * (1 + storm * 1.5);
      f.x += (Math.sin(f.sway) * f.swayAmp + wind * (Math.min(f.layer, 2) + 1) * .55) * dt;
      if(f.y > H + 40 || f.x < -50 || f.x > W + 50){
        if(flakes.length > keep){ flakes.splice(i, 1); continue; }
        var nf = flake(false); nf.y = -30; nf.x = wind > .3 ? rnd(-W * .3, W) : wind < -.3 ? rnd(0, W * 1.3) : rnd(0, W); flakes[i] = nf; continue;
      }
      ctx.globalAlpha = f.a;
      var d = f.r * 2;
      if(f.layer === 0) ctx.drawImage(SP_DOT, f.x - f.r, f.y - f.r, d, d);
      else if(f.layer === 3) ctx.drawImage(SP_BOKEH, f.x - f.r, f.y - f.r, d, d);
      else { ctx.setTransform(1, 0, 0, 1, f.x, f.y); ctx.rotate(f.rot); ctx.drawImage(SP_CRY[f.sp], -f.r, -f.r, d, d); ctx.setTransform(1, 0, 0, 1, 0, 0); }
    }
    for(var k = puffs.length - 1; k >= 0; k--){
      var p = puffs[k];
      p.vy += .12 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= .018 * dt;
      if(p.life <= 0){ puffs.splice(k, 1); continue; }
      ctx.globalAlpha = Math.max(0, p.life);
      if(p.c){ ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); }
      else ctx.drawImage(SP_DOT, p.x - p.r * 1.6, p.y - p.r * 1.6, p.r * 3.2, p.r * 3.2);
    }
    ctx.globalAlpha = 1;
    if(!snowOn && storm <= 0 && !puffs.length && !flakes.length){ running = false; return; }
    requestAnimationFrame(draw);
  }
  function start(){ if(running) return; running = true; last = 0; requestAnimationFrame(draw); }
  function stop(){ running = false; ctx.clearRect(0, 0, W, H); }
  /* little burst of snow at a point (viewport coords) */
  window.xmPuff = function(x, y, w, n, color){
    if(RM) return;
    n = n || 14; w = w || 30;
    for(var i = 0; i < n; i++) puffs.push({ x: x + rnd(-w / 2, w / 2), y: y + rnd(-4, 4), vx: rnd(-1.6, 1.6), vy: rnd(-3.2, -.8),
      r: rnd(1.2, 3), life: rnd(.7, 1.1), c: color || null });
    if(!running) start();
  };
  size(); window.addEventListener('resize', size);
  if(snowOn){ for(var i = 0; i < BASE; i++) flakes.push(flake(false)); start(); }
  document.addEventListener('visibilitychange', function(){ if(document.hidden) running = false; else if(snowOn || puffs.length) start(); });
  if(FINE) window.addEventListener('mousemove', function(e){ mouseX = e.clientX; }, { passive: true });

  /* "hohoho" typed anywhere = 5-second snowstorm */
  var typed = '';
  document.addEventListener('keydown', function(e){
    if(e.target && /input|textarea/i.test(e.target.tagName)) return;
    typed = (typed + (e.key || '')).slice(-6).toLowerCase();
    if(typed === 'hohoho'){ typed = ''; storm = 1; if(!snowOn){ flakes = []; } start(); document.dispatchEvent(new CustomEvent('xm:hohoho')); }
  });

  /* =================== C9 LIGHTS ALONG THE NAV =================== */
  var COLORS = ['#ff3b4e', '#ffc85a', '#2fd17a', '#3aa0ff', '#ff8a2a'];
  var nav = document.querySelector('.nav');
  function buildLights(){
    if(!nav) return;
    var old = nav.querySelector('.xm-lights'); if(old) old.remove();
    var box = document.createElement('div'); box.className = 'xm-lights p-twinkle'; box.setAttribute('aria-hidden', 'true');
    var w = nav.clientWidth, span = MOBILE ? 90 : 130, n = Math.max(2, Math.round(w / span)), seg = w / n, sag = 9;
    var d = 'M0 2', bulbs = [], k = 0;
    for(var s = 0; s < n; s++){
      var x0 = s * seg, x1 = x0 + seg;
      d += ' Q' + (x0 + seg / 2) + ' ' + (2 + sag * 2) + ' ' + x1 + ' 2';
      var per = MOBILE ? 3 : 4;
      for(var b = 1; b <= per; b++){
        var t = b / (per + 1), x = x0 + seg * t;
        var y = 2 + (1 - Math.pow(2 * t - 1, 2)) * sag;            // point on the sagging wire
        var slope = (1 - 2 * t) * 2 * sag / seg * 2;                // tilt the bulb with the wire
        bulbs.push({ x: x, y: y, r: -Math.atan(slope) * 57, c: COLORS[k++ % COLORS.length] });
      }
    }
    box.innerHTML = '<svg viewBox="0 0 ' + w + ' 24" preserveAspectRatio="none"><path d="' + d + '" fill="none" stroke="#1d2a1f" stroke-width="1.6"/></svg>' +
      bulbs.map(function(b, i){
        return '<span class="xm-bulb" style="left:' + b.x.toFixed(1) + 'px;top:' + (b.y - 1).toFixed(1) + 'px;--r:' + b.r.toFixed(1) + 'deg;--c:' + b.c +
          ';--d:' + rnd(1.6, 3.2).toFixed(2) + 's;--dl:-' + rnd(0, 3).toFixed(2) + 's;--n:' + i + '"><i></i></span>';
      }).join('');
    nav.appendChild(box);
    box.querySelectorAll('.xm-bulb').forEach(function(el){
      el.addEventListener('click', function(e){
        e.stopPropagation(); if(el.classList.contains('pop')) return;
        var r = el.getBoundingClientRect(); window.xmPuff(r.left + 5, r.top + 10, 6, 10, getComputedStyle(el).getPropertyValue('--c'));
        el.classList.add('pop'); setTimeout(function(){ el.classList.remove('pop'); }, 2600);
      });
    });
    lightsBox = box;
  }
  var lightsBox = null, patterns = ['p-twinkle', 'p-chase', 'p-wave'], pi = 0;
  buildLights();
  var rt; window.addEventListener('resize', function(){ clearTimeout(rt); rt = setTimeout(buildLights, 200); });
  if(!RM) setInterval(function(){
    if(!lightsBox || document.hidden) return;
    lightsBox.classList.remove(patterns[pi]); pi = (pi + 1) % patterns.length; lightsBox.classList.add(patterns[pi]);
  }, 9000);

  /* =================== SNOW THAT SETTLES ON CARDS =================== */
  var CAP_SVG = '<svg viewBox="0 0 200 14" preserveAspectRatio="none">' +
    '<path d="M0 14 C2 9 6 6 12 6 C18 2 26 4 32 5 C40 1 52 3 58 5 C66 2 76 1 84 4 C92 1 104 2 110 5 C118 2 130 1 138 4 C146 2 158 3 164 5 C172 2 184 3 190 6 C196 6 199 10 200 14 Z" fill="#cfe2fb"/>' +
    '<path d="M2 12 C5 8 9 6 14 6.5 C20 3 27 4.5 32 5.5 C40 2 52 3.5 58 5.5 C66 3 76 2 84 4.5 C92 2 104 3 110 5.5 C118 3 130 2 138 4.5 C146 3 158 3.5 164 5.5 C172 3 184 3.5 190 6.5 C195 7 198 9.5 198 12 Z" fill="#f7fbff"/></svg>';
  var CAP_TARGETS = '.reward-card,.how-step,.tier-card,.lb-pool-card,.bonus-card,.hero-code-card,.countdown-bar,.stream-card,.rg-card,.refer-hero-card,.lb-pay-card,.social-card,.hcard,.podium-card,.vip-rules-card';
  function grow(cap, delay){
    cap.style.transition = 'transform ' + rnd(6, 10).toFixed(1) + 's ease-out';
    setTimeout(function(){ cap.style.setProperty('--g', rnd(.75, 1).toFixed(2)); }, delay || 0);
  }
  function addCap(el){
    if(el.querySelector(':scope > .xm-cap')) return;
    if(getComputedStyle(el).position === 'static') el.style.position = 'relative';
    var cap = document.createElement('span'); cap.className = 'xm-cap'; cap.setAttribute('aria-hidden', 'true'); cap.innerHTML = CAP_SVG;
    el.appendChild(cap);
    if(RM){ cap.style.setProperty('--g', '1'); return; }
    grow(cap, rnd(600, 2500));
    el.addEventListener('mouseenter', function(){
      var g = parseFloat(cap.style.getPropertyValue('--g')) || 0;
      var shown = cap.getBoundingClientRect().height;
      if(shown > 3){ var r = el.getBoundingClientRect(); window.xmPuff(r.left + r.width / 2, r.top, r.width * .8, Math.round(10 + r.width / 18)); }
      cap.style.transition = 'transform .25s ease-in'; cap.style.setProperty('--g', '0');
    });
    el.addEventListener('mouseleave', function(){ grow(cap, 1200); });
  }
  function scanCaps(){ document.querySelectorAll(CAP_TARGETS).forEach(addCap); }
  scanCaps();
  /* cards that are drawn later (leaderboard podium, tiers loaded from the sheet) */
  var mo = new MutationObserver(function(){ clearTimeout(mo.t); mo.t = setTimeout(function(){ scanCaps(); wrapGifts(); }, 250); });
  mo.observe(document.body, { childList: true, subtree: true });

  /* =================== REWARD CARDS WRAPPED AS PRESENTS =================== */
  var bowN = 0;
  var BOW = '<svg viewBox="0 0 40 40"><defs><linearGradient id="xmbow" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7a90"/><stop offset=".5" stop-color="#e6294b"/><stop offset="1" stop-color="#9e0e29"/></linearGradient></defs>' +
    '<path d="M20 20 C10 6 1 9 3 17 C5 24 14 23 20 20 Z" fill="url(#xmbow)"/><path d="M20 20 C30 6 39 9 37 17 C35 24 26 23 20 20 Z" fill="url(#xmbow)"/>' +
    '<path d="M20 20 L13 34 L17 33 L19 37 Z" fill="#b3122f"/><path d="M20 20 L27 34 L23 33 L21 37 Z" fill="#b3122f"/><circle cx="20" cy="20" r="4.2" fill="#ff5c76" stroke="#9e0e29" stroke-width="1"/></svg>';
  function wrapGifts(){
    document.querySelectorAll('.reward-card').forEach(function(c){
      if(c.querySelector(':scope > .xm-gift')) return;
      if(getComputedStyle(c).position === 'static') c.style.position = 'relative';
      var g = document.createElement('span'); g.className = 'xm-gift'; g.setAttribute('aria-hidden', 'true');
      var b = document.createElement('span'); b.className = 'xm-bow'; b.setAttribute('aria-hidden', 'true'); bowN++; b.innerHTML = BOW.replace(/xmbow/g, 'xmbow' + bowN);
      c.appendChild(g); c.appendChild(b);
    });
  }
  wrapGifts();

  /* =================== FOOTER SNOWDRIFT =================== */
  var ft = document.querySelector('.footer');
  if(ft && !ft.querySelector('.xm-drift')){
    var dr = document.createElement('div'); dr.className = 'xm-drift'; dr.setAttribute('aria-hidden', 'true');
    dr.innerHTML = '<svg viewBox="0 0 1440 36" preserveAspectRatio="none"><path d="M0 36 L0 22 C80 10 160 14 240 20 C330 8 420 6 520 18 C610 10 700 4 800 16 C900 8 1000 10 1090 20 C1180 8 1280 6 1360 16 C1400 14 1425 16 1440 18 L1440 36 Z" fill="#eef5ff"/><path d="M0 36 L0 28 C120 20 240 24 360 28 C480 20 600 22 720 27 C840 20 960 22 1080 28 C1200 22 1320 22 1440 26 L1440 36 Z" fill="#cfe0f7"/></svg>';
    ft.appendChild(dr);
  }

  /* =================== FOOTER RAILWAY + CHRISTMAS TRAIN =================== */
  if(ft && !ft.querySelector('.xm-rail')){
    var rail = document.createElement('div'); rail.className = 'xm-rail'; rail.setAttribute('aria-hidden', 'true');
    rail.innerHTML = '<div class="xm-track"></div><div class="xm-train" title="Toot toot!"><img src="xmas/train.webp?v=4" alt="" loading="lazy"></div>';
    ft.insertBefore(rail, ft.firstChild);
    var tr = rail.querySelector('.xm-train'), tx = -400, speed = 1, footVis = false, lastT = 0, lastPuff = 0, waitUntil = 0;
    if('IntersectionObserver' in window) new IntersectionObserver(function(es){ footVis = es[0].isIntersecting; }, { rootMargin: '120px' }).observe(rail);
    else footVis = true;
    tr.addEventListener('click', function(){
      speed = 3.2; tr.classList.remove('toot'); void tr.offsetWidth; tr.classList.add('toot');
      var r = tr.getBoundingClientRect(); window.xmPuff(r.left + r.width * .8, r.top + r.height * .12, 22, 18, '#ffffff');
    });
    (function run(t){
      requestAnimationFrame(run);
      var dt = Math.min(50, t - (lastT || t)); lastT = t;
      if(!footVis || document.hidden || RM) return;
      if(t < waitUntil) return;
      var W = rail.clientWidth, w = tr.offsetWidth;
      speed += (1 - speed) * .01;
      tx += dt * .085 * speed * (MOBILE ? .7 : 1);
      if(tx > W + 40){ tx = -w - 40; waitUntil = t + 6000; }
      tr.style.transform = 'translate3d(' + tx.toFixed(1) + 'px,0,0)';
      if(!LITE && t - lastPuff > 260 / speed && tx > -w && tx < W){
        lastPuff = t; var r = tr.getBoundingClientRect();
        window.xmPuff(r.left + r.width * .83, r.top + r.height * .2, 3, 4, Math.random() < .5 ? '#ffffff' : '#dfe9ff');
      }
    })(0);
  }

  /* =================== CLICK PUFFS + CURSOR SPARKLE =================== */
  document.addEventListener('click', function(e){
    var b = e.target.closest && e.target.closest('.btn-primary,.nav-cta,.code-copy-btn,.reward-link,a.btn,button');
    if(!b || b.classList.contains('xm-toggle')) return;
    window.xmPuff(e.clientX, e.clientY, 12, 12);
  });
  if(FINE && !RM){
    var lastT = 0;
    window.addEventListener('mousemove', function(e){
      var t = performance.now(); if(LITE || t - lastT < 70) return; lastT = t;
      puffs.push({ x: e.clientX + rnd(-3, 3), y: e.clientY + rnd(-3, 3), vx: rnd(-.3, .3), vy: rnd(.2, .8), r: rnd(.8, 1.6), life: .55, c: null });
      if(!running) start();
    }, { passive: true });
  }

  /* =================== ART LAYER (images in /xmas) =================== */
  var ART = 'xmas/', AV = '?v=6';
  /* a layer that repeats sideways forever, so ultra-wide or zoomed-out screens never see an edge */
  function strip(cls, file, d){ return '<div class="xm-l ' + cls + '"' + (d ? ' data-d="' + d + '"' : '') + ' style="background-image:url(' + ART + file + '.webp' + AV + ')"></div>'; }
  /* decode every image first, then fade the whole scene in at once (no top-to-bottom loading) */
  function reveal(sc){
    var urls = [].slice.call(sc.querySelectorAll('[style*="url("]')).map(function(el){ return (el.style.backgroundImage.match(/url\(["']?([^"')]+)/) || [])[1]; })
      .concat([].slice.call(sc.querySelectorAll('img')).map(function(i){ return i.getAttribute('src'); })).filter(Boolean);
    var done = false, show = function(){ if(!done){ done = true; requestAnimationFrame(function(){ sc.classList.add('xm-in'); }); } };
    Promise.all(urls.map(function(u){ var i = new Image(); i.src = u; return (i.decode ? i.decode() : new Promise(function(r){ i.onload = i.onerror = r; })).catch(function(){}); })).then(show);
    setTimeout(show, 5000);
  }

  /* ---------- Santa hat on Jake's logo ---------- */
  document.querySelectorAll('.nav .logo-img, .footer .logo-img').forEach(function(img){
    if(img.parentElement.classList.contains('xm-logo')) return;
    var w = document.createElement('span'); w.className = 'xm-logo';
    img.parentNode.insertBefore(w, img); w.appendChild(img);
    var h = new Image(); h.src = ART + 'hat.webp' + AV; h.alt = ''; h.className = 'xm-hat'; h.setAttribute('aria-hidden', 'true');
    w.appendChild(h);
  });

  /* ---------- home hero: night sky, mountains, village, flying sleigh ---------- */
  var hero = document.querySelector('.hero');
  var heroBg = hero && hero.querySelector('.hero-bg');
  if(heroBg){
    hero.classList.add('xm-hero');
    var sc = document.createElement('div'); sc.className = 'xm-scene'; sc.setAttribute('aria-hidden', 'true');
    /* night sky with aurora + moon, two mountain ranges (parallax), no village */
    sc.innerHTML =
      '<div class="xm-l xm-sky"><img src="' + ART + 'sky.webp' + AV + '" alt=""></div>' +
      '<div class="xm-moonx" style="background-image:url(' + ART + 'moon-s.webp' + AV + ')"></div>' +
      '<div class="xm-aurora"></div>' +
      '<div class="xm-stars">' + Array.apply(null, Array(MOBILE ? 12 : 24)).map(function(){
        return '<i style="left:' + rnd(2, 98).toFixed(1) + '%;top:' + rnd(2, 38).toFixed(1) + '%;--d:' + rnd(2, 5).toFixed(1) + 's;--dl:-' + rnd(0, 5).toFixed(1) + 's;--s:' + rnd(1, 2.4).toFixed(1) + 'px"></i>'; }).join('') + '</div>' +
      '<i class="xm-shoot"></i><i class="xm-shoot b"></i>' +
      strip('xm-far', 'far-t', 8) +
      '<div class="xm-sleigh-lane"><div class="xm-sleigh"><img src="' + ART + 'sleigh.webp' + AV + '" alt=""><i class="xm-nose"></i></div></div>' +
      strip('xm-near', 'near-t', 20) +
      '<div class="xm-veil"></div>';
    heroBg.insertBefore(sc, heroBg.firstChild);
    reveal(sc);

    /* parallax: mouse / tilt + scroll, eased */
    var layers = [].slice.call(sc.querySelectorAll('[data-d]')).map(function(el){ return { el: el, d: +el.dataset.d }; });
    var mx = 0, my = 0, cx = 0, cy = 0, sy = 0, heroVisible = true;
    if(FINE) window.addEventListener('mousemove', function(e){ mx = e.clientX / window.innerWidth - .5; my = e.clientY / window.innerHeight - .5; }, { passive: true });
    window.addEventListener('deviceorientation', function(e){ if(e.gamma == null) return; mx = Math.max(-.5, Math.min(.5, e.gamma / 60)); my = Math.max(-.5, Math.min(.5, (e.beta - 40) / 80)); }, { passive: true });
    if('IntersectionObserver' in window) new IntersectionObserver(function(es){ heroVisible = es[0].isIntersecting; }).observe(hero);
    var lx = 9, ly = 9, ls = -1;
    (function loop(){
      requestAnimationFrame(loop);
      if(!heroVisible || document.hidden || RM || LITE) return;
      cx += (mx - cx) * .06; cy += (my - cy) * .06; sy = window.scrollY;
      if(Math.abs(cx - lx) < .0005 && Math.abs(cy - ly) < .0005 && sy === ls) return;   /* nothing moved: skip the work */
      lx = cx; ly = cy; ls = sy;
      for(var i = 0; i < layers.length; i++){
        var L = layers[i];
        L.el.style.transform = 'translate3d(' + (-cx * L.d).toFixed(2) + 'px,' + (-cy * L.d * .5 + sy * (0.5 - L.d / 80)).toFixed(2) + 'px,0)';
      }
    })();

    /* Santa's sleigh: flies across every ~30 s, dips behind the near mountains, leaves a gold trail */
    var lane = sc.querySelector('.xm-sleigh-lane'), sl = sc.querySelector('.xm-sleigh'), flying = false, looping = 0;
    function fly(){
      if(flying || RM || document.hidden || !heroVisible) return;
      flying = true;
      var dir = Math.random() < .7 ? 1 : -1, t0 = performance.now(), dur = MOBILE ? 9000 : 13000;
      var y0 = rnd(.04, .12), arc = rnd(.03, .07), lastTrail = 0;
      sl.style.setProperty('--flip', dir < 0 ? -1 : 1);
      (function step(t){
        var p = (t - t0) / dur; if(p >= 1){ flying = false; sl.style.opacity = 0; return; }
        var Wl = lane.clientWidth, Hl = lane.clientHeight, sw = sl.offsetWidth;
        var x = dir > 0 ? -sw + (Wl + sw * 2) * p : Wl + sw - (Wl + sw * 2) * p;
        var y = Hl * (y0 + arc * Math.sin(p * Math.PI) * -1 + .02 * Math.sin(p * 18));
        var lp = looping ? Math.min(1, (t - looping) / 1100) : 0;
        if(looping && lp >= 1) looping = 0;
        var rot = (dir > 0 ? -1 : 1) * 6 * Math.cos(p * Math.PI) + (lp ? -360 * lp * dir : 0);
        if(lp){ x += dir * Math.sin(lp * Math.PI * 2) * 60; y -= Math.sin(lp * Math.PI) * 70; }
        sl.style.opacity = 1;
        sl.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + rot.toFixed(1) + 'deg) scaleX(var(--flip))';
        if(t - lastTrail > 70){ lastTrail = t;
          var r = sl.getBoundingClientRect();
          if(r.right > 0 && r.left < window.innerWidth) window.xmPuff(dir > 0 ? r.left + r.width * .08 : r.right - r.width * .08, r.top + r.height * .78, 10, 3, Math.random() < .5 ? '#ffd76a' : '#fff3c4');
        }
        requestAnimationFrame(step);
      })(t0);
    }
    sl.addEventListener('click', function(){ if(flying && !looping) looping = performance.now(); });
    setTimeout(fly, 2500);
    setInterval(fly, 30000);
    document.addEventListener('xm:hohoho', function(){ fly(); });
  }

  /* ---------- Christmas-tree podiums (home preview + leaderboard) ---------- */
  var TREE = {"tree-silver": [[81.2, 61.1], [45.2, 56.4], [18.1, 66.9], [52.0, 50.9], [80.6, 74.9], [71.8, 70.9], [22.9, 76.3], [42.8, 43.3], [39.5, 83.6], [72.3, 47.2], [73.4, 53.1], [60.9, 24.2], [49.6, 84.1], [53.7, 28.0], [64.4, 71.5], [81.2, 66.0], [57.6, 83.6], [41.0, 27.1], [11.4, 78.4], [55.9, 72.7], [55.0, 40.9], [32.8, 72.9], [45.0, 48.7], [59.6, 58.5], [37.3, 34.9], [56.8, 77.7]], "tree-silver-star": [53, 7], "tree-gold": [[91.9, 85.1], [50.6, 82.9], [73.5, 38.8], [88.5, 72.1], [54.8, 67.4], [78.8, 53.2], [65.0, 69.4], [59.0, 49.1], [41.3, 83.0], [65.8, 76.4], [81.7, 83.7], [57.9, 25.1], [37.3, 47.4], [50.0, 23.9], [56.9, 76.3], [68.3, 43.1], [57.5, 58.6], [81.9, 66.1], [81.9, 73.9], [47.1, 39.1], [31.9, 81.1], [43.1, 66.3], [41.2, 76.9], [22.9, 85.3], [76.9, 69.4], [55.4, 34.3]], "tree-gold-star": [50.0, 7.7], "tree-bronze": [[51.1, 38.7], [52.7, 22.7], [72.4, 78.6], [54.0, 76.8], [56.5, 61.3], [72.9, 61.0], [15.9, 63.3], [24.0, 76.8], [46.2, 46.0], [42.6, 80.0], [60.3, 53.3], [77.6, 74.7], [50.0, 84.7], [61.0, 69.8], [42.6, 60.1], [68.4, 83.1], [88.1, 80.5], [49.8, 30.4], [51.8, 18.4], [70.2, 67.3], [59.9, 79.8], [64.6, 43.4], [28.5, 69.1], [49.6, 55.5], [87.0, 61.6], [84.3, 71.1]], "tree-bronze-star": [46.0, 8.6]};
  var TREES = { gold: 'tree-gold', silver: 'tree-silver', bronze: 'tree-bronze' };
  function placeTrees(){
    document.querySelectorAll('.podium').forEach(function(pod){
      var cards = pod.querySelectorAll(':scope > .podium-card');
      if(cards.length < 3) return;
      pod.classList.add('xm-pod');
      cards.forEach(function(card){
        var kind = card.classList.contains('gold') ? 'gold' : card.classList.contains('silver') ? 'silver' : card.classList.contains('bronze') ? 'bronze' : null;
        if(!kind) return;
        var tr = card.xmTree;
        if(!tr || !tr.isConnected){
          var key = TREES[kind];
          tr = document.createElement('div'); tr.className = 'xm-tree xm-tree-' + kind; tr.setAttribute('aria-hidden', 'true');
          tr.innerHTML = (kind === 'gold' ? '<i class="xm-rays"></i>' : '') +
            '<img src="' + ART + key + '.webp' + AV + '" alt="">' +
            '<i class="xm-starglow" style="left:' + TREE[key + '-star'][0] + '%;top:' + TREE[key + '-star'][1] + '%"></i>' +
            TREE[key].map(function(p, i){ return '<b class="xm-tl" style="left:' + p[0] + '%;top:' + p[1] + '%;--c:' + COLORS[(i + (kind === 'gold' ? 1 : 0)) % COLORS.length] + ';--d:' + rnd(1.4, 3).toFixed(2) + 's;--dl:-' + rnd(0, 3).toFixed(2) + 's"></b>'; }).join('');
          if(kind === 'gold') tr.querySelector('.xm-rays').style.cssText = 'left:' + TREE[key + '-star'][0] + '%;top:' + TREE[key + '-star'][1] + '%';
          pod.appendChild(tr); card.xmTree = tr;
          card.addEventListener('mouseenter', function(){ tr.classList.remove('shake'); void tr.offsetWidth; tr.classList.add('shake'); });
        }
        tr.style.zIndex = '';
      });
      var narrow = window.innerWidth < 700;
      var RATIO = { gold: 912 / 520, silver: 776 / 458, bronze: 724 / 446 };
      function kindOf(c){ return c.classList.contains('gold') ? 'gold' : c.classList.contains('silver') ? 'silver' : 'bronze'; }
      /* always start from the site's own spacing */
      cards.forEach(function(c){ if(c.xmPushed){ c.style.marginTop = ''; c.xmPushed = false; } });
      if(!narrow){
        cards.forEach(function(card){
          var kind = kindOf(card), tr = card.xmTree; if(!tr) return;
          var w = card.offsetWidth * (kind === 'gold' ? .9 : .78), h = w * RATIO[kind];
          tr.style.width = w + 'px';
          tr.style.left = (card.offsetLeft + card.offsetWidth / 2 - w / 2) + 'px';
          tr.style.top = (card.offsetTop - h + h * (kind === 'gold' ? .025 : .05)) + 'px';
        });
      } else {
        /* phones: fixed, matched sizes (#1 a bit taller), each tree standing on top of its own card,
           with exactly enough room made above every row, whatever order the cards stack in */
        var vw = window.innerWidth, H = { gold: Math.min(150, vw * .36), silver: Math.min(118, vw * .29), bronze: Math.min(118, vw * .29) };
        var rows = [];
        cards.forEach(function(c){ var t = c.offsetTop, b = t + c.offsetHeight; var r = rows.filter(function(x){ return t < x.bottom - 4 && b > x.top + 4; })[0]; if(!r){ r = { top: t, bottom: b, cards: [] }; rows.push(r); } else { r.top = Math.min(r.top, t); r.bottom = Math.max(r.bottom, b); } r.cards.push(c); });
        rows.sort(function(x, y){ return x.top - y.top; });
        rows.forEach(function(r, i){
          if(i === 0) return;
          var need = Math.max.apply(null, r.cards.map(function(c){ return H[kindOf(c)]; })) * .96 + 8;
          var prev = rows[i - 1], prevBottom = Math.max.apply(null, prev.cards.map(function(c){ return c.offsetTop + c.offsetHeight; }));
          var gap = Math.min.apply(null, r.cards.map(function(c){ return c.offsetTop; })) - prevBottom;
          if(need > gap){ r.cards.forEach(function(c){ c.style.marginTop = (parseFloat(getComputedStyle(c).marginTop) + need - gap) + 'px'; c.xmPushed = true; }); }
        });
        cards.forEach(function(card){
          var kind = kindOf(card), tr = card.xmTree; if(!tr) return;
          var h = H[kind], w = h / RATIO[kind];
          tr.style.width = w + 'px';
          tr.style.left = (card.offsetLeft + card.offsetWidth / 2 - w / 2) + 'px';
          tr.style.top = (card.offsetTop - h * .96) + 'px';
          tr.style.zIndex = 3;
        });
      }
      var minTop = Infinity; pod.querySelectorAll('.xm-tree').forEach(function(t){ minTop = Math.min(minTop, parseFloat(t.style.top)); });
      pod.style.marginTop = minTop < 0 ? (-minTop + 10) + 'px' : '';
    });
  }
  var pt; function queueTrees(){ clearTimeout(pt); pt = setTimeout(placeTrees, 120); }
  window.addEventListener('resize', queueTrees);
  new MutationObserver(queueTrees).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('load', queueTrees);
  queueTrees();

  /* ---------- every other page's header: the same moonlit mountains ---------- */
  document.querySelectorAll('.page-hero').forEach(function(ph){
    if(ph.querySelector('.xm-scene')) return;
    var sc2 = document.createElement('div'); sc2.className = 'xm-scene xm-mini'; sc2.setAttribute('aria-hidden', 'true');
    sc2.innerHTML = '<div class="xm-l xm-sky"><img src="' + ART + 'sky.webp' + AV + '" alt=""></div><div class="xm-moonx" style="background-image:url(' + ART + 'moon-s.webp' + AV + ')"></div><div class="xm-aurora"></div>' +
      '<div class="xm-stars">' + Array.apply(null, Array(MOBILE ? 10 : 20)).map(function(){
        return '<i style="left:' + rnd(2, 98).toFixed(1) + '%;top:' + rnd(4, 50).toFixed(1) + '%;--d:' + rnd(2, 5).toFixed(1) + 's;--dl:-' + rnd(0, 5).toFixed(1) + 's;--s:' + rnd(1, 2.4).toFixed(1) + 'px"></i>'; }).join('') + '</div>' +
      '<i class="xm-shoot"></i>' + strip('xm-far', 'far-t') + strip('xm-near', 'near-t') + '<div class="xm-veil"></div>';
    ph.insertBefore(sc2, ph.firstChild);
    reveal(sc2);
  });

  /* ---------- pine garland along the bottom of every header, with twinkling fairy lights ---------- */
  var GL = [[8.8,40.5],[19,34.4],[20,70.7],[29,35.2],[33.4,53.6],[38.6,38.7],[41.4,53.2],[42,22.7],[48.6,41.5],[54.6,44.5],
            [57.7,61.7],[61.9,65.6],[70.3,24.3],[73.4,39],[77,59],[80.3,30.7],[92.8,52.2],[96.2,36.1]];
  function garlandAfter(host){
    if(!host || (host.nextElementSibling && host.nextElementSibling.classList.contains('xm-garland'))) return;
    var g = document.createElement('div'); g.className = 'xm-garland'; g.setAttribute('aria-hidden', 'true');
    var row = document.createElement('div'); row.className = 'xm-gl-row'; g.appendChild(row);
    host.parentNode.insertBefore(g, host.nextSibling);
    function build(){
      var tw = row.clientHeight * 745 / 120 || 300, n = Math.ceil(window.innerWidth / tw) + 1;
      if(row.children.length === n) return;
      var html = '';
      for(var i = 0; i < n; i++){
        html += '<div class="xm-gl-tile"><img src="' + ART + 'garland.webp' + AV + '" alt="">' +
          GL.map(function(l, k){ return '<b style="left:' + l[0] + '%;top:' + l[1] + '%;--d:' + rnd(1.2, 2.8).toFixed(2) + 's;--dl:-' + rnd(0, 3).toFixed(2) + 's"></b>'; }).join('') + '</div>';
      }
      row.innerHTML = html;
    }
    build(); window.addEventListener('resize', build);
  }

  /* ---------- snowy fir branches hanging into the top corners of every header ---------- */
  var BL = [[5.2,11.2],[35.9,28.3],[51.4,47.8],[75.8,57.3]];
  function branches(host){
    if(!host || host.querySelector(':scope > .xm-branch')) return;
    ['l', 'r'].forEach(function(side){
      var b = document.createElement('div'); b.className = 'xm-branch xm-branch-' + side; b.setAttribute('aria-hidden', 'true');
      b.innerHTML = '<div class="xm-br-in"><img src="' + ART + 'branch.webp' + AV + '" alt="">' +
        BL.map(function(l){ return '<b style="left:' + l[0] + '%;top:' + l[1] + '%;--dl:-' + rnd(0, 3).toFixed(2) + 's"></b>'; }).join('') + '</div>';
      host.appendChild(b);
    });
  }

  /* ---------- bonuses page: a pile of presents on the snow (click to shake loose some sparkle) ---------- */
  function gifts(host){
    if(!host || host.querySelector('.xm-gifts')) return;
    var g = document.createElement('button'); g.type = 'button'; g.className = 'xm-gifts'; g.setAttribute('aria-label', 'Presents');
    g.innerHTML = '<img src="' + ART + 'gifts.webp' + AV + '" alt="">';
    g.addEventListener('click', function(){
      g.classList.remove('hop'); void g.offsetWidth; g.classList.add('hop');
      var r = g.getBoundingClientRect();
      for(var i = 0; i < 3; i++) window.xmPuff(r.left + r.width * (.25 + i * .25), r.top + r.height * .15, 10, 16, i % 2 ? '#ffd76a' : '#ffffff');
    });
    host.appendChild(g);
  }

  var navEl = document.querySelector('.nav');
  function navH(){ if(navEl) document.documentElement.style.setProperty('--xm-navh', navEl.offsetHeight + 'px'); }
  navH(); window.addEventListener('resize', navH);
  var heroHost = document.querySelector('.hero.xm-hero');
  if(/bonuses/.test(location.pathname)) gifts(document.querySelector('.page-hero'));

  /* ---------- rank tiers: a hanging Christmas ornament in each tier's colour ---------- */
  var ORN = { bronze: ['#ffcf9e', '#c46a2c', '#6e3210'], silver: ['#ffffff', '#b9c3d3', '#5d6a80'], gold: ['#fff1b0', '#f3b61f', '#8a5a00'],
              plat: ['#e9fffb', '#5fd6c9', '#1c6c74'], diamond: ['#ffffff', '#8fd3ff', '#2a5fa8'], obsidian: ['#d9c6ff', '#5b3aa6', '#1a0f33'] };
  var on = 0;
  document.querySelectorAll('.tier-card').forEach(function(tc){
    if(tc.querySelector(':scope > .xm-orn')) return;
    var k = Object.keys(ORN).filter(function(n){ return tc.classList.contains(n) || tc.classList.contains('t-' + n); })[0]; if(!k) return;
    var c = ORN[k], id = 'xo' + (on++);
    var o = document.createElement('span'); o.className = 'xm-orn'; o.setAttribute('aria-hidden', 'true');
    o.style.setProperty('--sw', rnd(3.5, 5.5).toFixed(2) + 's'); o.style.setProperty('--sd', '-' + rnd(0, 4).toFixed(2) + 's');
    o.innerHTML = '<svg viewBox="0 0 40 70"><defs><radialGradient id="' + id + '" cx="35%" cy="58%" r="70%"><stop offset="0" stop-color="' + c[0] + '"/><stop offset=".45" stop-color="' + c[1] + '"/><stop offset="1" stop-color="' + c[2] + '"/></radialGradient></defs>' +
      '<line x1="20" y1="0" x2="20" y2="24" stroke="rgba(255,225,150,.7)" stroke-width="1"/>' +
      '<rect x="15.5" y="22" width="9" height="6" rx="1.2" fill="#d9b45a" stroke="#8a6a1c" stroke-width=".6"/>' +
      '<ellipse cx="21" cy="50" rx="15" ry="14" fill="rgba(0,0,0,.28)"/>' + '<circle cx="20" cy="45" r="16" fill="url(#' + id + ')"/>' +
      '<path d="M5.5 41 Q20 47 34.5 41 M5 49 Q20 55 35 49" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="1.3"/>' +
      '<ellipse cx="14" cy="38" rx="4" ry="2.4" fill="rgba(255,255,255,.75)" transform="rotate(-30 14 38)"/></svg>';
    if(getComputedStyle(tc).position === 'static') tc.style.position = 'relative';
    tc.appendChild(o);
  });

  /* =================== SNOW SWEEP PAGE TRANSITION =================== */
  /* gift wrap: leaving wraps the page up (panels close, bow pops); the new page unwraps (panels pull apart) */
  (function(){
    var root = document.documentElement;
    try{ sessionStorage.removeItem('xm-go'); }catch(e){}
    window.addEventListener('pageshow', function(e){
      if(e.persisted){ root.classList.remove('xm-leaving'); var c = document.querySelector('.xm-leave'); if(c) c.remove(); }
    });
    if(RM) return;
    function internal(a){
      if(!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return null;
      var href = a.getAttribute('href');
      if(!href || href.charAt(0) === '#' || /^(mailto|tel|javascript):/i.test(href)) return null;
      var url; try{ url = new URL(a.href, location.href); }catch(err){ return null; }
      if(url.origin !== location.origin || url.pathname === location.pathname) return null;
      return url;
    }
    /* start fetching the next page as soon as the pointer heads for a link, so the wait is shorter */
    var pre = {};
    function prefetch(e){
      var url = internal(e.target.closest && e.target.closest('a[href]')); if(!url || pre[url.pathname]) return;
      pre[url.pathname] = 1; var l = document.createElement('link'); l.rel = 'prefetch'; l.href = url.pathname; document.head.appendChild(l);
    }
    document.addEventListener('mouseover', prefetch, { passive: true });
    document.addEventListener('touchstart', prefetch, { passive: true });
    window.addEventListener('click', function(e){
      if(e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var url = internal(e.target.closest && e.target.closest('a[href]')); if(!url) return;
      e.preventDefault(); e.stopPropagation();
      if(root.classList.contains('xm-leaving')) return;
      try{ sessionStorage.setItem('xm-go', String(Date.now())); }catch(err){}
      var c = document.createElement('div'); c.className = 'xm-leave'; c.setAttribute('aria-hidden', 'true');
      c.innerHTML = '<b class="t"></b><b class="b"></b><i></i>';
      document.body.appendChild(c); root.classList.add('xm-leaving');
      setTimeout(function(){ location.href = url.href; }, 560);
    }, true);
  })();
})();
