/* Lightweight portfolio motion. No framework, live data, or third-party tracking. */
(() => {
  'use strict';
  const root = document.body;
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const globalControl = document.querySelector('[data-pm-global]');
  const stories = Array.from(document.querySelectorAll('[data-pm-story]'));
  const runtime = {paused: false, timer: 0, turn: 0};
  try { runtime.paused = sessionStorage.getItem('portfolio-motion-paused') === '1'; } catch (_) {}
  const motionDisabled = () => mq.matches || runtime.paused || document.hidden;
  root.classList.add('pm-motion-ready');

  // HTML is a static, readable first frame. Autoplay and controls are progressive enhancements.
  const data = {
    agent: [
      ['Find','Discover agents across the sample inventory.','assets/agent-search.png','Agent inventory prototype'],
      ['Assess','Review high-risk agents and ownership gaps.','assets/agent-risk.png','High-risk agent review prototype'],
      ['Act','Preview eligibility and manual follow-up before acting.','assets/agent-preview.png','Action eligibility prototype'],
      ['Verify','Distinguish confirmed, failed and skipped outcomes.','assets/agent-results.png','Simulated mixed action results']
    ],
    planzo: [
      ['Private preferences','Each traveller reviews dates, preferences and private constraints.','assets/planzo-decisions.jpg?v=20261219','Public illustration of private preferences and agreement'],
      ['Shared itinerary','Review the proposed route and decide together.','assets/planzo-itinerary.jpg?v=20261219','Fictional Goa itinerary and illustrative route'],
      ['Bookings','Track booking responsibilities and status.','assets/planzo-bookings.jpg?v=20261219','Fictional Goa booking tracker'],
      ['Expenses','Coordinate shared costs and settlements.','assets/planzo-expenses.jpg?v=20261219','Fictional Goa expense totals and settlement']
    ],
    amul: [
      ['Forecast demand','Estimate the quantity and timing of requirements.'],
      ['Allocate inventory','Account for available stock, shortages and goods in transit.'],
      ['Plan dispatch','Compare timing with projected inventory and available capacity.'],
      ['Optimize loads','Evaluate truck fill and dispatch latency against prototype targets.']
    ]
  };
  const visible = new Map();
  const items = new Map();
  const imageCache = new Map();
  const prefetch = src => {
    if (!src || imageCache.has(src)) return imageCache.get(src);
    const img = new Image();
    img.decoding = 'async';
    const promise = new Promise(resolve => {
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = src;
      if (img.complete && img.naturalWidth) resolve(true);
    });
    imageCache.set(src,promise);
    return promise;
  };
  function activeNodes(node, step) {
    node.querySelectorAll('[data-pm-node]').forEach(n => n.classList.toggle('pm-node-active', Number(n.dataset.pmNode) === step));
  }
  async function present(item, next, manual = false) {
    const {el, sequence, title, detail, image, steps, caption} = item;
    const serial = ++item.serial;
    if (next === item.index && item.presented) return;
    const [heading, description, src, alt] = sequence[next];
    if (image && src && image.getAttribute('src') !== src) {
      // The previous screenshot remains visible if a new asset cannot be loaded.
      if (!(await prefetch(src)) || serial !== item.serial) return;
      if (!manual && (motionDisabled() || (visible.get(el)||0) < .10 || item.userStopped || item.hover || item.focus)) return;
      image.classList.remove('pm-image-next');
      image.src = src;
      image.alt = alt;
      if (!motionDisabled()) {
        void image.offsetWidth;
        image.classList.add('pm-image-next');
      }
    }
    if (serial !== item.serial) return;
    item.index = next;
    item.presented = true;
    el.dataset.pmStep = String(next);
    if (caption) caption.setAttribute('aria-live',manual ? 'polite' : 'off');
    title.textContent = heading;
    detail.textContent = description;
    steps.forEach(button => button.setAttribute('aria-pressed',String(Number(button.dataset.pmSelect) === next)));
    activeNodes(el,next);
    if (!motionDisabled() && visible.get(el) > 0) prefetch(sequence[(next+1)%sequence.length][2]);
  }
  function updatePlay(item) {
    if (!item.play) return;
    const stopped = item.userStopped || runtime.paused || mq.matches;
    item.play.hidden = mq.matches;
    item.play.textContent = stopped ? '▶ Play preview' : 'Ⅱ Pause preview';
    item.play.setAttribute('aria-pressed',String(stopped));
    item.play.disabled = runtime.paused;
  }
  for (const el of stories) {
    const kind = el.dataset.pmStory;
    if (!data[kind]) continue;
    const sequence = data[kind].slice();
    if (kind === 'planzo' && el.hasAttribute('data-pm-home')) sequence.unshift(['Start a shared trip','Invite friends and collect their private constraints.','assets/planzo-landing.jpg?v=20261219','Planzo redesigned homepage']);
    const item = {
      el,sequence,index:0,serial:0,presented:false,userStopped:false,hover:false,focus:false,
      title:el.querySelector('.pm-story-title'),detail:el.querySelector('.pm-story-detail'),
      image:el.querySelector('.pm-story-image'),steps:Array.from(el.querySelectorAll('[data-pm-select]')),
      play:el.querySelector('[data-pm-play]'),caption:el.querySelector('.pm-stage-caption')
    };
    if (!item.title || !item.detail) continue;
    items.set(el,item);
    el.classList.add('pm-ready');
    activeNodes(el,0);
    const controls = el.querySelector('.pm-steps');
    if (controls) controls.hidden = false;
    for (const button of item.steps) button.addEventListener('click', () => {
      item.userStopped = true;
      updatePlay(item);
      present(item,Number(button.dataset.pmSelect),true);
      sync();
    });
    if (item.play) {
      item.play.addEventListener('click',() => {
        item.userStopped = !item.userStopped;
        updatePlay(item);
        sync();
      });
      updatePlay(item);
    }
    el.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') {item.hover=true;sync();}
    },{passive:true});
    el.addEventListener('pointerleave',() => {item.hover=false;sync();},{passive:true});
    el.addEventListener('focusin',() => {item.focus=true;sync();});
    el.addEventListener('focusout', event => {
      if (!el.contains(event.relatedTarget)) {item.focus=false;sync();}
    });
  }

  // All visible scenes can animate their lightweight illustrations, but only one
  // project preview advances per tick. Mouse/focus and manual step selection pause cycling.
  const animated = Array.from(document.querySelectorAll('.pm-animate, [data-pm-story]'));
  function preferredItems() {
    return motionDisabled() ? [] : [...items.values()].filter(i => (visible.get(i.el)||0) >= .10 && !i.userStopped && !i.hover && !i.focus);
  }
  function advance() {
    runtime.timer=0;
    const candidates=preferredItems();
    if (candidates.length) {
      const active=candidates[runtime.turn++ % candidates.length];
      present(active,(active.index+1)%active.sequence.length);
    }
    schedule();
  }
  function schedule() {
    const candidates=preferredItems();
    if (!candidates.length) {
      if(runtime.timer) clearTimeout(runtime.timer);
      runtime.timer=0;
      return;
    }
    if (!runtime.timer) runtime.timer=setTimeout(advance,5200);
  }
  function sync() {
    const disabled = motionDisabled();
    root.classList.toggle('pm-paused',runtime.paused || mq.matches);
    for (const el of animated) {
      const isVisible=(visible.get(el)||0)>0;
      el.classList.toggle('pm-visible',isVisible && !disabled);
      if (items.has(el)) {
        const item=items.get(el);
        item.el.classList.toggle('pm-running',isVisible && !disabled && !item.userStopped);
        updatePlay(item);
      }
    }
    if (globalControl) {
      globalControl.hidden = mq.matches;
      globalControl.setAttribute('aria-pressed',String(runtime.paused));
      globalControl.querySelector('.pm-toggle-symbol').textContent = runtime.paused ? '▶' : 'Ⅱ';
      globalControl.querySelector('.pm-toggle-label').textContent = runtime.paused ? 'Resume motion' : 'Pause motion';
    }
    for (const field of dotFields) if(disabled) field.stop();
    for (const globe of globes) globe.sync();
    schedule();
  }
  const viewportObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    for(const entry of entries) {
      visible.set(entry.target,entry.isIntersecting ? entry.intersectionRatio : 0);
      const item=items.get(entry.target);
      if (item && entry.isIntersecting) prefetch(item.sequence[(item.index+1)%item.sequence.length][2]);
    }
    sync();
  },{threshold:[0,.1,.25,.5,.75,1]}) : null;

  // A small animated cursor patch on the static dot lattice, adapted from Planzo.
  if (!document.querySelector('.pm-dot-page')) {
    const pageDots = document.createElement('div');
    pageDots.className = 'pm-dot-field pm-dot-page';
    pageDots.setAttribute('aria-hidden', 'true');
    pageDots.innerHTML = '<canvas></canvas>';
    document.body.prepend(pageDots);
  }
  function makeDotField(field) {
    const isPage = field.classList.contains('pm-dot-page');
    const canvas=field.querySelector('canvas'), surface=isPage?window:field.parentElement, ctx=canvas && canvas.getContext('2d');
    if(!ctx || !surface) return {stop(){}};
    const step=isPage?16:18,half=step*9,size=half*2,scale=Math.min(1.6,window.devicePixelRatio||1);
    canvas.width=canvas.height=Math.round(size*scale);
    canvas.style.width=canvas.style.height=size+'px';
    ctx.scale(canvas.width/size,canvas.height/size);
    const light=field.classList.contains('pm-dot-light');
    let x=0,y=0,tx=0,ty=0,power=0,inside=false,frame=0,last=0;
    function stop() {
      cancelAnimationFrame(frame);frame=0;last=0;power=0;inside=false;
      field.classList.remove('pm-dot-active');
      if(isPage){field.style.removeProperty('--pm-mx');field.style.removeProperty('--pm-my');}
      ctx.clearRect(0,0,size,size);
    }
    function draw(now) {
      frame=0;
      if(motionDisabled() || !pointer.matches) {stop();return;}
      const dt=last?Math.min(50,now-last):16;
      last=now;
      const ease=1-Math.exp(-dt/70);
      x+=(tx-x)*ease;y+=(ty-y)*ease;
      power+=((inside?1:0)-power)*(1-Math.exp(-dt/(inside?90:135)));
      if (!inside && power<.006){stop();return;}
      const left=Math.round(x/step)*step-half, top=Math.round(y/step)*step-half;
      canvas.style.transform='translate('+left+'px,'+top+'px)';
      if(isPage){
        field.style.setProperty('--pm-mx',x.toFixed(1)+'px');
        field.style.setProperty('--pm-my',y.toFixed(1)+'px');
        field.style.setProperty('--pm-mr',(half*Math.max(0.25,power)).toFixed(1)+'px');
      }
      ctx.clearRect(0,0,size,size);
      const velocity=Math.min(1,Math.hypot(tx-x,ty-y)/60);
      for(let j=step/2;j<size;j+=step) for(let i=step/2;i<size;i+=step) {
        const dx=i+left-x,dy=j+top-y,r=Math.hypot(dx,dy);
        if(r>=half) continue;
        const t=Math.min(1,r/(half-10)),weight=power*(1-t*t*(3-2*t));
        const shift=weight*(.24+.18*velocity)*Math.sin(t*Math.PI*1.55);
        const intensity=weight*(.7+.3*velocity),fade=Math.min(1,(half-r)/22);
        if(isPage){
          ctx.fillStyle='rgba(52,85,255,'+(fade*(.20+.52*intensity))+')';
          ctx.beginPath();ctx.arc(i+dx*shift,j+dy*shift,1.25+1.4*intensity,0,2*Math.PI);ctx.fill();
        } else {
          ctx.fillStyle=light?'rgba(224,239,255,'+(fade*(.15+.66*intensity))+')':'rgba(52,85,255,'+(fade*(.12+.55*intensity))+')';
          ctx.beginPath();ctx.arc(i+dx*shift,j+dy*shift,.95+1.65*intensity,0,2*Math.PI);ctx.fill();
        }
      }
      field.classList.add('pm-dot-active');
      if(!inside || velocity>.001 || power<.997) frame=requestAnimationFrame(draw);
    }
    function move(event) {
      if (event.pointerType==='touch' || motionDisabled() || !pointer.matches) {stop();return;}
      const rect=isPage?{left:0,top:0,width:window.innerWidth,height:window.innerHeight}:field.getBoundingClientRect();
      tx=event.clientX-rect.left;ty=event.clientY-rect.top;
      if (tx<0||tx>rect.width||ty<0||ty>rect.height){leave();return;}
      if(!power){x=tx;y=ty;}
      inside=true;
      if(!frame){last=0;frame=requestAnimationFrame(draw);}
    }
    function leave(){inside=false;if(power&&!frame){last=0;frame=requestAnimationFrame(draw);}}
    surface.addEventListener('pointermove',move,{passive:true});
    surface.addEventListener('pointerleave',leave,{passive:true});
    window.addEventListener('blur',stop);
    window.addEventListener('resize',stop,{passive:true});
    if(!isPage) window.addEventListener('scroll',leave,{passive:true});
    return {stop};
  }
  const dotFields=Array.from(document.querySelectorAll('.pm-dot-field')).map(makeDotField);

  // Planzo's equirectangular relief atlas (Natural Earth 1:110m) is reused here.
  // Project a small true sphere, cap its frame rate, load the texture only when
  // visible, and avoid drawing or allocating during offscreen/background periods.
  let texturePromise;
  function getTexture() {
    if (texturePromise) return texturePromise;
    texturePromise=new Promise((resolve,reject)=>{
      const img=new Image();
      img.onload=()=>{
        try {
          const cv=document.createElement('canvas');
          cv.width=1024;cv.height=512;
          const ctx=cv.getContext('2d');
          ctx.drawImage(img,0,0,cv.width,cv.height);
          resolve(ctx.getImageData(0,0,cv.width,cv.height).data);
        } catch(err){reject(err);}
      };
      img.onerror=reject;
      img.src='assets/motion-terrain.png';
    });
    return texturePromise;
  }
  function projection(w,texture) {
    const tw=1024,th=512,tau=2*Math.PI,tilt=-15*Math.PI/180,ct=Math.cos(tilt),st=Math.sin(tilt);
    const im=new ImageData(w,w),px=im.data;
    const points=[];
    for(let row=0;row<w;row++) for(let col=0;col<w;col++) {
      const y=1-2*(row+.5)/w,x=2*(col+.5)/w-1,z2=1-x*x-y*y;
      if(z2<=0)continue;
      const z=Math.sqrt(z2),u=tw*(.5+Math.atan2(x,z*ct-y*st)/tau);
      const v=Math.max(0,Math.min(th-1,Math.floor(th*(.5-Math.asin(Math.max(-1,Math.min(1,y*ct+z*st)))/Math.PI))));
      const edge=(1-z)**3.1,diffuse=Math.max(0,x*.31+y*.75+z*.37);
      const shade=(.65+.45*diffuse)*(1-.84*edge);
      points.push({idx:(row*w+col)*4,u,v:v*tw,shade,edge});
      px[(row*w+col)*4+3]=Math.min(255,z2*w*70);
    }
    return angle=>{
      const shift=angle*tw/tau;
      for(const p of points) {
        const u=p.u+shift,base=Math.floor(u),blend=u-base,x=base&(tw-1);
        const a=(p.v+x)*4,b=(p.v+((x+1)&(tw-1)))*4,j=p.idx,aa=(1-blend)*p.shade,bb=blend*p.shade;
        px[j]=texture[a]*aa+texture[b]*bb+5+p.edge*165;
        px[j+1]=texture[a+1]*aa+texture[b+1]*bb+9+p.edge*208;
        px[j+2]=texture[a+2]*aa+texture[b+2]*bb+19+p.edge*237;
      }
      return im;
    };
  }
  function makeGlobe(canvas) {
    const el=canvas.closest('[data-pm-story]'),ctx=canvas.getContext('2d');
    if(!el||!ctx)return {sync(){}};
    const w=el.hasAttribute('data-pm-home')?192:256;
    canvas.width=canvas.height=w;
    let draw,loading=false,frame=0,last=0,elapsed=0,mouse=0,target=0;
    const initial=48*Math.PI/180,tau=Math.PI*2;
    function paint(){if(draw){ctx.putImageData(draw(initial+elapsed*tau/84000+mouse*.06),0,0);canvas.classList.add('pm-globe-ready');}}
    function tick(now) {
      frame=0;
      if (!draw || motionDisabled() || !(visible.get(el)>0) || items.get(el)?.userStopped) {last=0;return;}
      if(!last)last=now;
      if(now-last>=50){elapsed+=Math.min(120,now-last);mouse+=(target-mouse)*.12;last=now;paint();}
      frame=requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);frame=0;last=0;
      if(!(visible.get(el)>0))return;
      if(!draw&&!loading) {
        loading=true;
        getTexture().then(texture=>{draw=projection(w,texture);paint();sync();}).catch(()=>{canvas.hidden=true;});
      }
      if(draw && !motionDisabled() && !items.get(el)?.userStopped)frame=requestAnimationFrame(tick);
    }
    el.addEventListener('pointermove',event=>{
      if(event.pointerType!=='mouse'||motionDisabled())return;
      const box=el.getBoundingClientRect();
      target=2*(event.clientX-box.left)/Math.max(1,box.width)-1;
    },{passive:true});
    el.addEventListener('pointerleave',()=>{target=0;},{passive:true});
    return {sync};
  }
  const globes=Array.from(document.querySelectorAll('[data-pm-globe]')).map(makeGlobe);
  if (viewportObserver) animated.forEach(el=>viewportObserver.observe(el));
  else {
    // Without IntersectionObserver: initial still visuals and manual controls.
    stories.forEach(el=>visible.set(el,.01));
  }
  if (globalControl) globalControl.addEventListener('click',()=>{
    runtime.paused=!runtime.paused;
    try {sessionStorage.setItem('portfolio-motion-paused',runtime.paused?'1':'0');} catch(_){}
    sync();
  });
  mq.addEventListener?.('change',sync);
  document.addEventListener('visibilitychange',sync);
  sync();
})();
