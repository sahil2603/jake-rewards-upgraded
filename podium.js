/* Crystal podium. jmPodium(el, [{name,wagered,prize}, x3], {tap:true})
   The island lights up, 3rd / 2nd / 1st are drawn upwards, the trophies spin down and land on them, confetti. Layers shift with the mouse for depth. */
function jmPodium(el, top, opt){
  opt = opt || {};
  if(el._pdStop) el._pdStop();
  if(!top || !top.length){ el.innerHTML = ''; return; }
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var short = function(n){ return n >= 1e6 ? '$'+(n/1e6).toFixed(2)+'M' : n >= 1e3 ? '$'+(n/1e3).toFixed(1)+'K' : '$'+Math.round(n); };
  var money = function(n){ return '$'+Math.round(n).toLocaleString('en-US'); };
  var K = ['g','s','b'], IMG = ['art-trophy.webp','art-trophy-silver.webp','art-trophy-bronze.webp'], P = ['1st','2nd','3rd'];
  function place(i){ var p = top[i], k = K[i]; if(!p) return ''; var t = opt.tap ? 'button type="button"' : 'div';
    return '<div class="pd-l" data-z="'+[13,9,9][i]+'" style="z-index:'+[4,3,3][i]+'"><div class="pd-p '+k+'">'+
      '<div class="pd-bk" style="--m:url(pd-b-'+k+'.webp)"><img src="pd-b-'+k+'.webp" alt=""><i class="pd-sh"><u></u></i></div><i class="pd-star"></i>'+
      '<div class="pd-tro"><img src="'+IMG[i]+'" alt=""></div>'+
      '<'+t+' class="pd-t" data-i="'+i+'" aria-label="'+P[i]+' place, '+short(p.wagered)+' wagered, wins '+money(p.prize)+'"><b></b><div class="pd-cash" data-v="'+p.prize+'">'+money(p.prize)+'</div><span>'+short(p.wagered)+' wagered</span></'+(opt.tap ? 'button' : 'div')+'></div></div>'; }
  el.className = 'pd';
  el.innerHTML = '<div class="pd-scene"><div class="pd-hov">'+
    '<div class="pd-l pd-isl" data-z="4"><img src="'+(opt&&opt.free?'pd-isle.webp?v=2':'pd-base.webp')+'" alt="" width="1672" height="941"></div>'+
    '<div class="pd-l" data-z="2"><i class="pd-beam l"></i><i class="pd-beam r"></i></div>'+
    place(1)+place(2)+place(0)+
    '</div><canvas class="pd-cv" aria-hidden="true"></canvas></div>'+
    '<div class="pd-names">'+[1,0,2].map(function(i){ return top[i] ? '<div data-n="'+i+'"><b></b><span>'+short(top[i].wagered)+' wagered</span></div>' : '<div></div>'; }).join('')+'</div>'+
    (opt.tap ? '<p class="pd-info" aria-live="polite">Tap a player for the exact numbers</p>' : '');
  [].forEach.call(el.querySelectorAll('.pd-t'), function(c){ c.querySelector('b').textContent = top[+c.dataset.i].name; });
  [].forEach.call(el.querySelectorAll('.pd-names [data-n]'), function(c){ c.querySelector('b').textContent = top[+c.dataset.n].name; });
  if(opt.tap) el.onclick = function(e){ var c = e.target.closest('.pd-p,.pd-names [data-n]'); if(!c) return; if(c.dataset.n) c = el.querySelector('.pd-t[data-i="'+c.dataset.n+'"]').parentNode;
    [].forEach.call(el.querySelectorAll('.pd-p'), function(q){ q.classList.remove('sel'); }); void c.offsetWidth; c.classList.add('sel');
    var i = +c.querySelector('.pd-t').dataset.i, p = top[i], n = top[i+1], a = top[i-1], s = '<b>'+P[i]+' place</b> wagered <b>'+money(p.wagered)+'</b>. ';
    s += a ? '<b>'+short(a.wagered-p.wagered)+'</b> behind '+P[i-1]+'.' : (n ? '<b>'+short(p.wagered-n.wagered)+'</b> ahead of 2nd.' : '');
    el.querySelector('.pd-info').innerHTML = s; };
  /* sparks rising off the island + twinkling stars, and one confetti burst */
  var cv = el.querySelector('canvas'), x = cv.getContext('2d'), tm = [], dead = false, vis = false, on = false, S = [], Q = [], W, H, d, last = 0, burstAt = 0;
  function size(){ d = Math.min(devicePixelRatio||1,1.5); W = cv.clientWidth; H = cv.clientHeight; cv.width = W*d; cv.height = H*d; }
  /* one ready-made glowing dot per colour instead of drawing two circles per spark on every frame */
  var D = {}; function dot(c){ if(D[c]) return D[c]; var p = document.createElement('canvas'); p.width = p.height = 48; var q = p.getContext('2d'); q.fillStyle = 'rgba('+c+',.25)'; q.beginPath(); q.arc(24,24,24,0,7); q.fill(); q.fillStyle = 'rgba('+c+',1)'; q.beginPath(); q.arc(24,24,7.5,0,7); q.fill(); return D[c] = p; }
  function spark(any){ var k = Math.random(), c = k < .33 ? ['255,196,70',.42,.58] : k < .66 ? ['205,185,255',.22,.39] : ['255,150,105',.61,.78]; if(Math.random() < .3) c = ['170,110,255',.2,.8]; return {x:(c[1]+Math.random()*(c[2]-c[1]))*W, y:(any?.15+Math.random()*.48:.62)*H, v:.25+Math.random()*.7, a:Math.random()*6.28, r:.7+Math.random()*1.7, l:any?Math.random():1, c:c[0]}; }
  var T = []; 
  function init(){ size(); S = []; for(var i = 0; i < (W < 800 ? 26 : 54); i++) S.push(spark(true)); T = []; for(i = 0; i < 16; i++) T.push({x:(Math.random()<.5?.08+Math.random()*.2:.72+Math.random()*.2)*W,y:(.05+Math.random()*.5)*H,p:Math.random()*6.28,s:3+Math.random()*7}); }
  function burst(){ if(RM || dead) return; var C = ['#FCC200','#FFE9A0','#B06BFF','#D9B8FF','#ffffff'], n = W < 800 ? 70 : 130; burstAt = performance.now();
    for(var i=0;i<n;i++){ var a = Math.random()*6.283, v = 3+Math.random()*9; Q.push({x:W/2,y:H*.22,vx:Math.cos(a)*v,vy:Math.sin(a)*v-4,w:4+Math.random()*5,h:7+Math.random()*7,r:a,vr:(Math.random()-.5)*.3,f:a,c:C[i%5]}); } }
  var fc = 0;
  function frame(t){ if(dead) return; requestAnimationFrame(frame); if(!vis || !on || document.hidden){ last = t; return; } var k = Math.min(2.5,Math.max(0,(t-last)/16.7)); last = t;
    if(!(fc = (fc+1)%40) && cv.clientWidth !== W) init(); /* measuring every frame made weak phones stutter */
    x.setTransform(d,0,0,d,0,0); x.clearRect(0,0,W,H); x.globalCompositeOperation = 'lighter';
    for(var i=0;i<S.length;i++){ var p = S[i]; p.y -= p.v*k; p.x += Math.sin(t/900+p.a)*.25*k; p.l -= .0032*k; if(p.l <= 0){ S[i] = spark(false); continue; } var al = Math.sin(Math.min(1,p.l)*3.14)*(.55+.45*Math.sin(t/160+p.a)); var z = p.r*6.4; x.globalAlpha = Math.max(0,al); x.drawImage(dot(p.c),p.x-z/2,p.y-z/2,z,z); }
    x.globalAlpha = 1;
    T.forEach(function(s){ var b = Math.pow(Math.max(0,Math.sin(t/1100+s.p)),6); if(b < .02) return; x.strokeStyle = 'rgba(235,220,255,'+(b*.9).toFixed(3)+')'; x.lineWidth = 1; var z = s.s*b; x.beginPath(); x.moveTo(s.x-z,s.y); x.lineTo(s.x+z,s.y); x.moveTo(s.x,s.y-z); x.lineTo(s.x,s.y+z); x.stroke(); });
    x.globalCompositeOperation = 'source-over';
    if(Q.length){ var age = t-burstAt; x.globalAlpha = age > 2600 ? Math.max(0,1-(age-2600)/900) : 1; Q.forEach(function(p){ p.vx *= Math.pow(.97,k); p.vy = Math.min(2.8,p.vy+.24*k); p.x += p.vx*k; p.y += p.vy*k; p.r += p.vr*k; x.save(); x.translate(p.x,p.y); x.rotate(p.r); x.scale(1,Math.cos(age/150+p.f)); x.fillStyle = p.c; x.fillRect(-p.w/2,-p.h/2,p.w,p.h); x.restore(); }); x.globalAlpha = 1; if(age > 3500) Q = []; }
  }
  function countUp(){ if(RM) return; [].forEach.call(el.querySelectorAll('.pd-cash'), function(c){ var v = +c.dataset.v, i = +c.parentNode.dataset.i; c.textContent = '$0';
    tm.push(setTimeout(function(){ var t0 = performance.now(); (function f(t){ var k = Math.min(1,Math.max(0,(t-t0)/1100)), e = 1-Math.pow(1-k,3); c.textContent = money(v*e); if(k < 1 && !dead) requestAnimationFrame(f); else c.textContent = money(v); })(t0); }, [2600,2100,1600][i])); }); }
  /* depth: near layers move more than far ones */
  var L = [].slice.call(el.querySelectorAll('.pd-l')), raf = 0;
  function move(e){ if(raf || !vis) return; raf = requestAnimationFrame(function(){ raf = 0; var r = el.getBoundingClientRect(), nx = Math.max(-1,Math.min(1,(e.clientX-r.left-r.width/2)/(innerWidth/2))), ny = Math.max(-1,Math.min(1,(e.clientY-r.top-r.height/2)/(innerHeight/2))); L.forEach(function(l){ var z = +l.dataset.z; l.style.transform = 'translate3d('+(-nx*z).toFixed(1)+'px,'+(-ny*z*.45).toFixed(1)+'px,0)'; }); }); }
  if(!RM && matchMedia('(pointer:fine)').matches) window.addEventListener('pointermove', move, {passive:true});
  function play(){ on = true; init(); el.classList.add('on'); countUp(); tm.push(setTimeout(burst, 3150)); if(!RM) requestAnimationFrame(frame); }
  var played = false, io = null;
  if(!('IntersectionObserver' in window)){ vis = true; el.classList.add('vis'); play(); }
  else{ io = new IntersectionObserver(function(es){ es.forEach(function(e){ vis = e.isIntersecting; el.classList.toggle('vis', vis); if(e.intersectionRatio > .3 && !played){ played = true; play(); } }); }, {threshold:[0,.31]}); io.observe(el); }
  el._pdStop = function(){ dead = true; if(io) io.disconnect(); tm.forEach(clearTimeout); window.removeEventListener('pointermove', move); };
}
