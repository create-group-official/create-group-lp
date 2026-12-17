// ヘッダー（ブランド帯+ナビ）の実際の高さを計測してCSS変数に反映
(function(){
  const header = document.querySelector('.site-header');
  if(!header) return;
  function syncHeaderHeight(){
    document.documentElement.style.setProperty('--header-h', header.offsetHeight + 'px');
  }
  syncHeaderHeight();
  addEventListener('resize', syncHeaderHeight, {passive:true});
  addEventListener('load', syncHeaderHeight);
  if(document.fonts && document.fonts.ready){ document.fonts.ready.then(syncHeaderHeight); }
})();

// URLに#付き（例：#recruit）で来た場合、ブラウザのネイティブジャンプは
// 画像/Webフォント読み込み前の未確定レイアウトで一度きり実行されズレることがあるため、
// load・フォント確定後に着地位置を再補正する
// ハッシュなしで来た場合は、モバイルブラウザが同一URLの前回スクロール位置を
// 復元してしまうことがあるため、明示的に先頭へ戻す（<head>のscrollRestoration='manual'と対）
function landAtTop(){
  if(location.hash){
    const target = document.getElementById(location.hash.slice(1));
    if(target) target.scrollIntoView({block:'start'});
  }else{
    scrollTo(0,0);
  }
}
addEventListener('load', ()=>{ requestAnimationFrame(landAtTop); });
if(document.fonts && document.fonts.ready){ document.fonts.ready.then(()=>{ requestAnimationFrame(landAtTop); }); }
// Safari等のbfcache（戻る/同URL再訪時にスクリプト再実行なしでページを復元する仕組み）から
// 復帰した場合はload/document.fontsが発火しないため、pageshowで別途拾う
addEventListener('pageshow', (e)=>{
  if(e.persisted) requestAnimationFrame(landAtTop);
});

