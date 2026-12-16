'use strict';
const ui = Object.fromEntries([...document.querySelectorAll('[id]')].map(el => [el.id,el]));
const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
const road = ui.road.getContext('2d');
const dash = ui.gauges.getContext('2d');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let player, media, localUrl, playing=false, generation=0, ytReady=false;
let volume=65;
try {
  const saved=localStorage.getItem('horizonte-vol');
  if(saved!==null && Number.isFinite(Number(saved))) volume=clamp(Number(saved),0,100);
} catch {}
function setVolume(v){
  volume=clamp(Math.round(v),0,100);
  ui.knob.style.setProperty('--rotation', (volume*2.7-135)+'deg');
  ui.knob.setAttribute('aria-valuenow',volume);
  ui.level.textContent='VOL '+volume+'%';
  if(ytReady) player.setVolume(volume);
  if(media) media.volume=volume/100;
  try { localStorage.setItem('horizonte-vol',String(volume)); } catch {}
}
setVolume(volume);
let drag;
ui.knob.addEventListener('pointerdown',e=>{
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,value:volume};
  ui.knob.focus();
  ui.knob.setPointerCapture(e.pointerId);
});
ui.knob.addEventListener('pointermove',e=>{
  if(drag?.id===e.pointerId) setVolume(drag.value+(e.clientX-drag.x+drag.y-e.clientY)*.7);
});
ui.knob.addEventListener('pointerup',e=>{
  if(drag?.id!==e.pointerId) return;
  if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<3){
    const r=ui.knob.getBoundingClientRect();
    const x=e.clientX-r.left-r.width/2, y=e.clientY-r.top-r.height/2;
    if(Math.hypot(x,y)>r.width*.18) setVolume((Math.atan2(x,-y)*180/Math.PI+135)/2.7);
  }
  drag=null;
});
ui.knob.addEventListener('lostpointercapture',()=>drag=null);
ui.knob.addEventListener('wheel',e=>{e.preventDefault();setVolume(volume+(e.deltaY<0?5:-5));},{passive:false});
ui.knob.addEventListener('keydown',e=>{
  const values={ArrowDown:volume-5,ArrowUp:volume+5,Home:0,End:100,Enter:volume?0:65};
  if(e.key in values){e.preventDefault();setVolume(values[e.key]);}
});
function fitPlayer(){
  ui.media.style.setProperty('--fit',Math.max(ui.media.clientWidth/384,ui.media.clientHeight/216)*1.025);
}
window.addEventListener('resize',fitPlayer);
if(typeof ResizeObserver==='function') new ResizeObserver(fitPlayer).observe(ui.screen);
function setPlaying(value){
  playing=value;
  ui.toggle.textContent=playing?'Ⅱ PAUSE':'▶ PLAY';
  ui.toggle.title=playing?'Pausar':'Reproducir';
  ui.toggle.setAttribute('aria-label',ui.toggle.title);
}
function resetSource(){
  generation++;
  ytReady=false;
  if(player){player.destroy();player=null;}
  if(media){media.pause();media.removeAttribute('src');media.load();media=null;}
  if(localUrl){URL.revokeObjectURL(localUrl);localUrl=null;}
  setPlaying(false);
  ui.media.replaceChildren();
  ui.media.hidden=false;
  ui.open.style.display='none';
  ui.next.hidden=true;
  ui.next.disabled=true;
  ui.toggle.disabled=true;
  ui.status.textContent='';
  ui.picker.close();
  ui.source.focus();
  fitPlayer();
  return generation;
}
function parseYouTube(value){
  const link=new URL(/^[a-z]+:/i.test(value)?value:'https://'+value);
  const host=link.hostname.toLowerCase();
  if(!['http:','https:'].includes(link.protocol) || !['youtu.be','youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','www.youtube-nocookie.com'].includes(host)) throw Error();
  const seg=link.pathname.split('/').filter(Boolean);
  const video=host==='youtu.be'?seg[0]:['embed','shorts','live'].includes(seg[0])?seg[1]:link.searchParams.get('v');
  const list=link.searchParams.get('list');
  const index=Math.max(0,(parseInt(link.searchParams.get('index'),10)||1)-1);
  if(list && /^[\w-]{2,150}$/.test(list)) return {list,index};
  if(video && /^[\w-]{11}$/.test(video)) return {video};
  throw Error();
}
let iframeApi;
function youtubeApi(){
  if(window.YT?.Player) return Promise.resolve(window.YT);
  if(iframeApi) return iframeApi;
  iframeApi=new Promise((resolve,reject)=>{
    const tag=document.createElement('script');
    const timer=setTimeout(()=>fail(),12500);
    function fail(){clearTimeout(timer);tag.remove();iframeApi=null;reject(Error('API de YouTube inaccesible'));}
    window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);resolve(window.YT);};
    tag.onerror=fail;
    tag.src='https://www.youtube.com/iframe_api';
    document.head.append(tag);
  });
  return iframeApi;
}
async function cueYouTube(item){
  const ticket=resetSource();
  ui.status.textContent='Conectando con YouTube…';
  try{
    const yt=await youtubeApi();
    if(ticket!==generation) return;
    const target=document.createElement('div');
    ui.media.append(target);
    const timer=setTimeout(()=>{
      if(ticket===generation && !ytReady) ui.status.textContent='YouTube demoró en responder. Prueba cargar de nuevo.';
    },12000);
    player=new yt.Player(target,{width:384,height:216,
      playerVars:{playsinline:1,rel:0,origin:location.origin},
      events:{
        onReady(e){
          clearTimeout(timer);
          if(ticket!==generation) return;
          ytReady=true;
          setVolume(volume);
          if(item.list){e.target.cuePlaylist({listType:'playlist',list:item.list,index:item.index});e.target.setLoop(true);}
          else e.target.cueVideoById(item.video);
          ui.toggle.disabled=false;
          ui.next.hidden=!item.list;
          ui.next.disabled=!item.list;
          ui.status.textContent='Listo para reproducir';
          ui.toggle.focus();
        },
        onStateChange(e){
          if(ticket!==generation) return;
          setPlaying(e.data===1);
          if(e.data===1) ui.status.textContent='';
        },
        onAutoplayBlocked(){
          if(ticket===generation) ui.status.textContent='Presiona Play en el reproductor de YouTube.';
        },
        onError(e){
          clearTimeout(timer);
          if(ticket!==generation) return;
          setPlaying(false);
          ui.status.textContent=[101,150].includes(e.data)?'El video no permite reproducción integrada.':e.data===153?'YouTube requiere abrir el prototipo desde su enlace web.':'YouTube no pudo reproducir esta fuente ('+e.data+').';
        }
      }
    });
  }catch{
    if(ticket===generation) ui.status.textContent='No se pudo conectar con YouTube. Prueba con otra fuente.';
  }
}
ui.load.addEventListener('submit',e=>{
  e.preventDefault();
  try{cueYouTube(parseYouTube(ui.url.value.trim()));}
  catch{ui.message.textContent='Ingresa un enlace válido de un video o una playlist de YouTube.';}
});
function choose(){
  ui.message.textContent='';
  ui.picker.showModal();
  ui.url.focus();
}
ui.open.onclick=choose;
ui.source.onclick=choose;
ui.close.onclick=()=>ui.picker.close();
ui.local.onclick=()=>ui.file.click();
ui.file.onchange=()=>{
  const file=ui.file.files[0];
  if(!file) return;
  const ticket=resetSource();
  const video=document.createElement('video');
  media=video;
  video.playsInline=true;
  video.controls=true;
  localUrl=URL.createObjectURL(file);
  video.src=localUrl;
  video.loop=true;
  ui.media.append(video);
  setVolume(volume);
  video.addEventListener('playing',()=>{if(ticket===generation){setPlaying(true);ui.status.textContent='';}});
  video.addEventListener('pause',()=>{if(ticket===generation) setPlaying(false);});
  video.addEventListener('volumechange',()=>{if(ticket===generation && !video.muted && Math.round(video.volume*100)!==volume) setVolume(video.volume*100);});
  video.addEventListener('error',()=>{if(ticket===generation) ui.status.textContent='Este navegador no pudo abrir el archivo.';});
  ui.toggle.disabled=false;
  ui.toggle.focus();
  video.play().catch(()=>{if(ticket===generation) ui.status.textContent='Presiona Play para iniciar.';});
  ui.file.value='';
};
ui.toggle.onclick=()=>{
  if(media){
    if(media.paused){media.play().catch(()=>ui.status.textContent='No se pudo iniciar la reproducción.');}
    else media.pause();
  }else if(ytReady){
    if(playing) player.pauseVideo(); else player.playVideo();
  }
};
ui.next.onclick=()=>{if(ytReady) player.nextVideo();};
if(!ui.scene.requestFullscreen) ui.fs.hidden=true;
ui.fs.onclick=async()=>{
  try{
    if(document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch{ui.status.textContent='Pantalla completa no disponible en este navegador.';}
};
document.addEventListener('fullscreenchange',()=>{ui.fs.textContent=document.fullscreenElement?'Salir de pantalla completa':'Pantalla completa';});
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented || e.target.matches('input,textarea') || !['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return;
  const scope=ui.picker.open?ui.picker:ui.scene;
  const items=[...scope.querySelectorAll('button,a,[role="slider"],input:not([type="file"])')].filter(el=>el.getClientRects().length&&!el.disabled);
  const i=items.indexOf(document.activeElement);
  e.preventDefault();
  const step=['ArrowLeft','ArrowUp'].includes(e.key)?-1:1;
  items[i<0?0:(i+step+items.length)%items.length]?.focus();
});
function label(str,x,y,color,size){
  dash.fillStyle=color;
  dash.font=size+'px monospace';
  dash.textAlign='center';
  dash.fillText(str,x,y);
}
function gauge(x,y,r,val,max,color,title){
  const start=.83*Math.PI, extent=1.34*Math.PI;
  dash.beginPath();dash.arc(x,y,r,start,start+extent);
  dash.strokeStyle='#32454d';dash.lineWidth=2;dash.stroke();
  for(let i=0;i<=30;i++){
    const a=start+extent*i/30;
    const major=i%5===0;
    dash.beginPath();
    dash.moveTo(x+Math.cos(a)*(r-1),y+Math.sin(a)*(r-1));
    dash.lineTo(x+Math.cos(a)*(r-(major?10:5)),y+Math.sin(a)*(r-(major?10:5)));
    dash.strokeStyle=i>25?'#fa7b81':major?color:'#7a858f';
    dash.lineWidth=major?2:1;dash.stroke();
    if(major) label(Math.round(max*i/30),x+Math.cos(a)*(r-18),y+Math.sin(a)*(r-18)+3,color,9);
  }
  dash.save();
  dash.translate(x,y);
  dash.rotate(start+extent*val/max);
  dash.shadowColor=color;dash.shadowBlur=8;
  dash.beginPath();dash.moveTo(-6,-3);dash.lineTo(r-8,0);dash.lineTo(-6,3);dash.closePath();
  dash.fillStyle='#ffb697';dash.fill();
  dash.restore();
  dash.beginPath();dash.arc(x,y,4,0,Math.PI*2);dash.fillStyle='#efc4a3';dash.fill();
  label(title,x,y+29,color,10);
}
const segments=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
const strokes=[[3,1,13,1],[15,3,15,12],[15,16,15,25],[3,27,13,27],[1,16,1,25],[1,3,1,12],[3,14,13,14]];
function digits(value,x,y,scale,color,display=dash){
  display.save();
  display.translate(x,y);display.scale(scale,scale);
  let offset=0;
  for(const digit of String(value)){
    if(digit===':'){
      display.fillStyle=color;
      display.fillRect(offset+2,8,3,3);
      display.fillRect(offset+2,18,3,3);
      offset+=12;
      continue;
    }
    strokes.forEach(([a,b,c,d],segment)=>{
      const on=segments[Number(digit)]?.includes('abcdefg'[segment]);
      display.strokeStyle=on?color:'#19282d';
      display.shadowColor=color;display.shadowBlur=on?6:0;
      display.lineWidth=2.5;display.lineCap='round';
      display.beginPath();display.moveTo(a+offset,b);display.lineTo(c+offset,d);display.stroke();
    });
    offset+=20;
  }
  display.restore();
}
const clock=ui.clock.getContext('2d');
const elapsedDisplay=ui.elapsed.getContext('2d');
const pad=value=>String(value).padStart(2,'0');
let tripStarted=null, tripElapsed=0;
function tripTime(){
  return tripElapsed+(tripStarted===null?0:performance.now()-tripStarted);
}
function drawReadout(display,value,color,label){
  if(display.canvas.getAttribute('aria-label')===label) return;
  display.canvas.setAttribute('aria-label',label);
  display.clearRect(0,0,display.canvas.width,display.canvas.height);
  digits(value,7,2,1,color,display);
}
function updateTrip(){
  const now=new Date();
  const time=[now.getHours(),now.getMinutes(),now.getSeconds()].map(pad).join(':');
  drawReadout(clock,time,'#9ef3df','Hora local '+time);
  const date=[now.getDate(),now.getMonth()+1,now.getFullYear()].map(pad).join('/');
  if(ui.date.textContent!==date){
    ui.date.textContent=date;
    ui.date.dateTime=[now.getFullYear(),pad(now.getMonth()+1),pad(now.getDate())].join('-');
  }
  const temp=(22.5+.8*Math.sin(now.getTime()/180000)).toFixed(1).replace('.',',')+' °C';
  if(ui.temperature.textContent!==temp) ui.temperature.textContent=temp;
  const seconds=Math.floor(tripTime()/1000);
  const count=[Math.floor(seconds/3600)%100,Math.floor(seconds/60)%60,seconds%60].map(pad).join(':');
  drawReadout(elapsedDisplay,count,'#ffd28b','Cronómetro '+count);
}
ui.startTrip.onclick=()=>{
  if(tripStarted!==null) return;
  tripStarted=performance.now();
  ui.startTrip.disabled=true;
  ui.pauseTrip.disabled=false;
  ui.pauseTrip.focus();
};
function stopTrip(reset){
  tripElapsed=reset?0:tripTime();
  tripStarted=null;
  ui.startTrip.disabled=false;
  ui.pauseTrip.disabled=true;
  updateTrip();
}
ui.pauseTrip.onclick=()=>{stopTrip(false);ui.startTrip.focus();};
ui.resetTrip.onclick=()=>stopTrip(true);
updateTrip();
setInterval(updateTrip,200);
let steeringStart=null, steeringDuration=0, steeringFrom=0, steeringTo=0;
function steeringCorrection(t){
  if(steeringStart===null || t>=steeringStart+steeringDuration){
    steeringStart=t;
    steeringDuration=1.45+Math.random()*2.25;
    steeringFrom=steeringTo;
    steeringTo=(Math.random()*2-1)*6.1;
  }
  const f=(t-steeringStart)/steeringDuration;
  return steeringFrom+(steeringTo-steeringFrom)*f*f*(3-2*f);
}
const mirror=ui.mirror.getContext('2d');
const mirrorPeaks=Array.from({length:15},(_,index)=>({
  x:(index-1)*22,y:between(23,37),phase:between(0,Math.PI*2),rate:between(.009,.021)
}));
function drawMirror(progress,bend,t){
  const sky=mirror.createLinearGradient(0,0,0,42);
  sky.addColorStop(0,'#14172c');sky.addColorStop(1,'#7e3c68');
  mirror.fillStyle=sky;mirror.fillRect(0,0,256,42);
  mirror.fillStyle='#302240';
  mirror.beginPath();mirror.moveTo(0,40);
  for(const {x,y,phase,rate} of mirrorPeaks){
    const drift=motion.matches?0:Math.sin(t*rate+phase);
    mirror.lineTo(x+drift*8-bend*3,y+drift*2.4);
  }
  mirror.lineTo(256,46);mirror.lineTo(0,46);mirror.fill();
  mirror.fillStyle='#221729';mirror.fillRect(0,42,256,26);
  const centerAt=z=>128-57*(1-z)**1.35*roadBend(Math.max(0,t-5*(1-z)));
  const edge=(z,side)=>centerAt(z)+side*(1+63*z);
  mirror.fillStyle='#101321';
  mirror.strokeStyle='#bd4885';
  mirror.lineWidth=.85;
  mirror.beginPath();
  mirror.moveTo(edge(0,-1),40);
  for(let i=1;i<=24;i++) mirror.lineTo(edge(i/24,-1),40+28*i/24);
  for(let i=24;i>=0;i--) mirror.lineTo(edge(i/24,1),40+28*i/24);
  mirror.closePath();
  mirror.fill();
  mirror.stroke();
  mirror.fillStyle='#ee99b1';
  for(let i=0;i<7;i++){
    const z=((i+1-progress)/7)**2;
    mirror.fillRect(centerAt(z)-.5-z,40+z*28,1+2*z,.7+2*z);
  }
  mirror.save();
  mirror.globalAlpha=.46+.13*Math.sin(t*.038);
  mirror.drawImage(cloudSprite,-18+Math.sin(t*.026)*30,29,290,23);
  mirror.restore();
}
const wipersCanvas=document.createElement('canvas');
wipersCanvas.width=770;
wipersCanvas.height=47;
const wipers=wipersCanvas.getContext('2d');
wipers.translate(-535,-388);
wipers.lineCap='round';
wipers.lineJoin='round';
for(const [heel,hinge,tip,root] of [
  [[704,430],[647,409],[813,409],[556,411]],
  [[1130,433],[1037,413],[1255,418],[843,415]]
]){
  const [hx,hy]=hinge;
  const [rx,ry]=root;
  const [tx,ty]=tip;
  const metal=wipers.createLinearGradient(hx,hy-7,hx,hy+5);
  metal.addColorStop(0,'#71606e');
  metal.addColorStop(.24,'#35303d');
  metal.addColorStop(.58,'#16141e');
  metal.addColorStop(1,'#0e0c15');
  wipers.beginPath();
  wipers.moveTo(...heel);
  wipers.quadraticCurveTo(heel[0]-18,heel[1]-7,hx,hy);
  wipers.strokeStyle='#090710';
  wipers.lineWidth=10;
  wipers.stroke();
  wipers.strokeStyle=metal;
  wipers.lineWidth=6;
  wipers.stroke();
  wipers.beginPath();
  wipers.moveTo(rx,ry+1);
  wipers.quadraticCurveTo(hx,hy+1,tx,ty+2);
  wipers.strokeStyle='#090710';
  wipers.lineWidth=7.7;
  wipers.stroke();
  wipers.beginPath();
  wipers.moveTo(rx+2,ry-1);
  wipers.bezierCurveTo(hx-47,hy-4,hx+45,hy-8,tx-2,ty);
  wipers.strokeStyle=metal;
  wipers.lineWidth=4.5;
  wipers.stroke();
  wipers.beginPath();
  wipers.moveTo(rx+2,ry+2);
  wipers.quadraticCurveTo(hx+20,hy+3,tx-2,ty+3);
  wipers.strokeStyle='#52404e';
  wipers.lineWidth=.75;
  wipers.stroke();
  for(const x of [rx+33,hx-24,hx+26,tx-31]){
    const y=ry+(ty-ry)*(x-rx)/(tx-rx);
    wipers.fillStyle='#302936';
    wipers.fillRect(x-2,y-3,4,5);
  }
  wipers.fillStyle='#292431';
  wipers.beginPath();
  wipers.ellipse(hx,hy-1,6.2,3.8,0,0,Math.PI*2);
  wipers.ellipse(heel[0],heel[1],8,3.8,0,0,Math.PI*2);
  wipers.fill();
  wipers.fillStyle='#8a7079';
  wipers.fillRect(hx-2,hy-2,4,1);
}
const warningColors=['#dfa266','#73babc','#bc7480','#ccaa73'];
const warningLights=[
  ...Array.from({length:5},(_,i)=>({x:221-i*1.62,y:525+i*11,kind:i%2})),
  ...Array.from({length:5},(_,i)=>({x:698+i*1.85,y:525+i*11,kind:(i+1)%2}))
];
let keyAngle=0;
let keyVelocity=0;
let keyImpulse=0;
let nextKeyImpulse=0;
function drawWarnings(t){
  for(const [i,light] of warningLights.entries()){
    if(light.next===undefined || t>=light.next){
      light.next=t+1.1+Math.random()*4.3;
      light.on=Math.random()<.49;
      light.color=warningColors[Math.floor(Math.random()*warningColors.length)];
    }
    const on=light.on&&((i%3!==0)||Math.sin(t*5+i)>-.48);
    dash.fillStyle=on?light.color:'#241b28';
    dash.shadowColor=light.color;
    dash.shadowBlur=on?5:0;
    if(light.kind){
      dash.save();
      dash.translate(light.x,light.y);
      dash.rotate(i<5?.14:-.16);
      dash.fillRect(-2.5,-1.6,5,3.2);
      dash.restore();
    }
    else{
      dash.beginPath();
      dash.arc(light.x,light.y,2.1,0,Math.PI*2);
      dash.fill();
    }
  }
  dash.shadowBlur=0;
}
function swingKey(t,dt,steering){
  if(motion.matches){
    ui.keychain.style.transform='';
    return;
  }
  if(t>=nextKeyImpulse){
    nextKeyImpulse=t+.5+Math.random();
    keyImpulse=(Math.random()*2-1)*36;
  }
  keyVelocity+=(-keyAngle*16-keyVelocity*2.5+keyImpulse+steering*2.4)*dt;
  keyAngle+=keyVelocity*dt;
  ui.keychain.style.transform='rotate('+keyAngle+'deg)';
}
let last=0,progress=0,travel=0,sceneryDistance=0;
const landscape=new Image();
landscape.src='cabina.webp';
const windshield=new Path2D();
windshield.moveTo(53,18);
windshield.lineTo(1617,18);
windshield.lineTo(1454,397);
windshield.quadraticCurveTo(1440,431,1403,428);
windshield.lineTo(283,428);
windshield.quadraticCurveTo(233,432,213,398);
windshield.closePath();
const stars=Array.from({length:106},()=>{
  const y=23+Math.random()*258;
  const x=175+Math.random()*1325;
  return {x,y,r:.34+Math.random()*.83,alpha:.14+Math.random()*.43,phase:Math.random()*6.28,
    rate:.34+Math.random()*1.65,flash:Math.random()<.22,
    color:['#fff1db','#a9d6ff','#ffe3f2','#d5c4ff'][Math.floor(Math.random()*4)]};
});
function roadCenter(depth,bend,pan){
  return 837+pan*Math.sin(Math.PI*clamp(depth,0,1))+bend*66*depth*depth;
}
const mountainDrift=Array.from({length:2},()=>({
  phase:between(0,Math.PI*2),rate:between(.004,.008)
}));
function drawLandscape(bend,pan,t){
  if(!landscape.complete||!landscape.naturalWidth) return;
  const [distant,near]=mountainDrift.map(({phase,rate},i)=>
    motion.matches?0:(i===0?4:9)*Math.sin(t*rate+phase)+2*Math.sin(t*rate*1.81+phase)
  );
  // Blend the two ridge bands inside the original panorama.
  for(const [left,middle,right] of [[206,439,633],[1039,1233,1460]]){
    for(let y=252;y<333;y+=3){
      const row=y+1.5;
      const weight=easeInOut((row-291)/25);
      const shift=(distant+(near-distant)*weight+pan*(.26+.19*weight))
        *easeInOut((row-251)/19)*easeInOut((333-row)/12);
      road.drawImage(landscape,left,y,middle-left,3,left,y,middle-left+shift+.25,3);
      road.drawImage(landscape,middle,y,right-middle,3,middle+shift,y,right-middle-shift,3);
    }
  }
  if(Math.abs(bend)<.001) return;
  const edges=[206,580,1090,1460];
  for(let y=333;y<429;y+=2){
    const depth=clamp((y-333)/83,0,1);
    const shift=roadCenter(depth,bend,pan)-837;
    for(let i=0;i<3;i++){
      const left=edges[i],width=edges[i+1]-left;
      const dst=left+(i?shift:0);
      const dstWidth=width+(i===0?shift:i===2?-shift:0);
      road.drawImage(landscape,left,y,width,2,dst,y,dstWidth+.25,2);
    }
  }
}
function drawStars(t,pan){
  for(const star of stars){
    const x=star.x+pan*.54;
    const dx=(x-836)/208,dy=(star.y-275)/207;
    if(dx*dx+dy*dy<1.06 || (star.y<109 && x>680 && x<994)) continue;
    const pulse=(1+Math.sin(t*star.rate+star.phase))/2;
    const flash=star.flash?pulse**9:0;
    road.globalAlpha=star.alpha*(.67+pulse*.33)+flash*.37;
    road.fillStyle=star.color;
    road.beginPath();road.arc(x,star.y,star.r+flash*.37,0,Math.PI*2);
    road.fill();
    if(flash>.55 && star.r>.85){
      road.globalAlpha*=.47;
      road.fillRect(x-2.35,star.y-.33,4.7,.66);
      road.fillRect(x-.33,star.y-2.35,.66,4.7);
    }
  }
  road.globalAlpha=1;
}
const outerGlass=new Path2D(windshield);
// Trace only the exposed side glass. The black pillars and exterior mirror
// housings remain in front of the scenery as it crosses from pane to pane.
for(const flip of [false,true]){
  const edge=[[0,267],[83,390],[80,447],[59,459],[54,435],[45,416],[27,406],[0,402]];
  edge.forEach(([x,y],i)=>{
    const screenX=flip?1672-x:x;
    if(i===0) outerGlass.moveTo(screenX,y);
    else outerGlass.lineTo(screenX,y);
  });
  outerGlass.closePath();
}
const cloudSprite=document.createElement('canvas');
cloudSprite.width=220;
cloudSprite.height=34;
const cloudPaint=cloudSprite.getContext('2d');
for(let i=0;i<13;i++){
  const x=22+i*14+Math.random()*15;
  const y=13+Math.random()*10;
  cloudPaint.save();
  cloudPaint.translate(x,y);
  cloudPaint.scale(1,.17+Math.random()*.12);
  const glow=cloudPaint.createRadialGradient(0,0,0,0,0,24);
  glow.addColorStop(0,'#c37aa16b');
  glow.addColorStop(.48,'#ab648a3e');
  glow.addColorStop(1,'#a45c8300');
  cloudPaint.fillStyle=glow;
  cloudPaint.fillRect(-24,-24,48,48);
  cloudPaint.restore();
}
function makeCloud(i){
  return {
    x:(i<4?236:1050)+Math.random()*245,y:51+Math.random()*213,
    width:92+Math.random()*172,height:11+Math.random()*18,
    phase:Math.random()*Math.PI*2,rate:.009+Math.random()*.021,
    offset:11+Math.random()*26,opacity:.33+Math.random()*.21
  };
}
const cloudPatches=Array.from({length:8},(_,i)=>({
  ...makeCloud(i),birth:-between(11,36),life:between(65,135)
}));
const cloudGlass=new Path2D(windshield);
cloudGlass.rect(614,0,448,332);
function drawClouds(t,pan){
  road.save();
  road.clip(cloudGlass,'evenodd');
  for(let i=0;i<cloudPatches.length;i++){
    let cloud=cloudPatches[i];
    if(t-cloud.birth>=cloud.life){
      cloudPatches[i]=cloud={...makeCloud(i),birth:t,life:between(65,135)};
    }
    const drift=Math.sin(t*cloud.rate+cloud.phase);
    const age=t-cloud.birth;
    const fade=clamp(Math.min(age,cloud.life-age)/12,0,1);
    road.globalAlpha=cloud.opacity*fade*(.83+drift*.17);
    road.drawImage(cloudSprite,cloud.x+drift*cloud.offset+pan*.7,cloud.y,cloud.width,cloud.height);
  }
  road.restore();
}

const lightColors=['#f0b97c','#f784a5','#92cddc','#aab3ed','#e7c7a5','#99c7a1'];
const roadsideLayers=[
  {pace:.012,range:45,spacing:8.2,span:19,scale:.46,outset:1140,spread:470,color:'#302033'},
  {pace:.024,range:38,spacing:6.7,span:29,scale:.62,outset:1030,spread:430,color:'#36213a'},
  {pace:.042,range:31,spacing:5.3,span:42,scale:.78,outset:965,spread:400,color:'#302035'},
  {pace:.104,range:23,spacing:4.1,span:64,scale:1.52,outset:883,spread:420,color:'#2c192f'},
  {pace:.2,range:17,spacing:4.05,span:85,scale:2,outset:792,spread:205,color:'#211525'}
].map(layer=>({...layer,sides:[-1,1].map(side=>({
  side,next:-layer.range+1,objects:[]
}))}));
function makeRoadside(side,position,kind,lateral){
  return {side,position,kind,lateral,
    height:23+Math.random()*72,width:20+Math.random()*48,
    lean:(Math.random()-.5)*.42,phase:Math.random()*Math.PI*2,
    farmSize:Math.random()<.5?1:4+Math.floor(Math.random()*2),size:.64+Math.random()*.71,
    lights:Array.from({length:15},()=>Math.random()<.69
      ? lightColors[Math.floor(Math.random()*lightColors.length)]:null)};
}
const roadsideGroups=[
  {kinds:[1,0,1,3,1,2,1,3],count:[19,29]},
  {kinds:[2,2,1,3,2,0,2],count:[22,33]},
  {kinds:[3,4,3,3,1,3,5],count:[20,31]},
  {kinds:[0,0,0,3,0,0,0,1],count:[25,40]},
  {kinds:[6],count:[10,17]}
];
function extendRoadside(lane,layer){
  const choice=Math.floor(Math.random()*(layer.pace<=.042?5:4));
  const group=roadsideGroups[choice];
  const count=Math.floor(between(...group.count));
  const origin=lane.next;
  const inhabited=group.kinds.includes(1)||group.kinds.includes(2);
  const alignment=layer.outset+between(.14,.59)*layer.spread;
  const step=layer.spacing*(choice===4?.61:between(.14,.23));
  for(let i=0;i<count;i++){
    const kind=group.kinds[i%group.kinds.length];
    const lateral=choice===4?alignment:Math.max(layer.outset,alignment+
      ((i%3)-1)*layer.spread*.27+between(-.10,.10)*layer.spread);
    const object=makeRoadside(lane.side,origin+i*step,kind,lateral);
    if(choice===4){
      object.line=origin;
      object.height=68;
      object.size=1.27;
    }
    lane.objects.push(object);
    if(inhabited&&i%4===0){
      const pole=makeRoadside(lane.side,origin+(i+.25)*step,8,layer.outset-layer.spread*.10);
      pole.line=origin;
      pole.height=54;
      pole.size=1.1;
      lane.objects.push(pole);
    }
  }
  lane.next=origin+(count-1)*step+layer.spacing*(Math.random()<.49?between(7,14):between(1.3,3.2));
}

function drawWindows(object,left,top,cols,rows,dx,dy,width,height,t){
  for(let row=0;row<rows;row++){
    for(let col=0;col<cols;col++){
      const index=row*cols+col;
      const color=object.lights[index];
      if(!color) continue;
      if(index%3===0){
        const phase=t/(2.6+index*.22)+object.phase*2.4+index*.73;
        const noise=Math.sin(Math.floor(phase)*27.31+object.phase*13.7+index)*1978.34;
        if(noise-Math.floor(noise)<.27) continue;
        road.globalAlpha=.78+.22*Math.sin(t*2.1+index+object.phase)**2;
      }
      road.fillStyle=color;
      road.shadowColor=color;
      road.shadowBlur=.6;
      road.fillRect(left+col*dx,top+row*dy,width*.72,height*.72);
      road.globalAlpha=1;
    }
  }
  road.shadowBlur=0;
  road.globalAlpha=1;
}
function drawDistantTower(h,isAntenna,t,phase){
  road.strokeStyle=road.fillStyle;
  road.lineWidth=1.8;
  road.beginPath();
  if(isAntenna){
    road.moveTo(-2.3,0);road.lineTo(0,-h);road.lineTo(2.3,0);
    for(const level of [.48,.65,.82]){
      road.moveTo(-h*.11,-h*level);road.lineTo(h*.11,-h*level);
    }
  }else{
    road.moveTo(-h*.13,0);road.lineTo(-h*.045,-h*.79);
    road.lineTo(0,-h);road.lineTo(h*.045,-h*.79);road.lineTo(h*.13,0);
    for(let i=0;i<4;i++){
      const y=-h*i*.21,nextY=y-h*.21;
      const lower=h*(.13-i*.022),upper=lower-h*.022;
      road.moveTo(-lower,y);road.lineTo(upper,nextY);
      road.moveTo(lower,y);road.lineTo(-upper,nextY);
    }
    for(const [level,width] of [[.58,.26],[.75,.19]]){
      road.moveTo(-h*width,-h*level);
      road.lineTo(-h*width*.54,-h*(level+.045));
      road.lineTo(h*width*.54,-h*(level+.045));road.lineTo(h*width,-h*level);
    }
  }
  road.stroke();
  if(isAntenna&&(t+phase)%3.8<.34){
    road.fillStyle='#d77f8b';
    road.beginPath();road.arc(0,-h,1.5,0,Math.PI*2);road.fill();
  }
}
const chimneyPuff=document.createElement('canvas');
chimneyPuff.width=32;
chimneyPuff.height=32;
const puffPaint=chimneyPuff.getContext('2d');
const puffGradient=puffPaint.createRadialGradient(16,16,0,16,16,16);
puffGradient.addColorStop(0,'#cfabbcbd');
puffGradient.addColorStop(.46,'#ae89a57a');
puffGradient.addColorStop(1,'#ae89a500');
puffPaint.fillStyle=puffGradient;
puffPaint.fillRect(0,0,32,32);

function roadsideProjection(object,depth,bend,pan,layer){
  const scale=depth*object.size*layer.scale;
  const farmOffset=object.kind===5?(object.farmSize-1)*object.width*.53:0;
  const clearance=object.line!==undefined?15:object.width*.52+farmOffset;
  const x=roadCenter(depth,bend,pan)+object.side*(82+object.lateral*depth+clearance*scale);
  return {x,y:336+layer.span*depth,scale};
}
function drawSilhouette(object,depth,bend,pan,layer,t){
  const {x,y,scale}=roadsideProjection(object,depth,bend,pan,layer);
  const h=object.height,w=object.width;
  road.save();
  road.translate(x,y);
  road.scale(scale,scale);
  road.fillStyle=layer.color;
  switch(object.kind){
    case 0: {
      const lean=object.lean+.07*Math.sin(t*.91+object.phase);
      road.beginPath();
      road.moveTo(-2,0);
      road.quadraticCurveTo(h*lean*.2,-h*.53,h*lean,-h);
      road.lineTo(h*lean+3,-h);
      road.quadraticCurveTo(h*lean*.2+4,-h*.57,3,0);
      road.fill();
      road.translate(h*lean,-h);
      for(let i=0;i<7;i++){
        const a=-2.9+i*.48+.075*Math.sin(t*1.4+object.phase+i*.6);
        const ex=Math.cos(a)*w*.78,ey=Math.sin(a)*w*.54;
        road.beginPath();road.moveTo(0,1);
        road.quadraticCurveTo(ex*.58,ey-8,ex,ey+10);
        road.quadraticCurveTo(ex*.55,ey,0,3);
        road.fill();
      }
      break;
    }
    case 1:
      road.fillRect(-w*.55,-h*.44,w*1.1,h*.44);
      road.beginPath();road.moveTo(-w*.68,-h*.43);
      road.lineTo(-w*.11,-h*.67);road.lineTo(w*.68,-h*.43);road.fill();
      if(object.phase<4.65){
        road.fillRect(w*.27,-h*.71,w*.12,h*.23);
        const wind=.92+.22*Math.sin(t*.17+object.phase);
        for(let puff=0;puff<9;puff++){
          const age=(t*.15+object.phase+puff/9)%1;
          const x=w*.33+age**1.5*w*1.42*wind+Math.sin(age*7+object.phase)*age*w*.13;
          const y=-h*.71-age*h*.83;
          const width=3+age*w*.55;
          const height=3+age*h*.26;
          road.globalAlpha=.62*(1-age)**1.35*Math.min(1,age*15);
          road.drawImage(chimneyPuff,x-width/2,y-height/2,width,height);
        }
        road.globalAlpha=1;
      }
      drawWindows(object,-w*.38,-h*.33,3,1,w*.33,0,w*.081,Math.max(1.15,h*.056),t);
      road.fillStyle=layer.color;
      road.fillRect(-w*.78,-h*.14,1.8,h*.14);
      road.beginPath();
      road.ellipse(-w*.78,-h*.16,w*.16,h*.095,0,0,Math.PI*2);
      road.ellipse(w*.65,-h*.055,w*.18,h*.05,0,0,Math.PI*2);
      road.fill();
      break;
    case 2:{
      road.fillRect(-w*.43,-h*.86,w*.72,h*.86);
      road.fillRect(w*.16,-h*.58,w*.39,h*.58);
      const rows=clamp(Math.floor(h/14),2,5);
      drawWindows(object,-w*.31,-h*.75,3,rows,w*.22,h*.65/rows,w*.063,1.6,t);
      break;
    }
    case 3:
      for(let i=0;i<4;i++){
        const sx=(i-1.5)*w*.42,sh=h*(.57+(i%3)*.14);
        road.fillRect(sx-1.6,-sh*.4,3.2,sh*.4);
        for(let j=0;j<3;j++){
          const sway=Math.sin(t*1.17+object.phase+i*.68)*(2.4-j*.54);
          road.beginPath();road.moveTo(sx+sway,-sh+j*sh*.18);
          road.lineTo(sx-5-j*2,-sh*.62+j*sh*.18);
          road.lineTo(sx+5+j*2,-sh*.62+j*sh*.18);
          road.fill();
        }
      }
      break;
    case 4:
      road.beginPath();road.moveTo(-w,0);
      road.lineTo(-w*.52,-h*.19);road.quadraticCurveTo(-w*.17,-h*.24,w*.12,-h*.52);
      road.lineTo(w*.29,-h*.39);road.quadraticCurveTo(w*.65,-h*.24,w,0);
      road.fill();
      break;
    case 5:
      for(let unit=0;unit<object.farmSize;unit++){
        const offset=(unit-(object.farmSize-1)/2)*Math.max(23,w*.82);
        const hub=h*(.74+.25*Math.sin(object.phase+unit*1.9)**2);
        road.save();
        road.translate(offset,-Math.abs(offset)*.047);
        road.beginPath();road.moveTo(-2.5,0);road.lineTo(-1,-hub);
        road.lineTo(1,-hub);road.lineTo(2.5,0);road.fill();
        road.translate(0,-hub);
        road.rotate(t*(.46+unit*.038)+object.phase+unit*1.31);
        for(let blade=0;blade<3;blade++){
          road.beginPath();road.moveTo(0,0);road.lineTo(-2,-hub*.34);
          road.lineTo(2,-hub*.42);road.lineTo(1.7,-hub*.10);road.fill();
          road.rotate(Math.PI*2/3);
        }
        road.beginPath();road.arc(0,0,2.2,0,Math.PI*2);road.fill();
        road.restore();
      }
      break;
    case 8:
      road.fillRect(-1.15,-h,2.3,h);
      road.fillRect(-10,-h+4,20,1.8);
      road.fillRect(-9,-h+1.6,1.55,3.6);
      road.fillRect(7.5,-h+1.6,1.55,3.6);
      break;
    case 6:
    case 7:
      drawDistantTower(h*1.18,object.kind===7,t,object.phase);
      break;
  }
  road.restore();
}
const billboardLayer={...roadsideLayers.at(-1),range:11};
const billboardColors=['#ff89d4','#81e8f3','#ffbf8f'];
let nextBillboard=between(36,60);
let billboard;

function drawBillboard(object,depth,bend,pan,layer){
  const {x,y,scale}=roadsideProjection(object,depth,bend,pan,layer);
  const left=x-69*scale, right=x+69*scale;
  const top=y-87*scale, bottom=y-34*scale;
  if(scale>=.45 && [[left,top],[right,top],[left,bottom],[right,bottom]]
    .every(([px,py])=>road.isPointInPath(outerGlass,px,py))){
    const link=ui.billboardLink;
    link.hidden=false;
    link.style.left=left/road.canvas.width*100+'%';
    link.style.top=top/road.canvas.height*100+'%';
    link.style.width=(right-left)/road.canvas.width*100+'%';
    link.style.height=(bottom-top)/road.canvas.height*100+'%';
  }
  road.save();
  road.translate(x,y);
  road.scale(scale,scale);
  road.fillStyle='#3c2541';
  road.fillRect(-35,-35,4,35);
  road.fillRect(31,-35,4,35);
  road.fillStyle='#1b122b';
  road.fillRect(-69,-87,138,53);
  road.strokeStyle=object.color;
  road.lineWidth=1.5;
  road.strokeRect(-67,-85,134,49);
  road.fillStyle=object.color;
  road.textAlign='center';
  road.textBaseline='middle';
  road.font='bold 15px monospace';
  road.fillText('ESPACIO',0,-70);
  road.fillText('DISPONIBLE',0,-51);
  road.restore();
}

function addVisibleBillboard(visible,distance){
  if(motion.matches) return;
  if(!billboard && distance>=nextBillboard){
    billboard={
      position:distance*billboardLayer.pace,
      side:Math.random()<.5?-1:1,
      lateral:between(560,630),
      width:138,
      size:1.14,
      color:billboardColors[Math.floor(Math.random()*billboardColors.length)]
    };
  }
  if(!billboard) return;
  const linear=(distance*billboardLayer.pace-billboard.position)/billboardLayer.range;
  if(linear>=1.2){
    billboard=null;
    nextBillboard=distance+between(86,172);
  }else if(linear>0){
    visible.push({object:billboard,depth:linear**2.28,billboard:true});
  }
}

function drawRoadside(distance,bend,pan,t){
  ui.billboardLink.hidden=true;
  road.save();
  road.clip(outerGlass);
  for(const [index,layer] of roadsideLayers.entries()){
    const progress=distance*layer.pace;
    const visible=[];
    for(const lane of layer.sides){
      while(lane.objects.length && progress-lane.objects[0].position>layer.range*1.2) lane.objects.shift();
      while(lane.next<progress+layer.range) extendRoadside(lane,layer);
      let previousTower;
      for(const object of lane.objects){
        const linear=(progress-object.position)/layer.range;
        if(linear<=0) break;
        if(linear>=1.2) continue;
        const depth=linear**2.28;
        visible.push({object,depth});
        if(object.line===undefined) continue;
        const tower=roadsideProjection(object,depth,bend,pan,layer);
        tower.y-=(object.kind===8?object.height-4:object.height*1.18*.75)*tower.scale;
        if(previousTower?.line===object.line){
          const previous=previousTower;
          road.strokeStyle=layer.color;
          road.lineWidth=.49;
          const arm=object.kind===8?8.5:11;
          for(const offset of [-1,1]){
            const ax=previous.x+offset*arm*previous.scale;
            const bx=tower.x+offset*arm*tower.scale;
            road.beginPath();road.moveTo(ax,previous.y);
            road.quadraticCurveTo((ax+bx)/2,(previous.y+tower.y)/2+3*(previous.scale+tower.scale),bx,tower.y);
            road.stroke();
          }
        }
        previousTower={...tower,line:object.line};
      }
    }
    if(index===roadsideLayers.length-1) addVisibleBillboard(visible,distance);
    visible.sort((a,b)=>a.depth-b.depth);
    for(const {object,depth,billboard:isBillboard} of visible){
      if(isBillboard){
        drawBillboard(object,depth,bend,pan,billboardLayer);
        continue;
      }
      drawSilhouette(object,depth,bend,pan,layer,t);
      if(depth<.16) continue;
      const {x,y,scale}=roadsideProjection(object,depth,bend,pan,layer);
      const width=Math.max(15,object.width*scale*2.4);
      const height=7+scale*12;
      const drift=Math.sin(t*.038+object.phase);
      road.globalAlpha=(.43+drift*.11)*Math.min(1,depth*2.6);
      road.drawImage(cloudSprite,x-width*.5+drift*width*.11,y-height*.62,width,height);
      road.globalAlpha=1;
    }
    if(index<4) drawRoadsideHaze(index,t,pan);
  }
  road.restore();
}
function between(min,max){
  return min+(max-min)*Math.random();
}
function occasionalEvent(first,interval,create,paint){
  let next=between(...first);
  let event=null;
  return (t,pan,...args)=>{
    if(motion.matches) return;
    if(!event && t>=next) event=create(t);
    if(!event) return;
    const progress=(t-event.start)/event.duration;
    if(progress>=1){
      event=null;
      next=t+between(...interval);
      return;
    }
    paint(event,progress,t,pan,...args);
  };
}
const hazePhase=Array.from({length:8},()=>between(0,Math.PI*2));
function drawRoadsideHaze(layer,t,pan){
  road.save();
  for(const side of [-1,1]){
    const phase=hazePhase[layer*2+(side>0?1:0)];
    const drift=Math.sin(t*.018+phase);
    const width=340+layer*42;
    const x=side<0?220-layer*42:1672-220+layer*42-width;
    road.globalAlpha=.61+drift*.14;
    road.drawImage(cloudSprite,x+drift*41+pan*.47,309+layer*15,width,43+layer*8);
    road.globalAlpha=.29-drift*.13;
    road.drawImage(cloudSprite,x+side*45-drift*52+pan*.42,318+layer*14,width*.81,28+layer*5);
  }
  road.restore();
}
const drawFog=occasionalEvent([9,25],[12,37],t=>({
  start:t,duration:between(29,53),side:Math.random()<.5?-1:1,
  width:between(275,435),altitude:between(335,372)
}),(event,u,t,pan)=>{
  const x=event.side<0?100+115*u:1572-event.width-115*u;
  road.save();
  road.clip(outerGlass);
  road.globalAlpha=Math.sin(u*Math.PI)**2*.64;
  road.drawImage(cloudSprite,x+pan*.37,event.altitude,event.width,42);
  road.globalAlpha*=.64;
  road.drawImage(cloudSprite,x+47+pan*.37,event.altitude+10,event.width*.8,28);
  road.restore();
});
const powerLinesBySide=[-1,1].map(side=>occasionalEvent([22,67],[43,108],t=>({
  start:t,duration:between(45,66),side,
  count:Math.floor(between(15,22)),outset:between(825,965),height:between(49,62)
}),drawPowerLineRun));
function drawPowerLines(t,bend,pan){
  for(const drawRun of powerLinesBySide) drawRun(t,bend,pan);
}
function drawPowerLineRun(event,u,t,bend,pan){
  const poles=[];
  const spacing=.116;
  const distance=u*(1.16+(event.count-1)*spacing);
  for(let i=0;i<event.count;i++){
    const position=distance-i*spacing;
    if(position<0 || position>1.16) continue;
    const z=position**2.22;
    const x=roadCenter(z,bend,pan)+event.side*(88+event.outset*z);
    const y=339+83*z;
    poles.push({x,y,top:y-event.height*z,z});
  }
  road.save();
  road.clip(outerGlass);
  for(let i=1;i<poles.length;i++){
    const a=poles[i-1],b=poles[i];
    for(const xOffset of [-10,10]){
      road.beginPath();road.moveTo(a.x+xOffset*a.z,a.top+4*a.z);
      road.quadraticCurveTo((a.x+b.x)/2+xOffset*(a.z+b.z)/2,
        (a.top+b.top)/2+12*(a.z+b.z)+2,b.x+xOffset*b.z,b.top+4*b.z);
      road.strokeStyle='#30202c';
      road.lineWidth=.45+Math.min(a.z,b.z)*.82;
      road.stroke();
    }
  }
  road.fillStyle='#251823';
  for(const {x,y,top,z} of poles){
    road.fillRect(x-1.55*z,top,3.1*z,y-top);
    road.fillRect(x-12*z,top+3*z,24*z,2.25*z);
    road.fillRect(x-11*z,top+.5*z,2*z,4*z);
    road.fillRect(x+9*z,top+.5*z,2*z,4*z);
  }
  road.restore();
}

const stormBank=new Image();
stormBank.src='tormenta.webp';
const easeInOut=value=>{
  const x=clamp(value,0,1);
  return x*x*(3-2*x);
};
function stormHeight(event,fraction){
  return event.height*(.87+.16*Math.sin(fraction*event.wave*Math.PI+event.phase)
    +.10*Math.sin(fraction*5*Math.PI+event.phase*.71));
}
function makeStormSprite(event){
  const sprite=document.createElement('canvas');
  sprite.width=stormBank.naturalWidth;
  sprite.height=stormBank.naturalHeight;
  const paint=sprite.getContext('2d');
  for(let x=0;x<sprite.width;x++){
    const height=stormHeight(event,(x+.5)/sprite.width)*sprite.height/(event.height*1.2);
    paint.drawImage(stormBank,x,0,1,sprite.height,x,sprite.height-height,1,height);
  }
  return sprite;
}

function drawDistantFunnel(event,elapsed,left,extent,bottom,opacity){
  const funnel=event.funnel;
  if(!funnel) return;
  const life=(elapsed-funnel.at)/funnel.duration;
  if(life<=0||life>=1) return;
  const x=left+event.reach*funnel.position+funnel.drift*easeInOut(life);
  if(x<35||x>extent-65) return;
  const envelope=easeInOut(life/.30)*easeInOut((1-life)/.33);
  const y=bottom-13;
  const length=5+funnel.length*easeInOut(life/.40);
  const bend=Math.sin(life*5+event.phase)*3+funnel.drift*.08;
  const width=funnel.width;
  road.save();
  road.globalAlpha=opacity*envelope*.61;
  const shade=road.createLinearGradient(x-width,y,x+width,y+length);
  shade.addColorStop(0,'#34273b00');
  shade.addColorStop(.26,'#392b3f');
  shade.addColorStop(.58,'#231b31');
  shade.addColorStop(1,'#59405a');
  road.fillStyle=shade;
  road.beginPath();
  road.moveTo(x-width,y);
  road.bezierCurveTo(x-width*.67,y+length*.40,x+bend-4,y+length*.52,x+bend-2,y+length);
  road.quadraticCurveTo(x+bend,y+length+2,x+bend+2,y+length);
  road.bezierCurveTo(x+bend+5,y+length*.52,x+width*.61,y+length*.34,x+width,y);
  road.quadraticCurveTo(x,y-6,x-width,y);
  road.fill();
  road.globalAlpha*=.58;
  road.drawImage(cloudSprite,x+bend-12,y+length-3,24,7);
  road.restore();
}

const drawDistantStorm=occasionalEvent([11,23],[38,85],t=>{
  const arrival=between(245,345);
  const hold=between(55,85);
  const fade=between(95,138);
  const flashes=[];
  const lastFlash=arrival+hold+fade*.44;
  let previousZone=Math.floor(between(0,5));
  for(let at=arrival*.30;at<lastFlash;){
    const advance=easeInOut((at-arrival*.30)/(arrival*.70));
    const zone=(previousZone+Math.floor(between(1,5)))%5;
    previousZone=zone;
    const lightning=at>arrival*.46 && Math.random()<.22+advance*.27;
    flashes.push({
      at,x:(zone+between(.18,.82))/5,y:between(.26,.76),
      strength:lightning?between(.79,.99):between(.49,.83),
      radius:between(37,85),length:between(13,38),
      duration:lightning?between(.40,.82):between(.68,1.40),
      offsets:lightning?Array.from({length:6},()=>between(-7,7)):null
    });
    at+=between(6,11)-advance*4;
  }
  const crossesRoad=Math.random()<.40;
  const funnel=Math.random()<.43?{
    at:arrival*between(.82,1.04),duration:between(39,68),position:between(.45,.64),
    drift:between(-22,28),width:between(5,9),length:between(6,11)
  }:null;
  return {
    start:t,duration:arrival+hold+fade,arrival,hold,fade,flashes,crossesRoad,funnel,
    side:Math.random()<.5?-1:1,reach:crossesRoad?between(970,1220):between(365,765),
    height:between(37,84),phase:between(0,Math.PI*2),wave:between(1.4,3.2)
  };
},(event,u,t)=>{
  const elapsed=t-event.start;
  const spread=easeInOut(elapsed/event.arrival);
  const dissolve=easeInOut((elapsed-event.arrival-event.hold)/event.fade);
  const opacity=easeInOut(elapsed/(event.arrival*.71))*(1-dissolve);
  const extent=event.reach*(spread-.15*dissolve);
  if(extent<2 || opacity<.003) return;
  const bottom=335;
  const left=extent-event.reach;
  road.save();
  if(event.side>0){
    road.translate(1672,0);
    road.scale(-1,1);
  }
  road.globalAlpha=opacity;
  if(stormBank.complete&&stormBank.naturalWidth){
    if(!event.sprite) event.sprite=makeStormSprite(event);
    road.drawImage(event.sprite,left,bottom-event.height*1.2,event.reach,event.height*1.2);
  }else{
    road.fillStyle='#211523';
    road.beginPath();
    road.ellipse(left+event.reach*.37,bottom-event.height*.5,event.reach*.63,event.height*.5,0,0,Math.PI*2);
    road.fill();
  }
  if(event.crossesRoad){
    const crossing=easeInOut((extent-620)/315);
    road.globalAlpha=opacity*crossing*.67;
    road.drawImage(cloudSprite,extent-385,322,440,48);
    road.globalAlpha*=.58;
    road.drawImage(cloudSprite,extent-490,337,540,42);
  }
  drawDistantFunnel(event,elapsed,left,extent,bottom,opacity);
  for(const flash of event.flashes){
    const age=elapsed-flash.at;
    if(age<=0||age>=flash.duration || extent<40) continue;
    const bx=20+(extent-40)*flash.x;
    const fraction=(bx-left)/event.reach;
    const cloudHeight=stormHeight(event,fraction);
    const pulse=easeInOut(age/.08)*(1-easeInOut((age-.12)/(flash.duration-.12)));
    const strength=opacity*flash.strength*pulse;
    const glowY=bottom-cloudHeight*flash.y;
    road.save();
    road.translate(bx,glowY);
    road.scale(Math.min(flash.radius,extent*.4),10+cloudHeight*.08);
    const cloudGlow=road.createRadialGradient(0,0,0,0,0,1);
    cloudGlow.addColorStop(0,'#fff0ffe0');
    cloudGlow.addColorStop(.42,'#e1a6f17e');
    cloudGlow.addColorStop(1,'#ba8add00');
    road.globalAlpha=strength*.82;
    road.fillStyle=cloudGlow;
    road.fillRect(-1,-1,2,2);
    road.restore();
    if(!flash.offsets) continue;
    const start=glowY+cloudHeight*.19;
    const end=Math.min(349,start+flash.length);
    const dx=flash.offsets[0]*3.2;
    const dy=end-start;
    road.beginPath();
    road.moveTo(bx,start);
    flash.offsets.forEach((jitter,i)=>{
      const step=(i+1)/flash.offsets.length;
      road.lineTo(bx+dx*step+jitter,start+dy*step);
    });
    road.lineJoin='round';
    road.strokeStyle='#fff1ff';
    road.lineWidth=.67;
    road.shadowColor='#ecaaff';
    road.shadowBlur=4;
    road.globalAlpha=strength;
    road.stroke();
    road.shadowBlur=0;
  }
  road.restore();
});

const drawRoadDebris=occasionalEvent([38,90],[66,168],t=>{
  const size=between(5,9);
  return {start:t,duration:between(5,8),side:Math.random()<.5?-1:1,plant:Math.random()<.34,
    size,phase:between(0,Math.PI*2),particles:Array.from({length:25},()=>({
      x:between(0,105),y:between(-10,4),radius:between(.3,1.35),phase:Math.random()*Math.PI*2
    })),
    stems:Array.from({length:14},()=>[between(-1,1),between(-1,1),between(-1,1),between(-1,1)])};
},(event,u,t,pan)=>{
  const x=838+event.side*(225+421*u)+pan*.5;
  const y=369+24*u;
  const blend=Math.sin(u*Math.PI);
  road.save();
  road.clip(outerGlass);
  road.fillStyle='#c58a92';
  for(const dust of event.particles){
    road.globalAlpha=blend*(.13+.30*Math.sin(t*.95+dust.phase)**2);
    const px=x+event.side*(dust.x*(.58+u*.44)-39);
    const py=y+dust.y-4*Math.sin(u*5+dust.phase);
    road.beginPath();road.arc(px,py,dust.radius,0,Math.PI*2);road.fill();
  }
  if(event.plant){
    const r=event.size*(.58+u*.67);
    road.globalAlpha=blend;
    road.fillStyle='#1b101d';
    road.beginPath();road.ellipse(x,y+3,r*1.06,1.8,0,0,Math.PI*2);road.fill();
    road.translate(x,y-r-4*Math.abs(Math.sin(14*u+event.phase)));
    road.rotate(event.side*(u*19+event.phase));
    road.strokeStyle='#74504d';road.lineWidth=.72;
    road.beginPath();road.arc(0,0,r*.83,0,Math.PI*2);
    for(const [x0,y0,x1,y1] of event.stems){
      road.moveTo(x0*r*.76,y0*r*.76);
      road.quadraticCurveTo(x1*r*.48,y0*r*.2,x1*r*.72,y1*r*.72);
    }
    road.stroke();
  }
  road.restore();
});

const drawFlock=occasionalEvent([22,56],[66,165],t=>({
  start:t,duration:between(22,36),y:between(186,279),direction:Math.random()<.5?-1:1,
  climb:between(-23,23),scale:between(.68,1.05),
  birds:Array.from({length:Math.floor(between(12,29))},(_,i)=>({
    dx:-i*8.8+between(-13,13),dy:(i%2===0?-1:1)*i*2.15+between(-10,10),
    phase:between(0,6.28),size:between(.67,1.28)
  }))
}),(event,u,t,pan)=>{
  const x=(event.direction>0?-90+2052*u:1762-2052*u)+pan*.44;
  const direction=event.direction;
  road.strokeStyle='#39243c';
  road.lineCap='round';
  for(const bird of event.birds){
    const s=bird.size*event.scale;
    const bx=x+direction*bird.dx;
    const by=event.y+event.climb*(u-.5)+bird.dy+Math.sin(t*.85+bird.phase)*2.1;
    const flap=(.5+.5*Math.sin(t*6.5+bird.phase))*3.3*s;
    road.beginPath();
    road.moveTo(bx-5.3*s,by+flap-1.65*s);
    road.quadraticCurveTo(bx-2.9*s,by-2.7*s,bx,by);
    road.quadraticCurveTo(bx+2.9*s,by-2.7*s,bx+5.3*s,by+flap-1.65*s);
    road.lineWidth=1.16*s;
    road.stroke();
  }
});
const skyGlass=new Path2D(windshield);
skyGlass.rect(687,0,305,107);
function planePosition(event,u,pan){
  return [
    (event.direction>0?-70+1812*u:1742-1812*u)+pan*.56,
    event.altitude+event.climb*(u-.5)+Math.sin(u*Math.PI)*event.arc
  ];
}

const drawPlane=occasionalEvent([37,96],[85,240],t=>{
  const size=between(.30,1.10);
  const flightTime=between(34,46)+(1.1-size)*24;
  const trailTime=between(17,29);
  const trailIntensity=between(.63,1.25);
  return {
    start:t,duration:flightTime+trailTime,flightTime,trailTime,trailIntensity,size,altitude:between(91,174),
    climb:(Math.random()<.5?-1:1)*between(63,150),arc:between(-16,16),direction:Math.random()<.5?-1:1
  };
},(event,progress,t,pan)=>{
  const elapsed=t-event.start;
  const u=elapsed/event.flightTime;
  const start=Math.max(0,elapsed-event.trailTime);
  const end=Math.min(event.flightTime,elapsed-.32);
  road.save();
  road.lineCap='round';
  road.strokeStyle='#ffd4c6';
  for(let at=start;at<end;at+=.6){
    const next=Math.min(end,at+.6);
    const age=elapsed-(at+next)*.5;
    const fade=1-easeInOut(age/event.trailTime);
    const [x1,y1]=planePosition(event,at/event.flightTime,pan);
    const [x2,y2]=planePosition(event,next/event.flightTime,pan);
    road.globalAlpha=fade*easeInOut(age/2.4)*event.trailIntensity*(.11+event.size*.12);
    road.lineWidth=(.55+age*.075)*event.size;
    road.beginPath();
    road.moveTo(x1,y1);
    road.lineTo(x2,y2);
    road.stroke();
  }
  road.restore();
  if(u>1) return;
  const [x,y]=planePosition(event,u,pan);
  const slope=event.climb+Math.cos(u*Math.PI)*Math.PI*event.arc;
  road.save();
  road.translate(x,y);
  road.rotate(Math.atan2(slope,1812)*event.direction);
  road.scale(event.direction*event.size,event.size);
  road.fillStyle='#362134';
  road.beginPath();
  road.moveTo(-15,1);road.lineTo(-10,0);road.lineTo(-12,-6);
  road.lineTo(-9,-6);road.lineTo(-6,-1);road.lineTo(1,-1);
  road.lineTo(-2,-6);road.lineTo(2,-6);road.lineTo(8,-1);
  road.quadraticCurveTo(14,-1,16,1);road.quadraticCurveTo(14,3,8,3);
  road.lineTo(1,3);road.lineTo(-4,8);road.lineTo(-7,8);
  road.lineTo(-4,3);road.lineTo(-13,3);road.closePath();road.fill();
  const blink=Math.max(0,1-((t-event.start)*.91)%1*7);
  road.globalAlpha=.34+blink*.66;
  road.shadowColor='#fff1c5';
  road.shadowBlur=blink*7;
  road.fillStyle='#fff0c5';
  road.beginPath();road.arc(11,0,.85+blink*1.55,0,Math.PI*2);road.fill();
  road.shadowColor='#ff7c9a';
  road.fillStyle='#ff8aa4';
  road.beginPath();road.arc(-12,0,.65+blink*.82,0,Math.PI*2);road.fill();
  road.restore();
});
const meteorGlass=new Path2D();
meteorGlass.rect(0,0,1672,941);
meteorGlass.moveTo(1041,275);
meteorGlass.arc(836,275,205,0,Math.PI*2);
const drawMeteor=occasionalEvent([5,13],[20,58],t=>{
  const side=Math.random()<.5?-1:1;
  return {start:t,duration:Math.random()<.33?between(2.15,3.4):between(1.02,1.83),x:side>0?between(224,491):between(1178,1440),
    y:between(46,155),vx:side*between(196,314),vy:between(48,119),
    trail:between(.28,.45),bright:between(.81,.99),wide:Math.random()<.16};
},(event,u,t,pan)=>{
  const x=event.x+event.vx*u+pan*.52, y=event.y+event.vy*u;
  const tail=Math.min(u,event.trail);
  if(tail<.002) return;
  const alpha=Math.sin(u*Math.PI)*event.bright;
  const trail=road.createLinearGradient(x-event.vx*tail,y-event.vy*tail,x,y);
  trail.addColorStop(0,'#f89db300');trail.addColorStop(.65,'rgba(242,168,203,'+(alpha*.36)+')');
  trail.addColorStop(1,'rgba(255,224,207,'+alpha+')');
  road.save();
  road.beginPath();road.moveTo(x-event.vx*tail,y-event.vy*tail);
  road.lineTo(x,y);road.strokeStyle=trail;road.lineWidth=event.wide?.82+alpha*.56:.33+alpha*.27;
  road.lineCap='round';
  road.shadowColor='#ffc3d4';road.shadowBlur=event.wide?4.4:2.8;road.stroke();
  road.fillStyle='rgba(255,247,230,'+alpha+')';
  road.beginPath();road.arc(x,y,event.wide?.65+alpha*.53:.29+alpha*.28,0,Math.PI*2);road.fill();
  road.restore();
});
const drawWindshieldDrops=occasionalEvent([29,72],[62,161],t=>({
  start:t,duration:between(12,23),
  drops:Array.from({length:Math.floor(between(8,17))},()=>({
    x:between(171,1501),y:between(120,375),radius:between(.85,3.1),
    delay:Math.random()*.5,life:between(.31,.49),slide:between(2,13)
  }))
}),(event,u)=>{
  road.save();
  road.clip(windshield);
  for(const drop of event.drops){
    const life=(u-drop.delay)/drop.life;
    if(life<=0||life>=1) continue;
    const fade=easeInOut(life/.16)*easeInOut((1-life)/.61);
    const x=drop.x+life*drop.slide*.19;
    const y=drop.y+life**1.6*drop.slide;
    const r=drop.radius*(1+life*.27);
    road.globalAlpha=fade*.69;
    road.fillStyle='#24172e72';
    road.beginPath();
    road.ellipse(x,y,r,r*(1.25+life*.49),-.22,0,Math.PI*2);
    road.fill();
    road.strokeStyle='#ffe0d6a8';
    road.lineWidth=.43;
    road.beginPath();
    road.ellipse(x,y,r*.78,r*1.08,-.22,3.54,5.25);
    road.stroke();
  }
  road.restore();
});

function drawSkyEvents(t,pan){
  road.save();
  road.clip(skyGlass,'evenodd');
  road.save();
  road.clip(meteorGlass,'evenodd');
  drawMeteor(t,pan);
  road.restore();
  drawFlock(t,pan);
  drawPlane(t,pan);
  road.restore();
}
function drawSunBands(t){
  const pitch=23.6;
  const offset=(t*1.27)%pitch;
  road.save();
  road.beginPath();
  road.arc(836,275,199.4,0,Math.PI*2);
  road.clip();
  for(let center=137+offset-pitch;center<316;center+=pitch){
    const fade=Math.min(clamp((center-154)/29,0,1),clamp((313-center)/20,0,1));
    if(!fade) continue;
    const thickness=3.4+(center-134)*.017;
    const band=road.createLinearGradient(0,center-thickness/2,0,center+thickness/2);
    band.addColorStop(0,'transparent');
    band.addColorStop(.24,'rgba(255,185,191,'+(fade*.43)+')');
    band.addColorStop(.77,'rgba(255,195,195,'+(fade*.53)+')');
    band.addColorStop(1,'transparent');
    road.fillStyle=band;
    road.fillRect(630,center-thickness/2,413,thickness);
  }
  road.restore();
}
let speedStart=0,speedDuration=between(25,48),speedFrom=98,speedTo=between(80,160);
function cruiseSpeed(t){
  if(t>=speedStart+speedDuration){
    speedStart=t;
    speedDuration=between(25,48);
    speedFrom=speedTo;
    speedTo=between(80,160);
  }
  const share=clamp((t-speedStart)/speedDuration,0,1);
  return speedFrom+(speedTo-speedFrom)*(.5-.5*Math.cos(share*Math.PI));
}
function roadBend(t){
  const turn=Math.sin(t*.113);
  return turn*turn*turn*.82+Math.sin(t*.23)*.18;
}
function frame(now){
  const dt=last?Math.min(.05,(now-last)/1000):0;
  last=now;
  const t=motion.matches?0:now/1000;
  const speed=cruiseSpeed(t);
  const rpm=2.47+(speed-96)*.031+.09*Math.sin(t*.33);
  const bend=roadBend(t);
  const pan=-bend*17;
  if(!motion.matches){
    travel+=dt*speed*.025;
    sceneryDistance+=dt*4.8;
  }
  progress=travel%1;
  const steering=motion.matches?0:bend*11+steeringCorrection(t)*.24;
  const wheelAngle='rotate('+steering+'deg)';
  ui.wheel.style.transform=wheelAngle;
  ui.wheelRim.style.transform=wheelAngle;
  swingKey(t,dt,steering);
  road.clearRect(0,0,1672,941);
  road.save();
  road.clip(windshield);
  drawLandscape(bend,pan,t);
  drawClouds(t,pan);
  drawSunBands(t);
  drawStars(t,pan);
  road.save();
  road.beginPath();road.rect(695,332,290,95);road.clip();
  for(let i=0;i<15;i++){
    const d=(i+progress)/15;
    const a=d**3,b=Math.min(1,d+.029)**3;
    const x1=roadCenter(a,bend,pan),x2=roadCenter(b,bend,pan);
    road.beginPath();road.moveTo(x1-(.6+a*4),333+83*a);road.lineTo(x1+(.6+a*4),333+83*a);
    road.lineTo(x2+(.6+b*4),333+83*b);road.lineTo(x2-(.6+b*4),333+83*b);road.closePath();
    road.fillStyle='rgba(255,180,196,'+(.25+a*.7)+')';
    road.shadowBlur=5;road.shadowColor='#ff7299';road.fill();
  }
  road.restore();
  road.restore();
  road.save();
  road.clip(outerGlass);
  drawDistantStorm(t,pan);
  road.restore();
  drawSkyEvents(t,pan);
  drawRoadside(sceneryDistance,bend,pan,t);
  drawPowerLines(t,bend,pan);
  drawFog(t,pan);
  drawRoadDebris(t,pan);
  drawWindshieldDrops(t,pan);
  road.drawImage(wipersCanvas,535,388);
  drawMirror(progress,bend,t);
  dash.clearRect(0,0,1672,941);
  gauge(334,532,63,speed,180,'#a0f5fb','km/h');
  gauge(576,532,63,rpm,8,'#ffb48d','RPM ×1000');
  label('AUTOMATIC DRIVING',454,469,'#ffb697',9.775);
  digits(Math.round(speed),430,479,.9,'#8cffff');
  label('KM/H',454,518,'#83bec2',9);
  digits(Math.round(87+2.8*Math.sin(t*.065)),436,533,.64,'#ffb281');
  label('°C',478,548,'#e2a689',10);
  label('CRUCERO',454,568,'#98d4ce',9);
  drawWarnings(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
