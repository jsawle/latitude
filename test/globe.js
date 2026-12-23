// Globe model 1.6: a true 3D Earth with latitude rings, pins and a sleigh.
import * as T from './vendor/three.js'
import land from './land.js'
const R=Math.PI/180, TILES='https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer'
// Orange and sky blue: easy to tell apart with any type of colour blindness
export const COLORS=['#ffb52e','#7fdcff']
export const wrap=x=>((x%360+540)%360)-180
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const at=(lat,lon,r=1)=>new T.Vector3(r*Math.cos(lat*R)*Math.sin(lon*R),r*Math.sin(lat*R),r*Math.cos(lat*R)*Math.cos(lon*R))
const mercV=lat=>.5+Math.asinh(Math.tan(clamp(lat,-85.05,85.05)*R))/(2*Math.PI)
class Parallel extends T.Curve{
  constructor(lat,lon,dir){super();Object.assign(this,{lat,lon,dir})}
  getPoint(t,out=new T.Vector3()){return out.copy(at(this.lat,this.lon+this.dir*180*t,1.003))}
}
const ease=t=>t<.5?4*t**3:1-(-2*t+2)**3/2

export function createGlobe(canvas,labelBox,{onCredit,avoid,words,onClose=()=>{},onMoved=()=>{}}){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2))
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.1,50)
  scene.add(new T.AmbientLight('#ffffff',2.1))
  const sun=new T.DirectionalLight('#fff3dd',1.7);scene.add(sun)

  // Earth surface: vertices carry Web Mercator texture positions, so map tiles drape without reprojecting.
  const pos=[],uv=[],idx=[],LA=120,LO=180
  for(let j=0;j<=LA;j++)for(let i=0;i<=LO;i++){
    const lat=90-180*j/LA,lon=-180+360*i/LO,p=at(lat,lon)
    pos.push(p.x,p.y,p.z);uv.push(i/LO,mercV(lat))
    if(j<LA&&i<LO){const a=j*(LO+1)+i,b=a+LO+1;idx.push(a,b,a+1,b,b+1,a+1)}
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx)
  const N=2048,sheet=document.createElement('canvas');sheet.width=sheet.height=N
  const g=sheet.getContext('2d')
  g.fillStyle='#0d4f80';g.fillRect(0,0,N,N);g.fillStyle='#5f9a63'
  for(const poly of land){g.beginPath();for(const ring of poly){ring.forEach(([x,y],i)=>g[i?'lineTo':'moveTo']((x+180)/360*N,(1-mercV(y))*N));g.closePath()}g.fill('evenodd')}
  const skin=new T.CanvasTexture(sheet);skin.colorSpace=T.SRGBColorSpace;skin.anisotropy=renderer.capabilities.getMaxAnisotropy()
  scene.add(new T.Mesh(geo,new T.MeshLambertMaterial({map:skin})))
  loadImagery()
  async function loadImagery(){
    const tile=(r,c)=>new Promise((ok,no)=>{const m=new Image();m.crossOrigin='anonymous';m.onload=()=>ok([m,r,c]);m.onerror=no;m.src=`${TILES}/tile/3/${r}/${c}`})
    try{
      const all=await Promise.all(Array.from({length:64},(_,i)=>tile(i>>3,i&7)))
      for(const [m,r,c] of all)g.drawImage(m,c*256,r*256)
      skin.needsUpdate=true
      let credit='Esri, Vantor, Earthstar Geographics, and the GIS User Community'
      try{credit=(await (await fetch(TILES+'?f=json')).json()).copyrightText.replace(/^Source:\s*/,'')||credit}catch{}
      onCredit('Powered by Esri · '+words.imagery+': '+credit)
    }catch{onCredit(words.noImagery)}
  }
  // Sharper imagery for close-ups: a patch of level 5 tiles laid just above the surface
  let patch=null,patchId=0
  const mercLat=v=>Math.atan(Math.sinh((v-.5)*2*Math.PI))/R
  function dropPatch(){patchId++;if(patch){scene.remove(patch);patch.geometry.dispose();patch.material.map.dispose();patch.material.dispose();patch=null}}
  async function detail(c){
    dropPatch();const mine=patchId,Z=5,K=2**Z,W=6,H=6
    const c0=Math.round((c.lon+180)/360*K-W/2),r0=clamp(Math.round((1-mercV(c.lat))*K-H/2),0,K-H)
    const cv=document.createElement('canvas');cv.width=W*256;cv.height=H*256;const x=cv.getContext('2d')
    try{await Promise.all(Array.from({length:W*H},(_,i)=>new Promise((ok,no)=>{const m=new Image(),q=i%W,r=Math.floor(i/W);m.crossOrigin='anonymous';m.onload=()=>{x.drawImage(m,q*256,r*256);ok()};m.onerror=no;m.src=`${TILES}/tile/${Z}/${r0+r}/${((c0+q)%K+K)%K}`})))}catch{return}
    if(mine!==patchId)return
    const S=48,ps=[],us=[],ix=[]
    for(let j=0;j<=S;j++)for(let i=0;i<=S;i++){const p=at(mercLat(1-(r0+H*j/S)/K),(c0+W*i/S)/K*360-180,1.0008);ps.push(p.x,p.y,p.z);us.push(i/S,1-j/S);if(j<S&&i<S){const a=j*(S+1)+i,b=a+S+1;ix.push(a,b,a+1,b,b+1,a+1)}}
    const pg=new T.BufferGeometry();pg.setAttribute('position',new T.Float32BufferAttribute(ps,3));pg.setAttribute('normal',new T.Float32BufferAttribute(ps,3));pg.setAttribute('uv',new T.Float32BufferAttribute(us,2));pg.setIndex(ix)
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
    patch=new T.Mesh(pg,new T.MeshLambertMaterial({map}));scene.add(patch)
  }
  // Line thickness follows the zoom, so close lines stay apart in a close-up
  const width={value:.006}
  const lineMat=(color,opacity=1,fat=1)=>{const m=new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,side:fat>1?T.BackSide:0});m.onBeforeCompile=s=>{s.uniforms.uW=width;s.vertexShader='uniform float uW;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\ntransformed+=normal*uW*${fat.toFixed(2)};`)};m.customProgramCacheKey=()=>'line'+fat;return m}
  // Each line has a dark edge, so it shows up over pale desert and ice as well as sea
  const drawLine=(lat,lon,dir,color,opacity)=>[new T.Mesh(new T.TubeGeometry(new Parallel(lat,lon,dir),120,.0001,6),lineMat(color,opacity)),new T.Mesh(new T.TubeGeometry(new Parallel(lat,lon,dir),120,.0001,6),lineMat('#04182b',opacity,1.7))].map(m=>{m.geometry.setDrawRange(0,0);holder.add(m);return m})
  // Soft glow at the edge of the atmosphere
  scene.add(new T.Mesh(new T.SphereGeometry(1.13,64,48),new T.ShaderMaterial({side:T.BackSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'varying vec3 n;varying vec3 v;void main(){n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
    fragmentShader:'varying vec3 n;varying vec3 v;void main(){float f=pow(clamp(-dot(n,v)*1.9,0.,1.),2.6);gl_FragColor=vec4(.42,.78,1.,f*.75);}'})))
  const sky=[];for(let i=0;i<700;i++){const p=at(Math.asin(Math.random()*2-1)/R,Math.random()*360,18);sky.push(p.x,p.y,p.z)}
  const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(sky,3))
  scene.add(new T.Points(sg,new T.PointsMaterial({color:'#fff4d4',size:.05,transparent:true,opacity:.85})))

  // A candy-striped North Pole, and a penguin at the other end
  const st=document.createElement('canvas');st.width=st.height=64;const s=st.getContext('2d')
  s.fillStyle='#fff';s.fillRect(0,0,64,64);s.fillStyle='#d8283f';for(let i=-64;i<128;i+=32){s.beginPath();s.moveTo(i,64);s.lineTo(i+16,64);s.lineTo(i+80,0);s.lineTo(i+64,0);s.fill()}
  const candy=new T.CanvasTexture(st);candy.colorSpace=T.SRGBColorSpace
  const pole=new T.Mesh(new T.CylinderGeometry(.013,.013,.16,16),new T.MeshBasicMaterial({map:candy}));pole.position.y=1.08
  const knob=new T.Mesh(new T.SphereGeometry(.026,16,12),new T.MeshBasicMaterial({color:'#ffd35c'}));knob.position.y=1.17
  scene.add(pole,knob)
  const emoji=(t,size)=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.font='96px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(t,64,70);const m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;const o=new T.Sprite(new T.SpriteMaterial({map:m,depthWrite:false}));o.scale.setScalar(size);return o}
  const penguin=emoji('🐧',.13);penguin.position.y=-1.07;scene.add(penguin)
  const santa=emoji('🎅',.17);santa.visible=false;scene.add(santa)

  let view={lat:22,lon:0,d:3.7},from=null,to=null,moveT=0,moveD=0,moved=null
  let marks=null,sleigh=null,spin=true,motion=true,last=0
  const holder=new T.Group();scene.add(holder)
  const HOME=3.7
  // Flat city dots with an even white edge
  const dots=COLORS.map(col=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.beginPath();x.arc(32,32,26,0,7);x.fillStyle=col;x.fill();x.lineWidth=8;x.strokeStyle='#fff';x.stroke();const m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;return m})

  function size(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h
    // Keep the whole Earth in frame however narrow the space is
    camera.fov=2*Math.atan(Math.tan(19*R)/Math.min(1,camera.aspect))/R;camera.updateProjectionMatrix()}
  new ResizeObserver(size).observe(canvas);size()

  function go(v,ms){onMoved(false);return new Promise(ok=>{
    moved?.();if(!motion||!ms){Object.assign(view,v,{lon:wrap(v.lon)});moved=null;ok();return}
    from={...view};to={...v,lon:view.lon+wrap(v.lon-view.lon)};moveT=0;moveD=ms;moved=ok})}

  // Choose a viewpoint from which both cities face us. Far-apart pairs are seen from nearer the pole.
  function frame(a,b){
    const lon=wrap(a.lon+wrap(b.lon-a.lon)/2),mid=(a.lat+b.lat)/2,sign=mid<0?-1:1
    const pa=at(a.lat,a.lon),pb=at(b.lat,b.lon)
    let best=null
    for(let k=0;k<=85;k++){
      const lat=clamp(mid*.6+sign*k,-85,85),dir=at(lat,lon),m=Math.min(dir.dot(pa),dir.dot(pb))
      if(!best||m>best.m+.001)best={lat,m}
      if(m>.68)break
    }
    return {lat:best.lat,lon,d:HOME}
  }
  function clear(){
    sleigh=null;santa.visible=false;marks=null;close=null;isClose=false;onClose(false,false);dropPatch();labelBox.replaceChildren()
    for(const o of [...holder.children]){holder.remove(o);if(o.isMesh)o.geometry.dispose();o.material.dispose()}
  }
  const wait=(ms,token)=>new Promise(ok=>{token.done=ok;token.timer=setTimeout(ok,motion?ms:0)})
  let token={},close=null,isClose=false
  // Close or far-apart pairs get a second look: fly in to the winner, where both lines pass side by side
  function toggleClose(){if(!close)return;isClose=!isClose;onClose(true,isClose);go(isClose?close:frame(marks[0].c,marks[1].c),1400)}
  async function reveal(a,b,win){
    clear();spin=false;token={};const mine=token
    await go(frame(a,b),1300);if(mine!==token)return
    marks=[a,b].map((c,i)=>{
      const col=COLORS[i],tubes=[1,-1].flatMap(dir=>drawLine(c.lat,c.lon,dir,col))
      const pin=new T.Sprite(new T.SpriteMaterial({map:dots[i],depthTest:false}));pin.renderOrder=2
      pin.position.copy(at(c.lat,c.lon,1.003));pin.visible=false;holder.add(pin)
      const label=document.createElement('div');label.className='pin';label.hidden=true
      const tag=document.createElement('b');tag.textContent='AB'[i];tag.style.background=col
      const note=document.createElement('span');label.append(tag,` ${c.name} ${words.pin(c.lat)}`,note);labelBox.append(label)
      return {c,tubes,pin,label,note,line:c.lat,grow:0,on:false,above:c.lat>=(i?a:b).lat}
    })
    for(const m of marks){m.on=true;m.label.hidden=false;if(!motion)m.grow=1;await wait(750,mine);if(mine!==token)return}
    marks[win].label.classList.add('win')
    sleigh={c:marks[win].c,t:0};santa.visible=motion
    // Opposite hemispheres: reflect the other city's line across the equator so the two can be compared
    const W=marks[win],L=marks[1-win]
    if(a.lat*b.lat<0){
      L.line=-L.c.lat
      for(const dir of [1,-1])L.tubes.push(...drawLine(L.line,L.c.lon,dir,COLORS[1-win],.6))
      L.grow=motion?0:1
    }
    await wait(a.lat*b.lat<0?1100:350,mine);if(mine!==token)return
    const gap=Math.abs(W.c.lat-L.line),far=Math.abs(wrap(a.lon-b.lon))
    if(gap<6||(far>120&&gap<9)){
      close={lat:clamp((W.c.lat+L.line)/2,-80,80),lon:W.c.lon,d:clamp(1+gap*R/.1,1.42,2.4)}
      detail(W.c);await wait(700,mine);if(mine!==token)return
      toggleClose()
    }
  }
  function skip(){if(moved)moveT=moveD;clearTimeout(token.timer);token.done?.();marks?.forEach(m=>m.grow=1)}

  function tick(now){
    requestAnimationFrame(tick)
    const dt=Math.min(60,now-last);last=now
    if(moved){moveT+=dt;const k=ease(Math.min(1,moveT/moveD));for(const q of ['lat','lon','d'])view[q]=from[q]+(to[q]-from[q])*k
      if(moveT>=moveD){view.lon=wrap(view.lon);const f=moved;moved=null;f()}}
    else if(spin&&motion&&!pointers.size)view.lon=wrap(view.lon+dt*.006)
    // Size lines and pins in screen pixels, a little larger on big screens
    const H=canvas.clientHeight||1,px=2*(view.d-1)*Math.tan(camera.fov*R/2)/H,big=Math.min(1,H/650)
    width.value=(1.3+.9*big)*px
    camera.position.copy(at(view.lat,view.lon,view.d));camera.lookAt(0,.05,0)
    sun.position.copy(at(clamp(view.lat+25,-89,89),view.lon-30,5))
    if(marks){
      const boxes=avoid.filter(e=>e.offsetWidth).map(e=>[e.offsetLeft,e.offsetTop,e.offsetLeft+e.offsetWidth,e.offsetTop+e.offsetHeight])
      for(const m of marks){
        if(m.on&&m.grow<1)m.grow=Math.min(1,m.grow+dt/1100)
        for(const t of m.tubes)t.geometry.setDrawRange(0,Math.floor(m.grow*120)*36)
        m.pin.scale.setScalar((16+8*big)*px);m.pin.visible=m.on&&m.pin.position.dot(camera.position)>1.003
        const w=canvas.clientWidth,h=canvas.clientHeight
        // Label the city, or in a close-up the city's line if the city itself is out of view
        const onScreen=q=>{const seen=q.dot(camera.position)>1.0;q.project(camera);return seen&&Math.abs(q.x)<1&&Math.abs(q.y)<1}
        let p=at(m.c.lat,m.c.lon,1.003),seen=onScreen(p),above=m.above
        const flip=!seen&&isClose&&m.line!==m.c.lat;if(flip!==!!m.flip){m.flip=flip;m.note.textContent=flip?` (${words.mirrored})`:''}
        if(!seen&&isClose){p=at(m.line,view.lon,1.003);seen=onScreen(p);above=m.line>marks.find(o=>o!==m).line}
        m.label.style.visibility=seen?'visible':'hidden'
        if(seen){const half=m.label.offsetWidth/2,y=clamp((1-p.y)/2*h+(above?-42:14),3,h-31);let x=clamp((p.x+1)/2*w,half+4,w-half-4)
          // Slide clear of the buttons
          for(const [l,t,r,b] of boxes)if(y<b+4&&y+30>t-4&&x-half<r+4&&x+half>l-4)x=l>w/2?l-half-6:r+half+6
          m.label.style.transform=`translate(${x-half}px,${y}px)`}
      }
      if(sleigh&&motion){sleigh.t+=dt*.028;santa.position.copy(at(sleigh.c.lat,sleigh.c.lon+sleigh.t,1.09));santa.scale.setScalar(.17*Math.min(1,view.d/3.7))}
    }
    renderer.render(scene,camera)
  }

  // Drag, pinch, wheel, keyboard and buttons all steer the same view
  const pointers=new Map();let pinch=0
  const stop=()=>{if(moved){const f=moved;moved=null;f()}}
  const turn=(x,y)=>{stop();onMoved(true);view.lon=wrap(view.lon+x);view.lat=clamp(view.lat+y,-88,88)}
  const zoom=f=>{stop();onMoved(true);view.d=clamp(1+(view.d-1)*f,1.4,5)}
  canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);pinch=0})
  canvas.addEventListener('pointermove',e=>{
    const p=pointers.get(e.pointerId);if(!p)return
    if(pointers.size===1){const k=.2*(view.d-1)/2.5*420/Math.min(canvas.clientWidth,canvas.clientHeight);turn((p[0]-e.clientX)*k,(e.clientY-p[1])*k)}
    pointers.set(e.pointerId,[e.clientX,e.clientY])
    if(pointers.size===2){const [a,b]=[...pointers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)zoom(pinch/d);pinch=d}
  })
  for(const t of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(t,e=>{pointers.delete(e.pointerId);pinch=0})
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY,-60,60)*.003))},{passive:false})
  canvas.addEventListener('keydown',e=>{const k={ArrowLeft:()=>turn(-8,0),ArrowRight:()=>turn(8,0),ArrowUp:()=>turn(0,8),ArrowDown:()=>turn(0,-8),'+':()=>zoom(.8),'=':()=>zoom(.8),'-':()=>zoom(1.25)}[e.key];if(k){k();e.preventDefault()}})
  requestAnimationFrame(tick)
  return {reveal,skip,zoom,turn,
    // Opening: spin in from deep space to the resting view
    intro(ms){stop();if(!motion)return;Object.assign(view,{lat:55,lon:-210,d:15});from={...view};to={lat:22,lon:0,d:HOME};moveT=0;moveD=ms;moved=()=>{}},
    toggleClose,recentre(){go(isClose?close:marks?frame(marks[0].c,marks[1].c):{lat:22,lon:view.lon,d:HOME},600)},
    idle(south){token={};clear();spin=true;go({lat:south?-22:22,lon:view.lon,d:HOME},700)},
    setMotion(on){motion=on;if(!on){skip();santa.visible=false}else if(sleigh)santa.visible=true}}
}
