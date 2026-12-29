import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import './style.css';

const $=id=>document.getElementById(id);
const catalog=[
 {id:'motors',name:'Моторы 2207',meta:'4 × 1750 KV · 31 г',icon:'◉',desc:'Четыре бесколлекторных мотора. Устанавливаются на лучи рамы.',slots:['motor-0','motor-1','motor-2','motor-3']},
 {id:'esc',name:'Регулятор 4-в-1',meta:'45 A · 14 г',icon:'▦',desc:'Силовая плата управляет оборотами каждого мотора.',slots:['esc']},
 {id:'fc',name:'Полётный контроллер',meta:'F7 · 8 г',icon:'▣',desc:'Мозг квадрокоптера: гироскоп, управление и обработка команд.',slots:['fc']},
 {id:'battery',name:'Аккумулятор 6S',meta:'1300 mAh · 22,2 В',icon:'▰',desc:'Источник энергии. Масса и напряжение батареи повлияют на поведение аппарата.',slots:['battery']},
 {id:'receiver',name:'Приёмник ELRS',meta:'2.4 GHz · 2 г',icon:'⌁',desc:'Принимает команды с аппаратуры пилота по ExpressLRS.',slots:['receiver']},
 {id:'props',name:'Пропеллеры 5×3',meta:'3 лопасти · 4 × 4,5 г',icon:'✣',desc:'Четыре пропеллера преобразуют вращение моторов в тягу.',slots:['prop-0','prop-1','prop-2','prop-3']}
];
const installed=new Set(['frame']);let selected=null,scene,camera,renderer,controls,drone,raycaster,pointer,targets=[],rings=[],preview=null,toastTimer=0;
const motorPos=[[-1.28,-1.28],[1.28,-1.28],[-1.28,1.28],[1.28,1.28]];
function surfaceTexture(base,lines=false){const c=document.createElement('canvas');c.width=256;c.height=256;const x=c.getContext('2d');x.fillStyle=base;x.fillRect(0,0,256,256);let seed=17;for(let i=0;i<7000;i++){seed=(seed*1664525+1013904223)>>>0;const px=(seed>>>8)%256;seed=(seed*1664525+1013904223)>>>0;const py=(seed>>>8)%256;const v=seed%70;x.fillStyle='rgba('+v+','+v+','+v+',.12)';x.fillRect(px,py,1+(seed%3),1+(seed%3));}if(lines){x.strokeStyle='rgba(200,220,220,.18)';for(let i=0;i<256;i+=12){x.beginPath();x.moveTo(i,0);x.lineTo(i,256);x.stroke();}}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}
const texConcrete=surfaceTexture('#777b78'),texCarbon=surfaceTexture('#20272b',true),texFloor=surfaceTexture('#4b5352');
const M={
 carbon:new THREE.MeshStandardMaterial({color:'#343c40',map:texCarbon,metalness:.72,roughness:.36}),edge:material('#64747a',.72,.27),dark:material('#11191d',.5,.4),metal:material('#a7b1b2',.9,.2),
 teal:material('#16cbb5',.48,.28),green:material('#1e6158',.5,.36),gold:material('#c89a4e',.58,.3),rubber:material('#111719',.05,.8),
 wall:new THREE.MeshStandardMaterial({color:'#777b78',map:texConcrete,roughness:.94}),wall2:material('#1a282d',.35,.7),floor:new THREE.MeshStandardMaterial({color:'#59615f',map:texFloor,roughness:.9}),glass:new THREE.MeshStandardMaterial({color:'#3c8790',metalness:.15,roughness:.2,transparent:true,opacity:.38})
};
function material(c,m=0.25,r=.5){return new THREE.MeshStandardMaterial({color:c,metalness:m,roughness:r});}
function mesh(parent,geo,mat,pos=[0,0,0],rot=[0,0,0]){const o=new THREE.Mesh(geo,mat);o.position.set(...pos);o.rotation.set(...rot);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
function box(parent,w,h,d,mat,pos,rot){return mesh(parent,new THREE.BoxGeometry(w,h,d),mat,pos,rot);}
function cylinder(parent,r1,r2,h,mat,pos,segments=24,rot=[0,0,0]){return mesh(parent,new THREE.CylinderGeometry(r1,r2,h,segments),mat,pos,rot);}
function roundedBox(parent,w,h,d,r,mat,pos){return mesh(parent,new RoundedBoxGeometry(w,h,d,4,r),mat,pos);}
function beam(parent,a,b,r,mat,radial=10){const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),dir=end.clone().sub(start);const o=mesh(parent,new THREE.CylinderGeometry(r*.78,r,dir.length(),radial),mat,start.clone().add(end).multiplyScalar(.5).toArray());o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());return o;}
function addTextPanel(parent,pos,w,h,label){box(parent,w,h,.035,M.dark,pos);box(parent,w-.08,.018,.012,M.teal,[pos[0],pos[1]+h*.32,pos[2]+.025]);}
function buildRoom(){
 scene.background=new THREE.Color('#10191d');scene.fog=new THREE.Fog('#10191d',16,33);
 // industrial concrete floor and wall shell
 box(scene,22,.28,20,M.floor,[0,-.18,0]);
 const grid=new THREE.GridHelper(22,44,0x596a6b,0x465456);grid.position.y=-.025;scene.add(grid);
 box(scene,22,7,.28,M.wall,[0,3.3,-7.8]);box(scene,.28,7,16,M.wall2,[-10.8,3.3,0]);box(scene,.28,7,16,M.wall2,[10.8,3.3,0]);
 // Open ceiling: keep the workshop roofless so the camera can orbit freely.
 // wall panels and upper girders
 for(let x=-9;x<=9;x+=3){box(scene,.12,6.8,.12,M.edge,[x,3.25,-7.6]);}
 // long workshop windows on rear wall
 for(let x=-7.4;x<=4.6;x+=4){
   box(scene,3.1,1.75,.12,M.edge,[x,4.35,-7.58]);
   box(scene,2.88,1.53,.04,M.glass,[x,4.35,-7.49]);
   box(scene,.055,1.5,.05,M.metal,[x,4.35,-7.44]);box(scene,2.85,.055,.05,M.metal,[x,4.35,-7.44]);
 }
 // rear work-zone sign
 box(scene,3.6,.65,.14,M.dark,[0,6.1,-7.55]);box(scene,2.7,.035,.03,M.teal,[0,6.1,-7.45]);
 // industrial lamps
 for(let x of [-6,-2,2,6]){box(scene,1.7,.12,.48,M.metal,[x,6.3,-1]);const light=new THREE.PointLight(0xc8f4ed,38,10,2);light.position.set(x,5.9,-1);scene.add(light);box(scene,1.45,.035,.32,material('#d5fff4',.1,.22),[x,6.22,-1]);}
 // tool cabinets
 for(let x of [-8.7,8.7]){box(scene,1.25,2.2,1.1,M.dark,[x,1.1,-4.9]);for(let y of [.5,1.05,1.6]){box(scene,1.08,.035,.025,M.edge,[x,y,-4.32]);cylinder(scene,.035,.035,.08,M.teal,[x+.38,y+.12,-4.28],12,[Math.PI/2,0,0]);}}
 // shelves on rear wall with visible components
 buildShelf(-7.3,-5.7);buildShelf(7.25,-5.7);
 // workshop table, legs, drawer units
 box(scene,6.2,.18,3.5,M.edge,[0,1.18,0]);box(scene,6.05,.07,3.35,M.dark,[0,1.29,0]);
 for(let x of [-2.7,2.7])for(let z of [-1.4,1.4])box(scene,.14,1.15,.14,M.dark,[x,.58,z]);
 for(let x of [-1.8,-.6,.6,1.8]){box(scene,.75,.22,.025,M.edge,[x,.8,1.78]);cylinder(scene,.04,.04,.05,M.metal,[x,.81,1.82],12,[Math.PI/2,0,0]);}
 // anti-static mat
 box(scene,4.9,.025,2.45,material('#173b3b',.05,.9),[0,1.4,0]);
 // soldering station and tool rack
 box(scene,.95,.52,.65,M.dark,[-2.25,1.58,-.8]);box(scene,.72,.035,.45,M.green,[-2.25,1.86,-.8]);
 cylinder(scene,.12,.12,.12,M.gold,[-2.25,1.95,-.8]);
 // soldering iron stand
 cylinder(scene,.17,.2,.08,M.edge,[2.25,1.46,-.85]);cylinder(scene,.025,.025,.8,M.metal,[2.25,1.85,-.85],12,[0,0,-.35]);
 // parts trays
 for(let i=0;i<4;i++){box(scene,.65,.08,.52,M.dark,[-2.3+i*1.52,1.48,1.03]);for(let j=0;j<4;j++)cylinder(scene,.045,.045,.035,i%2?M.gold:M.metal,[-2.52+i*1.52+(j%2)*.22,1.55, .91+Math.floor(j/2)*.2],12);}
 // floor markings
 for(let x=-4;x<=4;x+=2)box(scene,.035,.008,1.2,M.gold,[x,.002,-3.4]);
}
function buildShelf(x,z){
 box(scene,2.15,2.7,.85,M.dark,[x,1.55,z]);
 for(let y of [.35,1.2,2.05]){box(scene,2.2,.08,1,M.edge,[x,y,z]);for(let dx of [-.95,.95])box(scene,.08,.82,.85,M.edge,[x+dx,y+.4,z]);}
 // visible component silhouettes on shelves
 for(let i=0;i<3;i++){cylinder(scene,.2,.2,.12,M.metal,[x-.65+i*.62,.53,z-.12]);cylinder(scene,.09,.09,.08,M.dark,[x-.65+i*.62,.64,z-.12]);}
 box(scene,.48,.12,.4,M.gold,[x-.5,1.35,z-.12]);box(scene,.4,.12,.4,M.green,[x+.35,1.35,z-.12]);
 for(let i=0;i<4;i++)box(scene,.14,.08,.14,M.edge,[x-.65+i*.42,2.2,z-.12]);
}
function addSocket(id,pos,radius=.36){
 const hit=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,.24,28),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));hit.position.set(...pos);hit.userData.slot=id;drone.add(hit);targets.push(hit);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(radius*.76,.018,8,40),new THREE.MeshBasicMaterial({color:0x28f0d0,transparent:true,opacity:.025}));ring.rotation.x=Math.PI/2;ring.position.set(pos[0],pos[1]+.13,pos[2]);drone.add(ring);rings.push({id,ring});
}
function buildDrone(){
 drone=new THREE.Group();scene.add(drone);
 // X carbon frame: laminated arms and center plates
 // Individually shaped carbon-fibre arms with tapered motor ends.
 motorPos.forEach(([x,z])=>beam(drone,[0,1.66,0],[x*.91,1.66,z*.91],.115,M.carbon,8));
 roundedBox(drone,.92,.13,.82,.13,M.edge,[0,1.72,0]);roundedBox(drone,.68,.075,.62,.1,M.dark,[0,1.82,0]);
 for(let x of [-.26,.26])for(let z of [-.26,.26])cylinder(drone,.035,.035,.24,M.metal,[x,1.94,z]);
 motorPos.forEach((p,i)=>{
   const [x,z]=p;cylinder(drone,.34,.31,.12,M.edge,[x,1.73,z]);cylinder(drone,.25,.25,.045,M.dark,[x,1.81,z]);
   for(let j=0;j<4;j++){const a=j*Math.PI/2;cylinder(drone,.025,.025,.03,M.metal,[x+Math.cos(a)*.2,1.81,z+Math.sin(a)*.2],12);}
   addSocket('motor-'+i,[x,1.9,z],.4);
 });
 addSocket('esc',[0,2.03,0],.49);addSocket('fc',[0,2.25,0],.49);
 addSocket('battery',[0,2.68,-.08],.61);addSocket('receiver',[.66,2.23,.1],.32);
 motorPos.forEach((p,i)=>addSocket('prop-'+i,[p[0],2.22,p[1]],.49));
 // carbon arm chamfer-like braces and visible frame hardware
 for(let x of [-.3,.3])for(let z of [-.3,.3])cylinder(drone,.028,.028,.07,M.gold,[x,1.84,z],12);
}
function makeMotor(i){
 const g=new THREE.Group(),[x,z]=motorPos[i];g.position.set(x,1.9,z);
 cylinder(g,.245,.225,.19,M.metal,[0,.09,0],40);cylinder(g,.205,.205,.055,M.dark,[0,.205,0],40);
 cylinder(g,.145,.145,.065,M.teal,[0,.26,0],32);cylinder(g,.07,.07,.045,M.gold,[0,.315,0],24);
 cylinder(g,.035,.035,.12,M.metal,[0,.39,0],20);
 for(let k=0;k<12;k++){const a=k*Math.PI/6;box(g,.025,.018,.065,M.dark,[Math.cos(a)*.17,.09,Math.sin(a)*.17],[0,-a,0]);}
 return g;
}
function makeEsc(){
 const g=new THREE.Group();g.position.set(0,2.03,0);roundedBox(g,.7,.07,.66,.07,M.dark,[0,0,0]);roundedBox(g,.58,.035,.54,.045,M.green,[0,.05,0]);
 for(let i=0;i<8;i++)box(g,.09,.045,.075,M.metal,[-.22+(i%4)*.145,.09,-.17+Math.floor(i/4)*.32]);
 box(g,.18,.065,.13,M.gold,[0,.1,0]);return g;
}
function makeFC(){
 const g=new THREE.Group();g.position.set(0,2.25,0);roundedBox(g,.6,.055,.55,.06,M.green,[0,0,0]);roundedBox(g,.2,.075,.19,.035,M.dark,[0,.06,0]);box(g,.13,.02,.12,M.gold,[.16,.065,-.13]);
 for(let x of [-.24,.24])for(let z of [-.2,.2])cylinder(g,.035,.035,.07,M.metal,[x,.035,z],12);return g;
}
function makeBattery(){
 const g=new THREE.Group();g.position.set(0,2.69,-.08);roundedBox(g,.62,.34,1.12,.11,M.gold,[0,0,0]);roundedBox(g,.64,.04,1.15,.04,M.dark,[0,.18,0]);
 for(let i=0;i<3;i++)box(g,.5,.015,.025,M.metal,[0,.205,-.32+i*.32]);
 const cable=mesh(g,new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(.2,.08,-.5),new THREE.Vector3(.42,.12,-.64),new THREE.Vector3(.42,.03,-.8)]),16,.025,8,false),material('#d44a3f',.1,.45));return g;
}
function makeReceiver(){
 const g=new THREE.Group();g.position.set(.66,2.23,.1);box(g,.3,.08,.22,M.dark,[0,0,0]);box(g,.19,.025,.14,M.green,[0,.055,0]);
 cylinder(g,.012,.012,.62,M.metal,[.12,.34,0],8,[0,0,-.18]);cylinder(g,.025,.025,.05,M.gold,[.17,.65,0],12);return g;
}
function propellerBlade(){const sh=new THREE.Shape();sh.moveTo(.07,-.04);sh.quadraticCurveTo(.28,-.13,.53,-.075);sh.quadraticCurveTo(.62,-.015,.48,.045);sh.quadraticCurveTo(.25,.105,.07,.04);sh.closePath();return sh;}
function makeProp(i){
 const g=new THREE.Group(),[x,z]=motorPos[i];g.position.set(x,2.23,z);const bladeMat=M.teal.clone();bladeMat.side=THREE.DoubleSide;cylinder(g,.12,.12,.045,M.teal,[0,0,0],28);
 for(let b=0;b<3;b++){const a=b*Math.PI*2/3;const blade=mesh(g,new THREE.ShapeGeometry(propellerBlade()),bladeMat,[0,.025,0]);blade.rotation.set(-Math.PI/2,0,a);blade.scale.setScalar(1.76);}
 return g;
}
function showToast(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),1900);}
const requires={fc:['esc'],receiver:['fc'],battery:['esc','fc'],'prop-0':['motor-0'],'prop-1':['motor-1'],'prop-2':['motor-2'],'prop-3':['motor-3']};
const slotNames={esc:'регулятор',fc:'полётный контроллер','motor-0':'мотор на этот луч','motor-1':'мотор на этот луч','motor-2':'мотор на этот луч','motor-3':'мотор на этот луч'};
const missing=id=>(requires[id]||[]).find(s=>!installed.has(s));
const fits=id=>!!selected&&catalog.find(p=>p.id===selected).slots.includes(id)&&!installed.has(id);
function choose(id){
 const p=catalog.find(x=>x.id===id);if(!p)return;
 if(p.slots.every(s=>installed.has(s))){showToast('Этот комплект уже установлен');return;}
 selected=id;renderInventory();updateHud();
 const remaining=p.slots.filter(s=>!installed.has(s)).length;
 $('interaction').textContent='УСТАНОВИ '+p.name.toUpperCase()+' · '+remaining+' ШТ.';
 $('missionText').textContent=p.desc;
 // A hovering ghost part signals that the player has picked it up.
 if(preview)scene.remove(preview);preview=makePreview(id);preview.position.set(3,2.3,.6);scene.add(preview);
}
function makePreview(id){
 const g=new THREE.Group();
 if(id==='motors')g.add(makeMotor(0));else if(id==='esc')g.add(makeEsc());else if(id==='fc')g.add(makeFC());else if(id==='battery')g.add(makeBattery());else if(id==='receiver')g.add(makeReceiver());else if(id==='props')g.add(makeProp(0));
 if(g.children[0])g.children[0].position.set(0,0,0);g.scale.setScalar(id==='props'?.6:id==='motors'?1.25:1);g.add(new THREE.Mesh(new THREE.SphereGeometry(id==='props'?1.2:.65),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false})));return g;
}
function install(id){
 if(!selected)return;const p=catalog.find(x=>x.id===selected);if(!p||!p.slots.includes(id)||installed.has(id))return;
 const need=missing(id);if(need){showToast('Сначала установи: '+slotNames[need]);return;}
 installed.add(id);
 if(id.startsWith('motor-'))drone.add(makeMotor(Number(id.split('-')[1])));
 else if(id==='esc')drone.add(makeEsc());else if(id==='fc')drone.add(makeFC());else if(id==='battery')drone.add(makeBattery());else if(id==='receiver')drone.add(makeReceiver());else if(id.startsWith('prop-'))drone.add(makeProp(Number(id.split('-')[1])));
 const remain=p.slots.filter(s=>!installed.has(s));
 if(!remain.length){selected=null;if(preview){scene.remove(preview);preview=null;}showToast('Компонент установлен');$('interaction').textContent='ВЫБЕРИ СЛЕДУЮЩУЮ ДЕТАЛЬ';}
 else showToast('Установлено · осталось '+remain.length);
 renderInventory();updateHud();
 if(installed.size===13){$('missionTitle').textContent='Сборка завершена!';$('missionText').textContent='Проверь аппарат и приготовься к первому полёту.';$('interaction').textContent='АППАРАТ СОБРАН · ПЕРВЫЙ ЭТАП ПРОЙДЕН';$('flightOverlay').classList.add('show');}
}
function renderInventory(){
 $('partsList').innerHTML=catalog.map(p=>{const n=p.slots.filter(s=>installed.has(s)).length,done=n===p.slots.length;return '<button class="part-card '+(selected===p.id?'active ':'')+(done?'installed':'')+'" data-id="'+p.id+'"><span class="part-icon">'+p.icon+'</span><span class="part-copy"><b>'+p.name+'</b><small>'+p.meta+'</small></span><span class="part-state">'+(done?'✓':n+'/'+p.slots.length)+'</span></button>';}).join('');
 document.querySelectorAll('[data-id]').forEach(b=>b.addEventListener('click',()=>choose(b.dataset.id)));
 $('partsCount').textContent=(installed.size-1)+' / 12 УСТАНОВЛЕНО';
}
function updateHud(){
 const total=installed.size,mass=42+(['motor-0','motor-1','motor-2','motor-3'].filter(s=>installed.has(s)).length*31)+(installed.has('esc')?14:0)+(installed.has('fc')?8:0)+(installed.has('battery')?180:0)+(installed.has('receiver')?2:0)+(['prop-0','prop-1','prop-2','prop-3'].filter(s=>installed.has(s)).length*4.5);
 $('progressText').textContent=total+' / 13';$('progressBar').style.width=(total/13*100)+'%';$('massValue').textContent=Math.round(mass)+' г';$('batteryValue').textContent=installed.has('battery')?'6S · 22,2 В':'—';
 rings.forEach(({id,ring})=>{const valid=fits(id)&&!missing(id);ring.material.opacity=valid?.95:.025;ring.scale.setScalar(valid?1.18:1);});
}
function onPick(e){
 const r=renderer.domElement.getBoundingClientRect();pointer.x=((e.clientX-r.left)/r.width)*2-1;pointer.y=-((e.clientY-r.top)/r.height)*2+1;raycaster.setFromCamera(pointer,camera);
 const hits=raycaster.intersectObjects(targets,false);const free=hits.map(h=>h.object.userData.slot).filter(fits);if(free.length)install(free.find(s=>!missing(s))||free[0]);
}
function init(){
 const host=$('world');scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(48,1,.1,80);camera.position.set(8.7,7.2,10.5);
 renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;host.appendChild(renderer.domElement);
 controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,1.35,0);controls.enableDamping=true;controls.dampingFactor=.065;controls.enablePan=false;controls.screenSpacePanning=false;controls.minDistance=3.2;controls.maxDistance=7.4;controls.maxPolarAngle=1.34;controls.minPolarAngle=.62;controls.update();
 scene.add(new THREE.HemisphereLight(0xc8e7e4,0x253137,1.7));const key=new THREE.DirectionalLight(0xffe6c6,3.1);key.position.set(-5,10,6);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.camera.left=-12;key.shadow.camera.right=12;key.shadow.camera.top=12;key.shadow.camera.bottom=-12;scene.add(key);
 const fill=new THREE.PointLight(0x20d6bd,26,18);fill.position.set(3,4,1);scene.add(fill);buildRoom();buildDrone();
 raycaster=new THREE.Raycaster();pointer=new THREE.Vector2();let down=null,start=null;
 renderer.domElement.addEventListener('pointerdown',e=>{down=start={x:e.clientX,y:e.clientY};const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);raycaster.setFromCamera(pointer,camera);if(preview&&raycaster.intersectObject(preview,true).length)controls.enabled=false;});
 renderer.domElement.addEventListener('pointermove',e=>{if(!down||!preview||controls.enabled)return;preview.rotation.y+=(e.clientX-down.x)*.012;preview.rotation.x+=(e.clientY-down.y)*.009;down={x:e.clientX,y:e.clientY};});
 renderer.domElement.addEventListener('pointerup',e=>{if(!down)return;const moved=Math.hypot(e.clientX-start.x,e.clientY-start.y);down=null;controls.enabled=true;if(moved<8)onPick(e);});
 renderer.domElement.addEventListener('pointercancel',()=>{down=null;controls.enabled=true;});
 window.addEventListener('resize',resize);resize();animate();
}
function resize(){const w=window.innerWidth,h=window.innerHeight;camera.aspect=w/h;camera.fov=w<h?Math.min(75,2*Math.atan(Math.tan(24*Math.PI/180)*h/w)*180/Math.PI):48;camera.updateProjectionMatrix();renderer.setSize(w,h);}
function animate(){requestAnimationFrame(animate);controls.update();if(preview){preview.position.y=2.3+Math.sin(performance.now()*.0025)*.035;}renderer.render(scene,camera);}
$('resetBtn').addEventListener('click',()=>location.reload());
$('closeFlight').addEventListener('click',()=>$('flightOverlay').classList.remove('show'));
init();renderInventory();updateHud();