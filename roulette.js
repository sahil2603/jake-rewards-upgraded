/* Home hero: a 3D roulette wheel that keeps turning around the headline, with a ball that rolls, drops in and rides along.
   Remove it by going back to the git tag "before-roulette". */
(function(){
  var hero = document.querySelector('.hero'), box = document.querySelector('.hero .hero-content'); if(!hero || !box) return;
  var RM = matchMedia('(prefers-reduced-motion:reduce)').matches, small = innerWidth < 760;
  var el = document.createElement('div'); el.className = 'rl'; el.setAttribute('aria-hidden','true');
  el.innerHTML = '<div class="rl-p"><div class="rl-hub"></div>'+(small ? '' : '<img class="rl-bowl" src="wheel-bowl'+(devicePixelRatio > 1.4 ? '-x' : '')+'.webp" alt="">')+'<img class="rl-rot" src="wheel-rotor'+(small && devicePixelRatio < 1.6 ? '-m' : '')+'.webp" alt=""><div class="rl-lit"></div></div><i class="rl-ball"></i><div class="rl-sh"></div>';
  hero.insertBefore(el, hero.firstChild); hero.classList.add('rlt');
  var plane = el.querySelector('.rl-p'), rot = el.querySelector('.rl-rot'), ball = el.querySelector('.rl-ball'), u = 80, cy = 400, W = 0, th = 0.81, navH = 78;
  function size(){
    W = hero.clientWidth; var H = hero.clientHeight - navH, tall = W < 760 || W/(innerHeight - navH) < 1.15 || innerHeight < 500; /* from the window, never from the hero itself, so it cannot flip back and forth */
    hero.classList.toggle('rl-tall', tall);
    if(!tall){ u = Math.min(W/17.15, H/8.85); th = .81; hero.style.setProperty('--u', u.toFixed(2)+'px'); hero.style.setProperty('--un', u.toFixed(1)); }
    var r = box.getBoundingClientRect(), h = hero.getBoundingClientRect(); cy = r.top - h.top + r.height/2;
    if(tall){ th = .24; u = (r.height/2 + 58)/6.05; hero.style.setProperty('--u', u.toFixed(2)+'px'); } else cy -= u*.42;
    el.style.perspective = (27.6*u)+'px'; el.style.perspectiveOrigin = '50% '+cy+'px'; plane.style.top = cy+'px'; plane.style.transform = 'rotateX('+th+'rad)';
  }
  var P = 2*Math.PI/37, a = 0, b = {m:'roll', r:9.7, a:1, w:-4.6, t:0, k:0}, last = 0, vis = true, t0 = 0;
  function launch(){ b = {m:'roll', r:9.7, a:b.a, w:-4.6-Math.random(), t:0, k:0}; }
  function put(){
    var X = b.r*u*Math.cos(b.a), Y = -b.r*u*Math.sin(b.a), z = Y*Math.sin(th), s = 27.6*u/(27.6*u - z), hop = (b.h||0)*u;
    ball.style.transform = 'translate('+(W/2 + X*s).toFixed(1)+'px,'+(cy + Y*Math.cos(th)*s - hop - u*.12).toFixed(1)+'px) scale('+(s*u/100).toFixed(4)+')';
  }
  function step(dt){
    var boost = 1 + 7*Math.exp(-t0*1.3); t0 += dt; a -= .24*boost*dt;                      /* quick spin-up, then a calm turn */
    b.t += dt;
    if(b.m === 'roll'){ b.w += (-1.25 - b.w)*.32*dt; b.a += b.w*dt; b.r = 9.7 - Math.max(0,b.t-3.4)*.35; if(b.r < 8.7){ b.m = 'drop'; b.t = 0; b.r0 = b.r; } }
    else if(b.m === 'drop'){ var k = Math.min(1,b.t/1.5), e = 1-Math.pow(1-k,2); b.r = b.r0 + (6.74-b.r0)*e; b.h = Math.abs(Math.sin(k*Math.PI*3))*(1-k)*.55; b.a += (b.w*(1-k) + a*0 - .24*k)*dt;
      if(k === 1){ b.m = 'ride'; b.t = 0; b.h = 0; b.off = Math.round((b.a - a - .31)/P)*P + .31; b.fr = b.a - a; } }
    else { var q = Math.min(1,b.t/.35); b.a = a + b.fr + (b.off-b.fr)*q; if(b.t > 11) launch(); }
    rot.style.transform = 'translate(-50%,-50%) translateZ(1px) rotate('+(-a)+'rad)'; put();
  }
  function frame(t){ requestAnimationFrame(frame); if(!vis || document.hidden){ last = 0; return; } if(!last) last = t; var dt = Math.min(.05,(t-last)/1000); last = t; step(dt); }
  size(); addEventListener('resize', size); addEventListener('load', size); if(document.fonts && document.fonts.ready) document.fonts.ready.then(size); setTimeout(size,1200);
  var rq = 0; if(window.ResizeObserver) new ResizeObserver(function(){ if(!rq) rq = requestAnimationFrame(function(){ rq = 0; size(); }); }).observe(box);
  if(RM){ b.m = 'ride'; b.r = 6.74; b.fr = b.off = .31 + 9*P; b.t = 1; step(0); }
  else { if('IntersectionObserver' in window) new IntersectionObserver(function(e){ vis = e[0].isIntersecting; }).observe(hero); requestAnimationFrame(frame); }
  Promise.all([].map.call(el.querySelectorAll('img'), function(i){ return i.decode ? i.decode().catch(function(){}) : 0; })).then(function(){ el.classList.add('on'); });
})();
