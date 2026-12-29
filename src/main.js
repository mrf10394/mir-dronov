import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';

const catalog = [
  {id:'motors',name:'Бесколлекторные моторы',short:'МОТОРЫ',mass:31,weight:'4 × 31 г',icon:'◉',desc:'Четыре мотора создают тягу и управляют движением квадрокоптера. Установи по одному на каждый луч.',chips:['2207','1750 KV','4 шт.'],slots:['motor-0','motor-1','motor-2','motor-3']},
  {id:'esc',name:'Регулятор скорости 4-в-1',short:'ESC',mass:14,weight:'14 г',icon:'▦',desc:'Силовая плата распределяет питание и управляет оборотами четырёх моторов. Устанавливается в центральный стек.',chips:['4-in-1','4 канала','30×30 мм'],slots:['esc']},
  {id:'fc',name:'Полётный контроллер',short:'FC',mass:8,weight:'8 г',icon:'▣',desc:'Мозг дрона: считывает гироскоп, принимает команды пилота и рассчитывает управление моторами.',chips:['F7','гироскоп','30×30 мм'],slots:['fc']},
  {id:'battery',name:'Аккумулятор',short:'БАТАРЕЯ',mass:180,weight:'180 г',icon:'▰',desc:'Источник энергии. Выбери 4S или 6S: напряжение и масса батареи будут влиять на будущую модель полёта.',chips:['6S','1300 mAh','22,2 В'],slots:['battery']},
  {id:'receiver',name:'Приёмник ExpressLRS',short:'ПРИЁМНИК',mass:2,weight:'2 г',icon:'⌁',desc:'Принимает команды с аппаратуры управления по радиопротоколу ExpressLRS. Антенна должна быть установлена отдельно от силовой части.',chips:['ELRS','2.4 GHz','2 г'],slots:['receiver']},
  {id:'props',name:'Пропеллеры',short:'ПРОПЕЛЛЕРЫ',mass:4.5,weight:'4 × 4,5 г',icon:'✣',desc:'Преобразуют вращение моторов в тягу. В этой сборке используются четыре трёхлопастных пропеллера диаметром 5 дюймов.',chips:['5 дюймов','3 лопасти','4 шт.'],slots:['prop-0','prop-1','prop-2','prop-3']}
];
const slotState = Object.fromEntries(catalog.map(p=>[p.id,[]]));
const state = {selected:null,installed:new Set(['frame']),slotState,dragging:false};
const $=id=>document.getElementById(id);
let scene,camera,renderer,controls,drone,raycaster,pointer,slotMeshes=[],slotRings=[],partsGroup;
const motorPos=[[-1.28,0,-1.28],[1.28,0,-1.28],[-1.28,0,1.28],[1.28,0,1.28]];
const mat=(color,metalness=.35,roughness=.42)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
const mats={carbon:mat('#202d36',.82,.29),carbonEdge:mat('#465762',.72,.3),teal:mat('#18cdb7',.5,.27),silver:mat('#9eabb3',.86,.22),dark:mat('#111920',.55,.35),gold:mat('#d6a34d',.5,.34),board:mat('#174b46',.55,.4),white:mat('#d7e0e2',.55,.3)};
function addMesh(parent,geometry,material,position,rotation){const m=new THREE.Mesh(geometry,material);m.position.set(...position);if(rotation)m.rotation.set(...rotation);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function addSlot(id,position,radius=.32){const hit=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,.16,24),new THREE.MeshBasicMaterial({transparent:true,opacity:0.001,depthWrite:false}));hit.position.set(...position);hit.userData.slot=id;drone.add(hit);slotMeshes.push(hit);const ring=new THREE.Mesh(new THREE.TorusGeometry(radius*.76,.018,8,36),new THREE.MeshBasicMaterial({color:0x20d6bd,transparent:true,opacity:.08}));ring.rotation.x=Math.PI/2;ring.position.set(position[0],position[1]+.1,position[2]);drone.add(ring);slotRings.push({id,mesh:ring});}
function buildFrame(){
  // True X-shaped carbon frame with four arms, center plates and motor pads.
  const arm=new THREE.BoxGeometry(2.15,.13,.24);
  addMesh(drone,arm,mats.carbon,[0,.05,0],[0,0,Math.PI/4]);
  addMesh(drone,arm,mats.carbon,[0,.05,0],[0,0,-Math.PI/4]);
  addMesh(drone,new THREE.BoxGeometry(.83,.16,.78),mats.carbonEdge,[0,.13,0]);
  addMesh(drone,new THREE.BoxGeometry(.62,.07,.58),mats.dark,[0,.25,0]);
  motorPos.forEach((p,i)=>{
    const x=p[0],z=p[2];
    addMesh(drone,new THREE.CylinderGeometry(.28,.3,.1,32),mats.carbonEdge,[x,.08,z]);
    for(let s=0;s<4;s++){const a=s*Math.PI/2;addMesh(drone,new THREE.CylinderGeometry(.025,.025,.025,12),mats.silver,[x+Math.cos(a)*.19,.14,z+Math.sin(a)*.19]);}
    addSlot('motor-'+i,[x,.18,z],.37);
  });
  // Stack mounting posts
  for(const x of [-.22,.22])for(const z of [-.22,.22])addMesh(drone,new THREE.CylinderGeometry(.035,.035,.28,12),mats.silver,[x,.28,z]);
  addSlot('esc',[0,.36,0],.48);addSlot('fc',[0,.54,0],.48);
  addSlot('battery',[0,.83,-.06],.57);addSlot('receiver',[.56,.55,.16],.3);
  motorPos.forEach((p,i)=>addSlot('prop-'+i,[p[0],.55,p[2]],.48));
}
function makeMotor(index){
  const g=new THREE.Group(),p=motorPos[index];g.position.set(p[0],.18,p[2]);
  addMesh(g,new THREE.CylinderGeometry(.205,.22,.17,32),mats.silver,[0,.08,0]);
  addMesh(g,new THREE.CylinderGeometry(.16,.16,.075,32),mats.dark,[0,.18,0]);
  addMesh(g,new THREE.CylinderGeometry(.105,.105,.055,24),mats.teal,[0,.225,0]);
  addMesh(g,new THREE.CylinderGeometry(.045,.045,.025,16),mats.gold,[0,.265,0]);
  for(let i=0;i<12;i++){const a=i*Math.PI/6;addMesh(g,new THREE.BoxGeometry(.025,.012,.07),mats.dark,[Math.cos(a)*.17,.08,Math.sin(a)*.17],[0,-a,0]);}
  drone.add(g);
}
function makeEsc(){
  const g=new THREE.Group();g.position.set(0,.37,0);
  addMesh(g,new THREE.BoxGeometry(.66,.075,.62),mats.dark,[0,0,0]);
  addMesh(g,new THREE.BoxGeometry(.54,.025,.5),mats.board,[0,.05,0]);
  for(let i=0;i<8;i++)addMesh(g,new THREE.BoxGeometry(.08,.035,.07),mats.silver,[-.21+(i%4)*.14,.085,-.14+Math.floor(i/4)*.28]);
  addMesh(g,new THREE.BoxGeometry(.18,.06,.12),mats.gold,[0,.09,.02]);drone.add(g);
}
function makeFC(){
  const g=new THREE.Group();g.position.set(0,.55,0);
  addMesh(g,new THREE.BoxGeometry(.57,.055,.52),mats.board,[0,0,0]);
  addMesh(g,new THREE.BoxGeometry(.2,.07,.18),mats.dark,[0,.055,0]);
  addMesh(g,new THREE.BoxGeometry(.12,.018,.12),mats.gold,[.13,.06,-.12]);
  for(const x of [-.22,.22])for(const z of [-.19,.19])addMesh(g,new THREE.CylinderGeometry(.035,.035,.07,12),mats.silver,[x,.04,z]);
  drone.add(g);
}
function makeBattery(){
  const g=new THREE.Group();g.position.set(0,.86,-.05);
  addMesh(g,new THREE.BoxGeometry(.55,.34,1.08),mats.gold,[0,0,0]);
  addMesh(g,new THREE.BoxGeometry(.57,.045,1.12),mats.dark,[0,.17,0]);
  for(let i=0;i<3;i++)addMesh(g,new THREE.BoxGeometry(.48,.012,.018),mats.silver,[0,.195,-.32+i*.32]);
  const wire=addMesh(g,new THREE.CylinderGeometry(.025,.025,.3,10),mat('#d84b38'),[.22,.08,-.56],[Math.PI/2,0,Math.PI/2]);wire.rotation.z=Math.PI/2;
  drone.add(g);
}
function makeReceiver(){
  const g=new THREE.Group();g.position.set(.56,.55,.16);
  addMesh(g,new THREE.BoxGeometry(.28,.08,.2),mats.dark,[0,0,0]);
  addMesh(g,new THREE.BoxGeometry(.17,.025,.12),mats.board,[0,.05,0]);
  const antenna=addMesh(g,new THREE.CylinderGeometry(.012,.012,.58,8),mats.white,[.12,.28,0],[0,0,-.2]);
  addMesh(g,new THREE.SphereGeometry(.025,12,8),mats.gold,[.18,.56,0]);drone.add(g);
}
function makeProp(index){
  const g=new THREE.Group(),p=motorPos[index];g.position.set(p[0],.57,p[2]);
  const hub=addMesh(g,new THREE.CylinderGeometry(.11,.11,.045,24),mats.teal,[0,0,0]);
  for(let b=0;b<3;b++){const a=b*Math.PI*2/3;const blade=addMesh(g,new THREE.BoxGeometry(.54,.025,.105),mat('#26bda9',.2,.3),[Math.cos(a)*.27,.015,Math.sin(a)*.27]);blade.rotation.y=-a;}
  drone.add(g);
}
function installSlot(id){
  if(!state.selected)return;
  const part=catalog.find(p=>p.id===state.selected);if(!part||!part.slots.includes(id))return;
  if(state.installed.has(id))return;
  if(id.startsWith('motor-')&&!state.installed.has('frame'))return;
  state.installed.add(id);
  if(id.startsWith('motor-'))makeMotor(Number(id.split('-')[1]));
  else if(id==='esc')makeEsc();else if(id==='fc')makeFC();else if(id==='battery')makeBattery();else if(id==='receiver')makeReceiver();else if(id.startsWith('prop-'))makeProp(Number(id.split('-')[1]));
  updateAll();
  const remaining=part.slots.filter(s=>!state.installed.has(s));
  if(!remaining.length){state.selected=null;showSelected(null);}else showSelected(part.id);
}
function nextSlot(part){return part.slots.find(s=>!state.installed.has(s));}
function choosePart(id){
  const p=catalog.find(x=>x.id===id);if(!p)return;
  if(p.slots.every(s=>state.installed.has(s))){showSelected(id);return;}
  state.selected=id;showSelected(id);updateAll();
  $('viewHint').textContent='УСТАНОВИ: '+p.short;
  $('dropHint').textContent='НАЖМИ НА ПОДСВЕЧЕННОЕ МЕСТО НА ДРОНЕ';
}
function showSelected(id){
  const p=catalog.find(x=>x.id===id);
  if(!p){$('selectedName').textContent='Выбери компонент';$('selectedDesc').textContent='Нажми на деталь на стеллаже, чтобы взять её в руки. Затем нажми на подсвеченное место на дроне.';$('selectedMeta').innerHTML='';$('installBtn').disabled=true;$('installBtn').textContent='Выбери деталь';return;}
  const count=p.slots.filter(s=>state.installed.has(s)).length;
  $('selectedName').textContent=p.name;$('selectedDesc').textContent=p.desc;
  $('selectedMeta').innerHTML=p.chips.map(c=>'<span class="meta-chip">'+c+'</span>').join('')+'<span class="meta-chip">'+count+'/'+p.slots.length+' установлено</span>';
  $('installBtn').disabled=count===p.slots.length;$('installBtn').textContent=count===p.slots.length?'КОМПЛЕКТ УСТАНОВЛЕН':'Установить следующую деталь';
}
function renderParts(){
  $('partsList').innerHTML=catalog.map(p=>{
    const count=p.slots.filter(s=>state.installed.has(s)).length,done=count===p.slots.length;
    return '<button class="part-card '+(state.selected===p.id?'active ':'')+(done?'installed':'')+'" data-part="'+p.id+'" draggable="true"><span class="part-icon">'+p.icon+'</span><span class="part-copy"><b>'+p.name+'</b><small>'+p.short+' · '+p.weight+'</small></span><span class="part-state">'+(done?'✓':count+'/'+p.slots.length)+'</span></button>';
  }).join('');
  document.querySelectorAll('[data-part]').forEach(btn=>{
    btn.addEventListener('click',()=>choosePart(btn.dataset.part));
    btn.addEventListener('dragstart',e=>{choosePart(btn.dataset.part);state.dragging=true;e.dataTransfer.setData('text/plain',btn.dataset.part);e.dataTransfer.effectAllowed='copy';});
    btn.addEventListener('dragend',()=>{state.dragging=false;});
  });
}
function updateAll(){
  renderParts();
  const motorCount=['motor-0','motor-1','motor-2','motor-3'].filter(s=>state.installed.has(s)).length;
  const propCount=['prop-0','prop-1','prop-2','prop-3'].filter(s=>state.installed.has(s)).length;
  const total=1+catalog.reduce((n,p)=>n+p.slots.filter(s=>state.installed.has(s)).length,0);
  const max=1+catalog.reduce((n,p)=>n+p.slots.length,0);
  const mass=42+motorCount*31+(state.installed.has('esc')?14:0)+(state.installed.has('fc')?8:0)+(state.installed.has('battery')?180:0)+(state.installed.has('receiver')?2:0)+propCount*4.5;
  $('progressText').textContent=total+' / '+max;$('progressBar').style.width=(total/max*100)+'%';$('partsCount').textContent=(total-1)+'/'+(max-1);
  $('massValue').textContent=Math.round(mass)+' г';$('batteryValue').textContent=state.installed.has('battery')?'6S · 22,2 В':'—';
  $('motorValue').textContent=motorCount+' / 4';$('propValue').textContent=propCount+' / 4';
  const complete=total===max;const ready=complete&&motorCount===4&&propCount===4;
  $('statusValue').textContent=ready?'ГОТОВ К ПРОВЕРКЕ':'В СБОРКЕ';
  $('compatibility').classList.toggle('good',ready);
  $('compatibility').innerHTML='<span class="compat-dot"></span><span>'+(ready?'Все компоненты установлены. Следующий шаг — проверка совместимости и подготовка к испытательному полёту.':'Установлено '+(total-1)+' из '+(max-1)+' компонентов. Выбери деталь на стеллаже и установи её на подсвеченное место.')+'</span>';
  $('flightBtn').disabled=!ready;
  $('flightBtn').textContent=ready?'ПЕРЕЙТИ К ПРЕДПОЛЁТНОЙ ПРОВЕРКЕ ↗':'ПОЛЁТ ПОКА ЗАКРЫТ';
  slotRings.forEach(({id,mesh})=>{const available=state.selected&&catalog.find(p=>p.id===state.selected)?.slots.includes(id)&&!state.installed.has(id);mesh.material.opacity=available?.95:.04;mesh.scale.setScalar(available?1.18:1);});
  if(state.selected)showSelected(state.selected);
}
function onCanvasPointer(e){
  const rect=renderer.domElement.getBoundingClientRect();pointer.x=((e.clientX-rect.left)/rect.width)*2-1;pointer.y=-((e.clientY-rect.top)/rect.height)*2+1;
  raycaster.setFromCamera(pointer,camera);const hits=raycaster.intersectObjects(slotMeshes,false);
  if(hits.length&&state.selected)installSlot(hits[0].object.userData.slot);
}
function init(){
  const host=$('viewport');scene=new THREE.Scene();scene.background=new THREE.Color('#101a23');
  camera=new THREE.PerspectiveCamera(42,1,.1,100);camera.position.set(5.2,5.6,7.3);
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;host.appendChild(renderer.domElement);
  controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.065;controls.target.set(0,.25,0);controls.minDistance=3.3;controls.maxDistance=11;controls.maxPolarAngle=Math.PI*.48;
  scene.add(new THREE.HemisphereLight(0xc9e4f2,0x24313b,2.1));const key=new THREE.DirectionalLight(0xffffff,3.2);key.position.set(4,8,5);key.castShadow=true;scene.add(key);const rim=new THREE.PointLight(0x20d6bd,30,12);rim.position.set(-4,3,-3);scene.add(rim);
  const floor=addMesh(scene,new THREE.CircleGeometry(5.4,64),mat('#17242d',.2,.85),[0,-.42,0]);floor.rotation.x=-Math.PI/2;
  const grid=new THREE.GridHelper(10,30,0x38505a,0x263943);grid.position.y=-.405;scene.add(grid);
  // Workbench rim and small tool lights.
  const platform=addMesh(scene,new THREE.CylinderGeometry(3.1,3.1,.12,64),mat('#202f39',.65,.42),[0,-.34,0]);
  drone=new THREE.Group();scene.add(drone);buildFrame();
  raycaster=new THREE.Raycaster();pointer=new THREE.Vector2();
  renderer.domElement.addEventListener('pointerup',onCanvasPointer);
  renderer.domElement.addEventListener('dragover',e=>{e.preventDefault();});
  renderer.domElement.addEventListener('drop',e=>{e.preventDefault();const id=e.dataTransfer?.getData('text/plain');if(id)choosePart(id);onCanvasPointer(e);});
  window.addEventListener('resize',resize);resize();animate();
}
function resize(){const host=$('viewport');if(!renderer||!host.clientWidth)return;camera.aspect=host.clientWidth/host.clientHeight;camera.updateProjectionMatrix();renderer.setSize(host.clientWidth,host.clientHeight);}
function animate(){requestAnimationFrame(animate);controls.update();renderer.render(scene,camera);}
$('installBtn').addEventListener('click',()=>{if(!state.selected)return;const p=catalog.find(x=>x.id===state.selected);const slot=nextSlot(p);if(slot)installSlot(slot);});
$('resetBtn').addEventListener('click',()=>{location.reload();});
$('flightBtn').addEventListener('click',()=>{$('compatibility').innerHTML='<span class="compat-dot"></span><span>Предполётная проверка станет доступна в следующем этапе разработки. Сборка сохранена как готовая.</span>';});
init();renderParts();updateAll();showSelected(null);