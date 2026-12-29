import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const $=id=>document.getElementById(id);
const scene=new THREE.Scene();scene.background=new THREE.Color('#101a20');scene.fog=new THREE.Fog('#101a20',13,26);
const camera=new THREE.PerspectiveCamera(42,1,.1,80);camera.position.set(7,6.2,9);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;$('viewport').appendChild(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,1.3,0);controls.enableDamping=true;controls.minDistance=5;controls.maxDistance=15;controls.maxPolarAngle=1.48;
const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;pm.dispose();scene.add(new THREE.HemisphereLight(0xc9e7ff,0x26302b,1.5));const key=new THREE.DirectionalLight(0xffffff,3);key.position.set(-5,9,6);key.castShadow=true;key.shadow.mapSize.set(2048,2048);scene.add(key);
const mat=(c,m=.2,r=.45)=>new THREE.MeshStandardMaterial({color:c,metalness:m,roughness:r});
const M={black:mat('#111519',.35,.35),carbon:mat('#252b30',.65,.32),pcb:mat('#142c25',.25,.48),gold:mat('#d6a63c',.8,.25),silver:mat('#aeb9bd',.85,.22),red:mat('#d82f32',.15,.35),blue:mat('#247ec7',.3,.3),white:mat('#e2e8e7',.1,.55),yellow:mat('#e0b62f',.25,.4),green:mat('#2a9c6a',.25,.4)};
function box(g,w,h,d,m,x,y,z,r=.02){const o=new THREE.Mesh(new RoundedBoxGeometry(w,h,d,3,Math.min(r,w/3,h/3,d/3)),m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;g.add(o);return o}
function cyl(g,r,h,m,x,y,z,n=24){const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,n),m);o.position.set(x,y,z);o.castShadow=true;g.add(o);return o}
function wire(g,a,b,color,r=.012){const mid=new THREE.Vector3((a[0]+b[0])/2,Math.max(a[1],b[1])+.18,(a[2]+b[2])/2);const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(...a),new THREE.Vector3(a[0],mid.y,a[2]),mid,new THREE.Vector3(b[0],mid.y,b[2]),new THREE.Vector3(...b)]);const o=new THREE.Mesh(new THREE.TubeGeometry(curve,24,r,7,false),color);g.add(o);return o}
function label(text,pos,size=.13,color='#d8e6e5'){const c=document.createElement('canvas');c.width=512;c.height=96;const x=c.getContext('2d');x.fillStyle='rgba(5,12,16,.82)';x.roundRect(2,2,508,92,12);x.fill();x.font='bold 34px Arial';x.fillStyle=color;x.textAlign='center';x.textBaseline='middle';x.fillText(text,256,49);const t=new THREE.CanvasTexture(c);const o=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false}));o.position.set(...pos);o.scale.set(size*4.6,size*.86,1);scene.add(o);return o}
const board=new THREE.Group();scene.add(board);board.position.set(0,1.45,0);
box(board,2.1,.09,2.1,M.black,0,0,0,.12);
box(board,1.85,.07,1.85,M.pcb,0,.09,0,.1);
for(const x of [-.82,.82])for(const z of [-.82,.82]){cyl(board,.11,.16,M.gold,x,.2,z,32);cyl(board,.045,.02,M.black,x,.29,z,24)}
// ESC lower layer
box(board,1.65,.075,1.65,M.black,0,-.28,0,.08);
for(let i=0;i<8;i++){box(board,.13,.09,.38,M.silver,-.55+i*.16,-.22,.72,.012);box(board,.13,.09,.38,M.silver,-.55+i*.16,-.22,-.72,.012)}
for(let i=0;i<12;i++){box(board,.12,.025,.06,M.gold,-.72+i*.13,.145,.91,.008);box(board,.12,.025,.06,M.gold,-.72+i*.13,.145,-.91,.008)}
box(board,.48,.12,.5,M.black,0,.2,0,.03);box(board,.25,.03,.24,M.silver,0,.28,0,.02);box(board,.16,.035,.09,M.black,.45,.19,.3,.01);
// pin pads and labels on FC perimeter
const pinDefs=[['5V',-.78,.22,.93,'power'],['GND',-.5,.22,.93,'ground'],['CAM',-.22,.22,.93,'video'],['R2',.08,.22,.93,'uart'],['T2',.36,.22,.93,'uart'],['9V',.68,.22,.93,'power'],['GND',.93,.22,.55,'ground'],['VTX',.93,.22,.28,'video'],['T1',.93,.22,0,'uart'],['R1',.93,.22,-.25,'uart'],['BAT',.93,.22,-.53,'power'],['GND',.68,.22,-.93,'ground'],['BZ+',.38,.22,-.93,'signal'],['BZ-',.08,.22,-.93,'ground'],['LED',-.22,.22,-.93,'signal'],['5V',-.5,.22,-.93,'power'],['GND',-.78,.22,-.93,'ground']];
const pins={};const pinMeshes=[];
for(const [name,x,y,z,type] of pinDefs){const p=box(board,.16,.035,.105,type==='power'?M.red:type==='ground'?M.silver:type==='video'?M.yellow:type==='uart'?M.blue:M.gold,x,y,z,.015);p.userData={pin:name,type,owner:'FC'};pins['FC:'+name]=p;pinMeshes.push(p);label(name,[x,y+.12,z],.065,'#f5f7f5')}
function device(name,x,z,kind,contacts){const g=new THREE.Group();g.position.set(x,1.3,z);scene.add(g);box(g,kind==='camera'?.72:.92,.1,kind==='camera'?.55:.72,kind==='camera'?M.black:M.pcb,0,0,0,.06);if(kind==='camera'){cyl(g,.22,.2,M.black,0,.14,.12,40);cyl(g,.16,.02,M.blue,0,.14,.23,40)}else{box(g,.24,.08,.2,M.black,0,.09,0,.02);for(let i=0;i<5;i++)box(g,.08,.025,.1,M.gold,-.3+i*.15,.1,.24,.008)}
const group=new THREE.Group();g.add(group);const out={name,group,pads:[]};contacts.forEach((c,i)=>{const xx=-.3+i*.15;const p=box(g,.12,.035,.08,c[1]==='power'?M.red:c[1]==='ground'?M.silver:c[1]==='uart'?M.blue:M.yellow,xx,.09,-.25,.01);p.userData={pin:c[0],type:c[1],owner:name};out.pads.push(p);pinMeshes.push(p);label(c[0],[x+xx,1.62,z-.38],.06)});label(name.toUpperCase(),[x,2.05,z],.12);return out}
const cam=device('CAMERA',-3.1,-.8,'camera',[['5V','power'],['GND','ground'],['VIDEO','video']]);
const rx=device('ELRS',3.05,-.8,'receiver',[['5V','power'],['GND','ground'],['TX','uart'],['RX','uart']]);
const vtx=device('ANALOG VTX',3.05,2.1,'vtx',[['9V','power'],['GND','ground'],['VIDEO IN','video'],['SA','uart']]);
const buz=device('BUZZER',-3.05,2.1,'vtx',[['BZ+','signal'],['BZ-','ground']]);
label('SPEEDYBEE F405 V3 + BLS 50A 4-IN-1',[0,2.55,0],.14,'#5debd1');
const wireGroup=new THREE.Group();scene.add(wireGroup);const connected=new Set();let selected=null;
const tasks=[
{title:'Задание 01 · ELRS',text:'TX приёмника → R2 контроллера; RX приёмника → T2. Затем подключи 5V и GND.',pairs:[['ELRS:TX','FC:R2','uart'],['ELRS:RX','FC:T2','uart'],['ELRS:5V','FC:5V','power'],['ELRS:GND','FC:GND','ground']]},
{title:'Задание 02 · FPV-камера',text:'Подключи питание камеры, землю и видеосигнал на CAM контроллера.',pairs:[['CAM:5V','FC:5V','power'],['CAM:GND','FC:GND','ground'],['CAM:VIDEO','FC:CAM','video']]},
{title:'Задание 03 · Аналоговый VTX',text:'Подключи питание 9V, GND, видеовход VTX и SmartAudio на T1.',pairs:[['ANALOG VTX:9V','FC:9V','power'],['ANALOG VTX:GND','FC:GND','ground'],['ANALOG VTX:VIDEO IN','FC:VTX','video'],['ANALOG VTX:SA','FC:T1','uart']]},
{title:'Задание 04 · Зуммер',text:'Подключи плюсовой и минусовой контакты зуммера к BZ+ и BZ-.',pairs:[['BUZZER:BZ+','FC:BZ+','signal'],['BUZZER:BZ-','FC:BZ-','ground']]}];
let taskIndex=0;
const byKey=k=>{const [owner,pin]=k.split(':');return pinMeshes.find(p=>p.userData.owner===owner&&p.userData.pin===pin)};
function posOf(m){const v=new THREE.Vector3();m.getWorldPosition(v);return v.toArray()}
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),1500)}
function updateTask(){const t=tasks[taskIndex];$('guideTitle').textContent=t.title;$('guideText').textContent=t.text;$('progress').textContent=connected.size+' / '+t.pairs.length+' соединений';}
function drawConnection(a,b,type){const colors={power:0xe74646,ground:0x9ca9ad,video:0xf0c84b,uart:0x4ca9ff,signal:0xd9a83b};const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(...a),new THREE.Vector3(a[0],Math.max(a[1],b[1])+.35,a[2]),new THREE.Vector3(b[0],Math.max(a[1],b[1])+.35,b[2]),new THREE.Vector3(...b)]);wireGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve,32,.022,8,false),new THREE.MeshStandardMaterial({color:colors[type],metalness:.18,roughness:.3})))}
function handlePin(p){const k=p.userData.owner+':'+p.userData.pin;if(!selected){selected=k;p.material= M.gold;toast('Выбран '+k+' · выбери второй контакт');return}if(selected===k){selected=null;return}const t=tasks[taskIndex],pair=t.pairs.find(q=>(q[0]===selected&&q[1]===k)||(q[1]===selected&&q[0]===k));if(pair){const id=pair[0]+'>'+pair[1];if(!connected.has(id)){drawConnection(posOf(byKey(pair[0])),posOf(byKey(pair[1])),pair[2]);connected.add(id);toast('Соединение верное');}}else toast('Проверь схему: эти контакты не образуют нужную пару');selected=null;pinMeshes.forEach(x=>x.material=x.userData.type==='power'?M.red:x.userData.type==='ground'?M.silver:x.userData.type==='video'?M.yellow:x.userData.type==='uart'?M.blue:M.gold);const done=t.pairs.every(q=>connected.has(q[0]+'>'+q[1]));$('progress').textContent=connected.size+' / '+t.pairs.length+' соединений';if(done){toast('Задание выполнено!');setTimeout(()=>{if(taskIndex<tasks.length-1){taskIndex++;connected.clear();wireGroup.clear();updateTask()}else{$('guideTitle').textContent='Лабораторная работа завершена';$('guideText').textContent='Все учебные соединения выполнены. Сверь монтаж с документацией конкретной ревизии оборудования.'}},900)}}
const ray=new THREE.Raycaster(),mouse=new THREE.Vector2();renderer.domElement.addEventListener('pointerdown',e=>{const r=renderer.domElement.getBoundingClientRect();mouse.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(mouse,camera);const hit=ray.intersectObjects(pinMeshes,false)[0];if(hit)handlePin(hit.object)});
$('reset').addEventListener('click',()=>{wireGroup.clear();connected.clear();selected=null;updateTask()});updateTask();
const floor=new THREE.Mesh(new THREE.PlaneGeometry(30,30),mat('#252e31',.2,.82));floor.rotation.x=-Math.PI/2;floor.position.y=-.12;floor.receiveShadow=true;scene.add(floor);const table=box(scene,9,.22,5.5,M.black,0,-.02,0,.1);table.position.y=.12;
function resize(){const w=innerWidth,h=innerHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h)}addEventListener('resize',resize);resize();
function animate(){requestAnimationFrame(animate);controls.update();renderer.render(scene,camera)}animate();
