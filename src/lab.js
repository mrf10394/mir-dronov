import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// Координаты в пикселях фото платы (10,16 px = 1 мм), верхняя сторона
const P=(x,y)=>[(x-602)/100,(y-340)/100];
const row=(y,list)=>list.map(([n,x])=>({n,x,y}));
const PADS=[
 ...row(176,[['5V',505],['G',525],['CAM',547],['CC',568],['RS',590],['3V3',611],['G',633],['4V5',655],['R2',677],['T2',698]]),
 ...row(215,[['R3',505],['T3',525],['G',547],['M5',568],['M6',590],['M7',612],['M8',634],['TEL',655],['S9',677],['SBUS',698]]),
 ...row(515,[['SDA',487],['SCL',511],['5V',537],['G',558],['LED',580],['5V',602],['BAT',623],['G',646],['5V',667],['BZ+',689],['BZ-',711]]),
 ...row(553,[['4V5',504],['G',525],['T6',547],['R6',569],['9V',591],['G',612],['VTX',634],['T1',657],['R1',678],['BAT',700]])];
// [назначение, напряжение, тип сигнала, UART, что подключают]
const uart=(n,dir,use)=>[dir==='T'?'Передача данных из FC':'Приём данных в FC','логика 3,3 В','цифровой UART','UART'+n,use];
const pwr=(v,use)=>['Выход питания',v,'питание','—',use];
const INFO={
 G:['Общий минус','0 В','земля (GND)','—','GND любого устройства'],
 '5V':pwr('5 В','камера, VTX, светодиоды (проверь паспорт устройства)'),
 '4V5':pwr('около 4,5 В, есть и от USB','приёмник, GPS'),
 '3V3':pwr('3,3 В, до 500 мА','только приёмники с питанием 3,3 В'),
 '9V':pwr('9 В','видеосистема, рассчитанная на 9 В'),
 BAT:['Напряжение аккумулятора','3–6S, до 25,2 В','силовое питание','—','только устройства, выдерживающие напряжение батареи. Приёмник сгорит'],
 CAM:['Вход видео с камеры','аналоговый сигнал','видео','—','Video камеры'],
 VTX:['Выход видео с OSD на передатчик','аналоговый сигнал','видео','—','Video (VIDEO / VIO) передатчика'],
 CC:['Управление меню камеры','логика','управление','—','провод Menu / OSD камеры'],
 RS:['Вход уровня сигнала RSSI','аналоговый','сигнал','—','выход RSSI приёмника, если он есть'],
 T1:uart(1,'T','IRC / SmartAudio аналогового VTX'),R1:uart(1,'R','TX цифровой видеосистемы'),
 T2:uart(2,'T','RX приёмника ELRS'),R2:uart(2,'R','TX приёмника ELRS'),
 T3:uart(3,'T','свободный порт'),R3:uart(3,'R','свободный порт'),
 T6:uart(6,'T','RX модуля GPS'),R6:uart(6,'R','TX модуля GPS'),
 SBUS:['Вход SBUS с инвертором (это RX2)','логика','цифровой, инвертированный','UART2','приёмник SBUS. ELRS сюда не подключают'],
 TEL:['Телеметрия регулятора','логика 3,3 В','цифровой UART','UART5 (R5)','TEL регулятора'],
 S9:['Дополнительный выход','логика','ШИМ','—','сервопривод'],
 LED:['Управление адресной лентой','логика','цифровой','—','DIN светодиодной ленты'],
 SDA:['Данные шины I2C','логика 3,3 В','I2C','—','SDA компаса'],SCL:['Такт шины I2C','логика 3,3 В','I2C','—','SCL компаса'],
 'BZ+':['Плюс зуммера','5 В','питание зуммера','—','«+» зуммера'],'BZ-':['Минус зуммера (управляется FC)','коммутируется','управление','—','«−» зуммера'],
};
for(let i=5;i<9;i++)INFO['M'+i]=['Сигнал мотора '+i,'логика 3,3 В','управление мотором','—','для восьмимоторных аппаратов'];
const DEV={
 'ELRS':[['T2','R2','4V5','G'],'RX приёмника → T2<br>TX приёмника → R2<br>5V → 4V5, G → G<br><b>TX всегда соединяется с RX.</b>'],
 'Камера':[['CAM','CC','5V','G'],'Video → CAM, Menu → CC, GND → G, питание → 5V.<br><b>Проверь напряжение своей модели Foxeer по паспорту.</b>'],
 'VTX':[['VTX','T1','5V','G'],'VID → VTX, RX (управление) → T1, 5V → 5V, GND → G.<br><b>Для вашей красной платы нужна её инструкция: на вашей картинке она подключена к другому FC через T3.</b>'],
 'Зуммер':[['BZ+','BZ-'],'«+» → BZ+, «−» → BZ−.'],
 'ESC':[[],'Регулятор подключается 8-жильным шлейфом снизу платы: GND, BAT, M1, M2, M3, M4, CUR, TEL. Моторы паяются к регулятору, по три провода на мотор. <b>Перед включением сверь порядок жил с обеими платами.</b>'],
};
const COLOR=n=>n==='G'?'#111':/V|BAT|BZ\+/.test(n)&&n!=='VTX'?'#e5352b':n==='CAM'||n==='VTX'?'#ffd21f':'#2f8cff';