// モバイル：ハンバーガーメニューの開閉（--header-hはナビ開閉で再計測しない＝ヒーローのガタつき防止）
(function(){
  const header = document.querySelector('.site-header');
  const toggle = document.querySelector('.nav-toggle');
  if(!header || !toggle) return;
  toggle.addEventListener('click', ()=>{
    const open = header.classList.toggle('nav-open');
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  header.querySelectorAll('.site-nav a').forEach(a=>{
    a.addEventListener('click', ()=>{
      header.classList.remove('nav-open');
      toggle.setAttribute('aria-expanded','false');
    });
  });
})();

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// 店舗紹介文（CMS管理＝HTMLに改行を書けない）を文の切れ目で組み直す。
// 「。」ごとに1行、「、」ごとに折り返し単位を作り、語の途中で改行されないようにする
document.querySelectorAll('.store-copy').forEach(el=>{
  const text = el.textContent.trim();
  if(!text) return;
  el.textContent = '';
  (text.match(/[^。！？]+[。！？]?/g) || []).forEach(sentence=>{
    const line = document.createElement('span');
    line.className = 'ph-line';
    (sentence.match(/[^、]+、?/g) || []).forEach(phrase=>{
      // 狭い画面で1句が1行に収まらない場合に備え、長い句は中央に近い助詞の後ろでも折れるようにする
      let parts = [phrase];
      if(phrase.length > 15){
        let best = -1;
        for(let i = 3; i < phrase.length - 3; i++){
          if('でをにとがはへも'.includes(phrase[i]) && (best < 0 || Math.abs(i - phrase.length/2) < Math.abs(best - phrase.length/2))) best = i;
        }
        if(best > 0) parts = [phrase.slice(0, best + 1), phrase.slice(best + 1)];
      }
      parts.forEach(p=>{
        const ph = document.createElement('span');
        ph.className = 'ph';
        ph.textContent = p;
        line.appendChild(ph);
      });
    });
    el.appendChild(line);
  });
});

// スクロールで要素をフェードイン
const io = new IntersectionObserver((entries)=>{
  entries.forEach(e=>{
    if(e.isIntersecting){e.target.classList.add('on');io.unobserve(e.target);}
  });
},{threshold:.12});
document.querySelectorAll('.reveal').forEach(el=>io.observe(el));

// キネティックタイポ（スクロール連動・1文字ずつ）
const kinetics = document.querySelectorAll('.kinetic');
kinetics.forEach(el=>{
  const text = el.textContent;
  el.setAttribute('aria-label', text);
  el.textContent = '';
  [...text].forEach(ch=>{
    const s = document.createElement('span');
    s.textContent = ch;
    s.setAttribute('aria-hidden','true');
    el.appendChild(s);
  });
});
if(reduced){
  kinetics.forEach(el=>[...el.children].forEach(s=>{s.style.opacity=1;s.style.transform='none';}));
}else if(kinetics.length){
  let ticking = false;
  const kinTick = ()=>{
    ticking = false;
    const vh = innerHeight;
    kinetics.forEach(el=>{
      const r = el.getBoundingClientRect();
      if(r.top > vh || r.bottom < 0) return;
      const p = Math.min(Math.max((vh*0.92 - r.top)/(vh*0.5), 0), 1);
      const spans = el.children, n = spans.length;
      for(let i=0;i<n;i++){
        const cp = Math.min(Math.max((p - (i/n)*0.6)/0.4, 0), 1);
        spans[i].style.opacity = cp;
        spans[i].style.transform = `translateY(${((1-cp)*0.55).toFixed(3)}em)`;
      }
    });
  };
  const onScroll = ()=>{ if(!ticking){ticking = true; requestAnimationFrame(kinTick);} };
  addEventListener('scroll', onScroll, {passive:true});
  addEventListener('resize', onScroll, {passive:true});
  kinTick();
}

// ギャラリーのLightbox（写真クリックでその写真だけを拡大表示）
(function(){
  const photos = [...document.querySelectorAll('.photo-grid .grid-photo img')];
  const lightbox = document.getElementById('lightbox');
  if(!photos.length || !lightbox) return;

  const img = lightbox.querySelector('.lightbox-img');
  const closeBtn = lightbox.querySelector('.lightbox-close');
  const prevBtn = lightbox.querySelector('.lightbox-prev');
  const nextBtn = lightbox.querySelector('.lightbox-next');
  let current = 0;

  function show(i){
    current = (i + photos.length) % photos.length;
    img.src = photos[current].src;
    img.alt = photos[current].alt;
  }
  function open(i){
    show(i);
    lightbox.classList.add('open');
    lightbox.setAttribute('aria-hidden','false');
  }
  function close(){
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden','true');
  }

  photos.forEach((p,i)=> p.addEventListener('click', ()=> open(i)));
  closeBtn.addEventListener('click', close);
  prevBtn.addEventListener('click', ()=> show(current - 1));
  nextBtn.addEventListener('click', ()=> show(current + 1));
  lightbox.addEventListener('click', (e)=>{ if(e.target === lightbox) close(); });
  document.addEventListener('keydown', (e)=>{
    if(!lightbox.classList.contains('open')) return;
    if(e.key === 'Escape') close();
    if(e.key === 'ArrowLeft') show(current - 1);
    if(e.key === 'ArrowRight') show(current + 1);
  });
})();

// CREATE CINEMA の縦動画は、画面に入ったときだけ読み込んで再生する
// （2026-12-09：開いた瞬間に6本・約44MBを読み込み、WATCH FILM の再生が遅れていた）
// 再生するかどうかは、いつも「いま画面に入っているか」と「ライトボックスが閉じているか」から決める
const cgStrip = (function(){
  const vids = [...document.querySelectorAll('video.tc-lazy')];
  const inView = new Map();   // 動画 → いま画面（＋200px）に入っているか
  let held = false;           // ライトボックスが開いている間は true
  const hasIO = 'IntersectionObserver' in window;
  function apply(v){
    if(!held && (!hasIO || inView.get(v))){
      v.preload = 'auto';
      v.play().catch(()=>{});
    }else{
      v.pause();
    }
  }
  function sync(){ vids.forEach(apply); }
  if(vids.length){
    if(hasIO){
      const obs = new IntersectionObserver((entries)=>{
        entries.forEach(e => { inView.set(e.target, e.isIntersecting); apply(e.target); });
      }, {rootMargin: '200px'});
      vids.forEach(v => obs.observe(v));
    }else{
      sync();
    }
  }
  return {
    vids,
    hold(){ held = true; sync(); },
    release(){ held = false; sync(); }
  };
})();

// CREATE CINEMA / ヒーローの動画ライトボックス（クリックで音ありフル再生）
(function(){
  const box = document.getElementById('vlightbox');
  const triggers = [...document.querySelectorAll('[data-film]')];
  if(!box || !triggers.length) return;

  const video = box.querySelector('.vlightbox-video');
  const title = box.querySelector('.vlightbox-title');
  const closeBtn = box.querySelector('.vlightbox-close');
  let lastFocus = null;

  // 背景の動画（ヒーロー・CREATE CINEMAの縦動画）は、開いている間は止めて読み込みを打ち切り、見たい映像に回線を回す
  // （2026-12-09：遅い回線で再生まで30秒超かかっていた）
  const bgVideos = [...document.querySelectorAll('video')].filter(v => v !== video);
  const otherBg = bgVideos.filter(v => !cgStrip.vids.includes(v));   // ヒーローなど、スライダー以外
  const saved = new Map();   // 動画 → {at: 再生位置, autoplay, wasPlaying}

  function abortLoading(v){
    // いま読み込み中の動画だけ、読み込みそのものを止める（読み込んでいない動画に触ると逆に読み込みが始まる）
    if(v.networkState !== HTMLMediaElement.NETWORK_LOADING) return;
    const s = saved.get(v) || {};
    s.at = v.currentTime || 0;
    if(v.autoplay){ s.autoplay = true; v.autoplay = false; }   // load() で勝手に再生が始まらないように
    saved.set(v, s);
    v.preload = 'none';
    v.load();
  }
  const pendingRestore = new Map();   // 動画 → まだ動いていない位置復元の処理（次に開いたら外す）
  function cancelRestore(v){
    const fn = pendingRestore.get(v);
    if(fn){ v.removeEventListener('loadedmetadata', fn); pendingRestore.delete(v); }
  }
  function restorePosition(v, t){
    cancelRestore(v);
    if(!t) return;
    if(v.readyState >= HTMLMediaElement.HAVE_METADATA){ v.currentTime = t; return; }
    const fn = () => { pendingRestore.delete(v); v.currentTime = t; };
    pendingRestore.set(v, fn);
    v.addEventListener('loadedmetadata', fn, {once:true});
  }
  function stopBackground(){
    saved.clear();
    bgVideos.forEach(cancelRestore);
    // スライダー以外（ヒーロー）：再生中か、自動再生の準備中（回線が遅くてまだ始まっていない）なら、閉じたあと再開する
    otherBg.forEach(v => {
      saved.set(v, {wasPlaying: !v.paused || v.autoplay});
      v.pause();
    });
    cgStrip.hold();   // スライダーは止める（再開は画面に入っているかで決め直す）
    bgVideos.forEach(abortLoading);
  }
  function resumeBackground(){
    bgVideos.forEach(v => {
      const s = saved.get(v);
      if(!s) return;
      if(s.autoplay) v.autoplay = true;
      if(s.at !== undefined){ v.preload = cgStrip.vids.includes(v) ? 'none' : 'auto'; restorePosition(v, s.at); }
    });
    otherBg.forEach(v => {
      const s = saved.get(v);
      if(s && s.wasPlaying){ v.preload = 'auto'; v.play().catch(()=>{}); }
    });
    saved.clear();
    cgStrip.release();   // 画面に入っているスライダー動画だけ再生される
  }

  function open(src, label, trigger){
    lastFocus = trigger;
    stopBackground();
    video.src = src;
    video.currentTime = 0;
    title.textContent = label || '';
    box.classList.add('open');
    box.setAttribute('aria-hidden','false');
    document.body.style.overflow = 'hidden';
    closeBtn.focus();
    video.play().catch(()=>{});   // 自動再生が拒否されてもコントロールから再生できる
  }
  function close(){
    video.pause();
    box.classList.remove('open');
    box.setAttribute('aria-hidden','true');
    document.body.style.overflow = '';
    video.removeAttribute('src');
    video.load();
    resumeBackground();
    if(lastFocus) lastFocus.focus();
  }

  triggers.forEach(t=> t.addEventListener('click', (e)=>{
    e.preventDefault();
    open(t.dataset.film, t.dataset.filmTitle, t);
  }));
  closeBtn.addEventListener('click', close);
  box.addEventListener('click', (e)=>{ if(e.target === box) close(); });
  document.addEventListener('keydown', (e)=>{
    if(e.key === 'Escape' && box.classList.contains('open')) close();
  });
})();

// カルーセルのドットインジケーター（横スクロールの現在位置を可視化）
document.querySelectorAll('[data-carousel]').forEach(track=>{
  const items = [...track.children];
  if(items.length < 2) return;
  const dotsWrap = document.createElement('div');
  dotsWrap.className = 'carousel-dots';
  dotsWrap.setAttribute('aria-hidden','true');
  items.forEach((_,i)=>{
    const d = document.createElement('span');
    if(i===0) d.classList.add('on');
    dotsWrap.appendChild(d);
  });
  track.insertAdjacentElement('afterend', dotsWrap);
  const dots = [...dotsWrap.children];
  let ticking = false;
  const update = ()=>{
    ticking = false;
    const center = track.scrollLeft + track.clientWidth/2;
    let closest = 0, min = Infinity;
    items.forEach((it,i)=>{
      const d = Math.abs((it.offsetLeft + it.offsetWidth/2) - center);
      if(d < min){min = d; closest = i;}
    });
    dots.forEach((d,i)=>d.classList.toggle('on', i===closest));
  };
  track.addEventListener('scroll', ()=>{ if(!ticking){ticking=true; requestAnimationFrame(update);} }, {passive:true});
  update();
});

// フローティングCTA：ヒーローを過ぎたら表示、戻ったら隠す
(function(){
  const cta = document.querySelector('.floating-cta');
  const hero = document.querySelector('.hero');
  if(!cta || !hero) return;
  const io2 = new IntersectionObserver((entries)=>{
    entries.forEach(e=>{ cta.classList.toggle('show', !e.isIntersecting); });
  }, {threshold:0});
  io2.observe(hero);
})();

// パララックス（PC・ホバー可能デバイスのみ。モバイル/タッチは通常表示にフォールバック）
(function(){
  const els = [...document.querySelectorAll('[data-parallax]')];
  if(!els.length) return;
  const enable = matchMedia('(min-width:768px)').matches
              && matchMedia('(hover:hover)').matches
              && !reduced;
  if(!enable) return;               // モバイル等は静止（top/heightで自然にクロップ済み）
  let tick = false;
  const update = ()=>{
    tick = false;
    const vh = innerHeight;
    els.forEach(el=>{
      const host = el.parentElement;
      const r = host.getBoundingClientRect();
      if(r.bottom < 0 || r.top > vh) return;
      const factor = parseFloat(el.dataset.parallax) || 0.12;
      const center = r.top + r.height/2;
      const delta = (center - vh/2) / vh;   // 概ね -0.5〜0.5
      el.style.transform = `translate3d(0, ${(delta*factor*100).toFixed(2)}px, 0)`;
    });
  };
  addEventListener('scroll', ()=>{ if(!tick){tick=true; requestAnimationFrame(update);} }, {passive:true});
  addEventListener('resize', ()=>{ if(!tick){tick=true; requestAnimationFrame(update);} }, {passive:true});
  update();
})();

// カーソル追従の灰と残り火（PC・ホバー可能デバイスのみ。アイドル時はrAF停止）
// 2026-10-26 ダークアート改修で金粒子から変更。クラス名 gold-particles は既存CSSのため据え置き
(function(){
  const enable = matchMedia('(min-width:768px)').matches
              && matchMedia('(hover:hover)').matches
              && !reduced;
  if(!enable) return;

  const COLORS = ['#8e8e95', '#c9c9cf', '#5f5f66', '#b76e4d'];
  const MAX = 60;

  const canvas = document.createElement('canvas');
  canvas.className = 'gold-particles';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let dpr = Math.min(devicePixelRatio || 1, 2);
  function resize(){
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    canvas.style.width = innerWidth + 'px';
    canvas.style.height = innerHeight + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  addEventListener('resize', resize, {passive:true});

  let mouseX = 0, mouseY = 0, lastX = 0, lastY = 0, moving = false;
  let particles = [];
  let rafId = null;

  addEventListener('mousemove', (e)=>{
    mouseX = e.clientX; mouseY = e.clientY; moving = true;
    if(!rafId) rafId = requestAnimationFrame(tick);
  }, {passive:true});

  document.addEventListener('visibilitychange', ()=>{
    if(document.hidden && rafId){ cancelAnimationFrame(rafId); rafId = null; }
    else if(!document.hidden && (particles.length || moving) && !rafId){ rafId = requestAnimationFrame(tick); }
  });

  function spawn(x, y){
    if(particles.length >= MAX) return;
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.15 + Math.random() * 0.35;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.25,
      size: 1.5 + Math.random() * 2.5,
      color: COLORS[(Math.random() * COLORS.length) | 0],
      life: 0,
      maxLife: 45 + Math.random() * 30,
    });
  }

  function tick(){
    rafId = null;
    ctx.clearRect(0, 0, innerWidth, innerHeight);

    const dx = mouseX - lastX, dy = mouseY - lastY;
    const dist = Math.hypot(dx, dy);
    if(moving && dist > 2){
      const steps = Math.min(3, Math.max(1, Math.round(dist / 12)));
      for(let i = 0; i < steps; i++){
        spawn(lastX + dx * (i + 1) / steps, lastY + dy * (i + 1) / steps);
      }
    }
    lastX = mouseX; lastY = mouseY; moving = false;

    particles = particles.filter(p=>{
      p.life++;
      if(p.life >= p.maxLife) return false;
      p.x += p.vx; p.y += p.vy;
      p.vx *= 0.985; p.vy *= 0.985;
      const t = 1 - p.life / p.maxLife;
      ctx.globalCompositeOperation = 'screen';
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 3);
      g.addColorStop(0, p.color);
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.globalAlpha = t;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 3, 0, Math.PI * 2);
      ctx.fill();
      return true;
    });
    ctx.globalAlpha = 1;

    if(particles.length) rafId = requestAnimationFrame(tick);
  }
})();
