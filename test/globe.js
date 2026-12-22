// Globe model 1.0: a true 3D Earth with latitude rings, pins and a sleigh.
import * as T from './vendor/three.js'
import land from './land.js'
const R=Math.PI/180, TILES='https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer'
export const COLORS=['#ff7b8c','#52ffcf']
export const wrap=x=>((x%360+540)%360)-180
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const at=(lat,lon,r=1)=>new T.Vector3(r*Math.cos(lat*R)*Math.sin(lon*R),r*Math.sin(lat*R),r*Math.cos(lat*R)*Math.cos(lon*R))
const mercV=lat=>.5+Math.asinh(Math.tan(clamp(lat,-85.05,85.05)*R))/(2*Math.PI)
class Parallel extends T.Curve{
  constructor(lat,lon,dir){super();Object.assign(this,{lat,lon,dir})}
  getPoint(t,out=new T.Vector3()){return out.copy(at(this.lat,this.lon+this.dir*180*t,1.008))}
}
const ease=t=>t<.5?4*t**3:1-(-2*t+2)**3/2

export function createGlobe(canvas,labelBox,{onCredit}){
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
      onCredit('Powered by Esri · Imagery: '+credit)
    }catch{onCredit('Imagery unavailable. Showing Natural Earth coastlines.')}
  }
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
  const emoji=(t,size)=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.font='96px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(t,64,70);const m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;const o=new T.Sprite(new T.SpriteMaterial({map:m}));o.scale.setScalar(size);return o}
  const penguin=emoji('🐧',.13);penguin.position.y=-1.07;scene.add(penguin)
  const santa=emoji('🎅',.17);santa.visible=false;scene.add(santa)

  let view={lat:22,lon:0,d:3.7},from=null,to=null,moveT=0,moveD=0,moved=null
  let marks=null,sleigh=null,spin=true,motion=true,last=0
  const holder=new T.Group();scene.add(holder)
  const HOME=3.7

  function size(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h
    // Keep the whole Earth in frame however narrow the space is
    camera.fov=2*Math.atan(Math.tan(19*R)/Math.min(1,camera.aspect))/R;camera.updateProjectionMatrix()}
  new ResizeObserver(size).observe(canvas);size()

  function go(v,ms){return new Promise(ok=>{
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
    sleigh=null;santa.visible=false;marks=null;labelBox.replaceChildren()
    for(const o of [...holder.children]){holder.remove(o);o.geometry.dispose();o.material.dispose()}
  }
  const wait=(ms,token)=>new Promise(ok=>{token.done=ok;token.timer=setTimeout(ok,motion?ms:0)})
  let token={}
  async function reveal(a,b,win){
    clear();spin=false;token={};const mine=token
    await go(frame(a,b),1300);if(mine!==token)return
    marks=[a,b].map((c,i)=>{
      const col=COLORS[i],tubes=[1,-1].map(dir=>{const m=new T.Mesh(new T.TubeGeometry(new Parallel(c.lat,c.lon,dir),120,.0062,6),new T.MeshBasicMaterial({color:col}));m.geometry.setDrawRange(0,0);holder.add(m);return m})
      const ring=new T.Mesh(new T.SphereGeometry(.03,20,14),new T.MeshBasicMaterial({color:'#ffffff',side:T.BackSide})),pin=new T.Mesh(new T.SphereGeometry(.024,20,14),new T.MeshBasicMaterial({color:col}))
      ring.position.copy(at(c.lat,c.lon,1.012));pin.position.copy(ring.position);ring.visible=pin.visible=false;holder.add(ring,pin)
      const label=document.createElement('div');label.className='pin';label.hidden=true
      const tag=document.createElement('b');tag.textContent='AB'[i];tag.style.background=col
      label.append(tag,` ${c.name} ${Math.abs(c.lat).toFixed(1)}°${c.lat<0?'S':'N'}`);labelBox.append(label)
      return {c,tubes,ring,pin,label,grow:0,on:false,above:c.lat>=(i?a:b).lat}
    })
    for(const m of marks){m.on=true;m.ring.visible=m.pin.visible=true;m.label.hidden=false;if(!motion)m.grow=1;await wait(750,mine);if(mine!==token)return}
    marks[win].label.classList.add('win')
    sleigh={c:marks[win].c,t:0};santa.visible=motion
    await wait(350,mine)
  }
  function skip(){if(moved)moveT=moveD;clearTimeout(token.timer);token.done?.();marks?.forEach(m=>m.grow=1)}

  function tick(now){
    requestAnimationFrame(tick)
    const dt=Math.min(60,now-last);last=now
    if(moved){moveT+=dt;const k=ease(Math.min(1,moveT/moveD));for(const q of ['lat','lon','d'])view[q]=from[q]+(to[q]-from[q])*k
      if(moveT>=moveD){view.lon=wrap(view.lon);const f=moved;moved=null;f()}}
    else if(spin&&motion&&!pointers.size)view.lon=wrap(view.lon+dt*.006)
    camera.position.copy(at(view.lat,view.lon,view.d));camera.lookAt(0,.05,0)
    sun.position.copy(at(clamp(view.lat+25,-89,89),view.lon-30,5))
    if(marks){
      for(const m of marks){
        if(m.on&&m.grow<1)m.grow=Math.min(1,m.grow+dt/1100)
        for(const t of m.tubes)t.geometry.setDrawRange(0,Math.floor(m.grow*120)*36)
        const w=canvas.clientWidth,h=canvas.clientHeight,p=at(m.c.lat,m.c.lon,1.02),seen=p.dot(camera.position)>1.02
        m.label.style.visibility=seen?'visible':'hidden'
        if(seen){p.project(camera);const half=m.label.offsetWidth/2,x=clamp((p.x+1)/2*w,half+4,w-half-4),y=(1-p.y)/2*h
          m.label.style.transform=`translate(${x-half}px,${m.above?y-40:y+14}px)`}
      }
      if(sleigh&&motion){sleigh.t+=dt*.028;santa.position.copy(at(sleigh.c.lat,sleigh.c.lon+sleigh.t,1.09))}
    }
    renderer.render(scene,camera)
  }

  // Drag, pinch, wheel, keyboard and buttons all steer the same view
  const pointers=new Map();let pinch=0
  const stop=()=>{if(moved){const f=moved;moved=null;f()}}
  const turn=(x,y)=>{stop();view.lon=wrap(view.lon+x);view.lat=clamp(view.lat+y,-88,88)}
  const zoom=f=>{stop();view.d=clamp(1+(view.d-1)*f,1.6,5)}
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
    recentre(){go(marks?frame(marks[0].c,marks[1].c):{lat:22,lon:view.lon,d:HOME},600)},
    idle(south){token={};clear();spin=true;go({lat:south?-22:22,lon:view.lon,d:HOME},700)},
    setMotion(on){motion=on;if(!on){skip();santa.visible=false}else if(sleigh)santa.visible=true}}
}