const canvas=document.getElementById('c'),card=document.getElementById('card'),tabs=document.getElementById('tabs');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.shadowMap.enabled=true;
const scene=new THREE.Scene();scene.background=new THREE.Color('#0d1114');
const camera=new THREE.PerspectiveCamera(40,1,.1,100);
const controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.minDistance=2;controls.maxDistance=16;controls.maxPolarAngle=1.35;
const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;
const sun=new THREE.DirectionalLight(0xffffff,1.6);sun.position.set(-4,8,3);sun.castShadow=true;scene.add(sun);
const std=(color,metalness=.2,roughness=.5,o={})=>new THREE.MeshStandardMaterial({color,metalness,roughness,...o});
function mesh(geo,mat,x,y,z){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;scene.add(m);return m;}
mesh(new THREE.BoxGeometry(14,.3,10),std('#50585e',.85,.42),0,-.55,0);

// контур платы и отверстия
const HOLES=[[447,183],[757,183],[447,497],[757,497]];
const OUT=[[400,160],[425,137],[478,137],[492,160],[712,160],[726,137],[778,137],[802,160],[802,212],[782,232],[782,445],[802,468],[802,560],[778,590],[726,590],[712,570],[492,570],[478,590],[425,590],[400,560],[400,468],[412,445],[412,232],[400,212]];
const v=([x,y])=>{const [a,b]=P(x,y);return new THREE.Vector2(a,-b);};
const shape=new THREE.Shape(OUT.map(v));
for(const h of HOLES){const c=v(h),path=new THREE.Path();path.absarc(c.x,c.y,.22,0,Math.PI*2,true);shape.holes.push(path);}
const board=new THREE.ExtrudeGeometry(shape,{depth:.16,bevelEnabled:false});board.rotateX(-Math.PI/2);
mesh(board,std('#101614',.2,.55),0,-.16,0);

function label(text,x,y,w,h,size=13,color='#e9efef'){ // надпись поверх платы
 const c=document.createElement('canvas'),k=4;c.width=w*k;c.height=h*k;const g=c.getContext('2d');g.fillStyle=color;g.font=`bold ${size*k}px sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(text,c.width/2,c.height/2);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;const [a,b]=P(x,y);
 const m=new THREE.Mesh(new THREE.PlaneGeometry(w/100,h/100),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(a,.004,b);scene.add(m);return m;}
const chip=(x,y,w,d,h,mat=std('#1a1c1f',.3,.45))=>{const [a,b]=P(x,y);return mesh(new THREE.BoxGeometry(w/100,h,d/100),mat,a,h/2,b);};
const metal=std('#c9cdd1',.95,.25),gold=std('#d9ad4a',.95,.3);
chip(618,330,122,122,.14);for(let i=0;i<16;i++){const o=-52+i*7;for(const s of [-66,66]){chip(618+o,330+s,3,10,.03,metal);chip(618+s,330+o,10,3,.03,metal);}}
const top=label('STM32F405',618,330,110,30,15,'#aab');top.position.y=.142;
chip(487,302,58,58,.09,std('#1d2f7a',.3,.4));chip(537,300,18,42,.09,metal);
chip(500,420,105,66,.12);chip(620,435,34,30,.08);
chip(760,310,85,105,.32,metal);chip(805,310,8,80,.16,std('#08090a'));
chip(417,443,32,50,.14,metal);chip(418,242,24,55,.12,std('#c4302b'));
[['#ff3428',396],['#2858ff',424],['#2ad04a',452]].forEach(([c,y])=>chip(785,y,12,20,.05,std(c,0,.3,{emissive:c,emissiveIntensity:.7})));
[315,342,368,395].forEach(y=>chip(422,y,14,16,.04,std('#f4f1d0')));
for(let i=0;i<60;i++)chip(448+(i*47)%300,245+(i%3)*9+(i>29?218:0),9,5,.035,i%3?std('#7a5b3a'):std('#222'));
label('SpeedyBee',600,472,150,30,20);label('F405 V3',690,398,90,24,16);label('▲',720,440,40,40,30);
for(const h of HOLES){const [a,b]=P(...h),r=mesh(new THREE.TorusGeometry(.26,.04,10,32),gold,a,0,b);r.rotation.x=Math.PI/2;}

const hit=[];
for(const pad of PADS){const [a,b]=P(pad.x,pad.y),m=mesh(new THREE.BoxGeometry(.14,.03,.24),gold.clone(),a,.015,b);m.userData=pad;hit.push(m);
 const below=pad.y===176||pad.y===515?-19:19;label(pad.n,pad.x,pad.y+below,26,14,pad.n.length>3?8:10);}

function paint(list,picked){for(const m of hit){const on=list?list.includes(m.userData.n):m===picked;m.material.color.set(on?COLOR(m.userData.n):'#d9ad4a');m.material.emissive.set(on?COLOR(m.userData.n):'#000');m.scale.y=on?3:1;}}
function show(m){const n=m.userData.n,[what,volt,type,port,to]=INFO[n];paint(null,m);mark();
 card.innerHTML=`<h2>${n}</h2><p><b>Назначение:</b> ${what}</p><p><b>Напряжение:</b> ${volt}</p><p><b>Сигнал:</b> ${type}</p><p><b>UART:</b> ${port}</p><p><b>Подключают:</b> ${to}</p>`;}
const mark=b=>[...tabs.children].forEach(x=>x.classList.toggle('on',x===b));
for(const [name,[list,text]] of Object.entries(DEV)){const b=document.createElement('button');b.textContent=name;tabs.append(b,' ');
 b.onclick=()=>{mark(b);paint(list);card.innerHTML=`<h2>${name}</h2><p>${text}</p>`;};}

const ray=new THREE.Raycaster(),ptr=new THREE.Vector2();let start;
canvas.addEventListener('pointerdown',e=>start=[e.clientX,e.clientY]);
canvas.addEventListener('pointerup',e=>{if(!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>8)return;
 ptr.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);ray.setFromCamera(ptr,camera);
 // ближайшая площадка в плоскости платы: удобно попадать пальцем
 const p=ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-.02),new THREE.Vector3());if(!p)return;
 const best=hit.map(m=>[Math.hypot(m.position.x-p.x,(m.position.z-p.z)*.6),m]).sort((a,b)=>a[0]-b[0])[0];if(best[0]<.17)show(best[1]);});
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();
const d=camera.aspect<1?14:8;camera.position.set(0,d*.9,d*.43);controls.update();
renderer.setAnimationLoop(()=>{controls.update();renderer.render(scene,camera);});
