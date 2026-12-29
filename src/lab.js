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
const canvas=document.getElementById('c'),card=document.getElementById('card'),tabs=document.getElementById('tabs');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.shadowMap.enabled=true;
const scene=new THREE.Scene();scene.background=new THREE.Color('#0d1114');
const camera=new THREE.PerspectiveCamera(40,1,.1,100);
const controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.minDistance=2;controls.maxDistance=30;controls.target.set(0,0,1);controls.maxPolarAngle=1.35;
const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;
const sun=new THREE.DirectionalLight(0xffffff,1.6);sun.position.set(-4,8,3);sun.castShadow=true;scene.add(sun);
const std=(color,metalness=.2,roughness=.5,o={})=>new THREE.MeshStandardMaterial({color,metalness,roughness,...o});
function mesh(geo,mat,x,y,z){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;scene.add(m);return m;}
mesh(new THREE.BoxGeometry(14,.3,11),std('#50585e',.85,.42),0,-.32,1);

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

// ---------- устройства ----------
const cyl=(r,h,mat,x,y,z,n=28)=>mesh(new THREE.CylinderGeometry(r,r,h,n),mat,x,y,z);
const bx=(w,h,d,mat,x,y,z)=>mesh(new THREE.BoxGeometry(w,h,d),mat,x,y,z);
const text=(t,x,z,w=120,h=22,s=14,y=.02)=>{const m=label(t,x*100+602,z*100+340,w,h,s);m.position.y=y;return m;};
const wire=(pts,color,r=.028)=>mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))),32,r,8),std(color,.1,.45),0,0,0);
const black=std('#121416',.3,.45),red=std('#b8241c',.15,.4),yellow=std('#e0ab1b',.1,.5);
const hit=[];
function pin(id,n,x,z,tag=true){const m=bx(.18,.04,.26,gold.clone(),x,.02,z);m.userData={id,n};hit.push(m);if(tag)text(n,x,z+.25,44,22,n.length>5?11:16,.03);}
const pins=(dev,list,x,z)=>list.forEach((n,i)=>pin(dev+'.'+n,n,x+(i-(list.length-1)/2)*.36,z));
// камера Foxeer
bx(1.1,.9,.7,black,-4.3,.3,-2.1);const lens=cyl(.42,.55,black,-4.3,.3,-2.7);lens.rotation.x=Math.PI/2;
for(let i=0;i<24;i++){const a=i*Math.PI/12;bx(.06,.06,.18,black,-4.3+Math.cos(a)*.43,.3+Math.sin(a)*.43,-2.75);}
const eye=mesh(new THREE.SphereGeometry(.3,32,16),std('#14304a',.9,.05),-4.3,.3,-2.94);eye.scale.z=.4;
text('FOXEER',-4.3,-2.05,100,26,20,.76);bx(1.7,.08,.55,black,-4.3,-.08,-1.2);pins('cam',['5V','GND','Video','Menu'],-4.3,-1.2);
// ELRS с T-антенной
bx(1.5,.14,1.1,std('#101513',.2,.5),4.3,-.08,-1.4);bx(.42,.12,.42,black,4.15,.05,-1.65);bx(.3,.09,.18,metal,4.65,.04,-1.7);
wire([[4.6,.1,-1.9],[4.6,.3,-2.5],[4.3,.15,-3.2]],'#111111',.035);bx(.5,.16,.24,black,4.3,.12,-3.25);const ant=cyl(.035,2.2,std('#eeeeee'),4.3,.12,-3.3);ant.rotation.z=Math.PI/2;
text('ELRS 2.4G',4.3,-2.12,110,20,13);pins('rx',['5V','G','TX','RX'],4.3,-1.1);
// VTX (красная плата)
const hex=new THREE.Shape([[-1.25,0],[-.7,.65],[.7,.65],[1.25,0],[.7,-.65],[-.7,-.65]].map(p=>new THREE.Vector2(...p)));
const vg=new THREE.ExtrudeGeometry(hex,{depth:.14,bevelEnabled:false});vg.rotateX(-Math.PI/2);mesh(vg,std('#b3251d',.2,.45),4.3,-.15,1.2);
bx(.36,.1,.36,black,4.1,.04,1.05);bx(.26,.09,.18,metal,4.55,.04,1.0);cyl(.1,.12,gold,4.9,.05,1.15);wire([[4.9,.1,1.15],[5.5,.35,.9],[6,.3,.2]],'#111111',.04);
text('VTX',4.3,.75,60,20,14);pins('vtx',['RX','VID','5V','GND'],4.3,1.55);
// зуммер
cyl(.6,.5,black,-4.3,.1,1);cyl(.14,.02,std('#000000'),-4.3,.36,1);text('ЗУММЕР',-4.3,1.7,90,20,13);pins('bz',['+','-'],-4.3,1.95);
// регулятор 4-в-1
bx(3.2,.14,1.9,std('#101413',.25,.5),0,-.08,4.3);
for(let i=0;i<8;i++)bx(.28,.14,.34,black,-1.12+(i%4)*.75,.05,i<4?3.85:4.75);
for(const x of [-1.42,1.42])for(const z of [3.55,5.05])cyl(.13,.3,yellow,x,.05,z);
text('BLS 50A 4-in-1',0,4.3,170,24,16);
pin('esc.cable','ШЛЕЙФ',0,3.5);pin('fc.cable','ШЛЕЙФ',0,2.85);bx(.6,.1,.35,std('#eeeade'),0,-.08,2.85);text('разъём снизу FC',.95,2.85,100,16,9);
// моторы
[-4.9,-2.9,2.9,4.9].forEach((x,i)=>{const n='M'+(i+1);
 cyl(.5,.12,metal,x,-.11,5);cyl(.3,.34,std('#b56a2c',.8,.35),x,.1,5);for(let k=0;k<6;k++){const a=k*Math.PI/3;bx(.12,.36,.12,black,x+Math.cos(a)*.44,.12,5+Math.sin(a)*.44);}cyl(.47,.07,black,x,.33,5);cyl(.06,.3,metal,x,.46,5);
 pin('mot.'+n,'мотор '+n,x,5.85);pin('esc.'+n,n,[-1.9,-1.9,1.9,1.9][i],[4.75,3.85,3.85,4.75][i]);});
for(const pad of PADS){const [a,b]=P(pad.x,pad.y),m=mesh(new THREE.BoxGeometry(.14,.03,.24),gold.clone(),a,.015,b);m.userData={id:'fc.'+pad.n+pad.x,n:pad.n};hit.push(m);
 const below=pad.y===176||pad.y===515?-19:19;label(pad.n,pad.x,pad.y+below,26,17,pad.n.length>3?9:12);}
// ---------- соединения ----------
// [контакт устройства, контакт FC или ESC]
const TASKS={
 'ELRS':[['rx.TX','R2'],['rx.RX','T2'],['rx.5V','4V5'],['rx.G','G']],
 'Камера':[['cam.Video','CAM'],['cam.Menu','CC'],['cam.5V','5V'],['cam.GND','G']],
 'VTX':[['vtx.VID','VTX'],['vtx.RX','T1'],['vtx.5V','5V'],['vtx.GND','G']],
 'Зуммер':[['bz.+','BZ+'],['bz.-','BZ-']],
 'ESC и моторы':[['fc.cable','esc.cable'],['mot.M1','esc.M1'],['mot.M2','esc.M2'],['mot.M3','esc.M3'],['mot.M4','esc.M4']],
};
const NOTE={'Камера':'Питание 5 В — учебное допущение: проверь паспорт своей Foxeer.','VTX':'Требует подтверждения: сверь питание и управление с инструкцией своей платы.','ESC и моторы':'Мотор подключается тремя проводами. Здесь они показаны одним действием.'};
const FCN=new Set(PADS.map(p=>p.n));
const key=d=>d.id.startsWith('fc.')&&FCN.has(d.n)?d.n:d.id;
function find(a,b){for(const [task,list] of Object.entries(TASKS))for(const l of list){
 if(l[0]===a.id&&l[1]===key(b))return{task,l,from:a,to:b};if(l[0]===b.id&&l[1]===key(a))return{task,l,from:b,to:a};}}
function why(a,b){
 const isFC=d=>d.id.startsWith('fc.')&&FCN.has(d.n);if(isFC(a))[a,b]=[b,a];
 if(!isFC(b))return 'Эти два контакта не соединяются напрямую. Моторы идут к своим выходам регулятора, остальные устройства — к контроллеру.';
 const d=a.n,f=b.n,dg=/^(G|GND)$/.test(d),dp=d==='5V'||d==='+';
 if(f==='BAT')return 'BAT — полное напряжение аккумулятора, до 25,2 В. Учебное устройство может сгореть.';
 if(dp&&f==='G'||dg&&/^(5V|4V5|3V3|9V)$/.test(f))return 'Плюс питания соединён с землёй: это короткое замыкание.';
 if(dg)return 'GND подключается только к площадке G: без общего минуса сигнал не работает.';
 if(dp&&f==='9V')return '9 В для контакта на 5 В слишком много.';
 if(d==='TX'&&f[0]==='T'||d==='RX'&&f[0]==='R')return 'TX передаёт, RX принимает. Соединяй TX с RX, а RX с TX.';
 if(a.id.startsWith('rx.')&&f==='SBUS')return 'SBUS — инвертированный вход. ELRS подключается к R2 и T2.';
 if(f==='G')return 'Сигнал замкнут на землю: данные не пройдут.';
 return `Контакт ${d} не соединяют с ${f}. ${INFO[f][0]}.`;
}
let first=null,errors=0,current='ELRS';const done=new Set(),wires=[];
const total=Object.values(TASKS).flat().length;
const glow=(m,c)=>{m.material.color.set(c||'#d9ad4a');m.material.emissive.set(c||'#000000');m.scale.y=c?3:1;};
const WHO={rx:'приёмника',cam:'камеры',vtx:'видеопередатчика',bz:'зуммера'};
const todo=()=>TASKS[current].find(l=>!done.has(l[0]));
const stepPin=()=>{const l=todo();return l&&hit.find(h=>h.userData.id===l[0]);};
function goal(l){
 if(l[0]==='fc.cable')return 'Соедини <b>ШЛЕЙФ</b> у контроллера с <b>ШЛЕЙФОМ</b> регулятора.';
 const [dev,n]=l[0].split('.');
 if(dev==='mot')return `Подключи <b>мотор ${n}</b> к выходу <b>${n}</b> на регуляторе.`;
 return `Найди <b>${n}</b> ${WHO[dev]} (светится), нажми на него, потом на нужную площадку контроллера.`;
}
function panel(msg=''){
 const list=TASKS[current],k=list.filter(l=>done.has(l[0])).length,l=todo();
 hit.forEach(h=>glow(h));const sp=stepPin();if(sp)glow(sp,'#4fd6c0');if(first)glow(first,'#ff4fd8');
 card.innerHTML=`<h2>${current}: ${k} из ${list.length}</h2>${msg}<p class="step">${l?goal(l):'✅ Задание выполнено. Выбери следующее сверху.'}</p>${first?'<p>Первый контакт выбран. Нажми на второй.</p>':''}${NOTE[current]?`<p class="small">${NOTE[current]}</p>`:''}<p class="small">Всего проводов: ${done.size} из ${total}. Ошибок: ${errors}</p>${done.size===total?'<h2>Стенд собран!</h2>':''}`;
 [...tabs.children].forEach(b=>b.classList.toggle('on',b.textContent===current));}
const info=d=>{const i=d.id.startsWith('fc.')&&INFO[d.n];return i?`<p><b>${d.n}</b>: ${i[0]}. ${i[1]}; ${i[2]}; ${i[3]}.</p>`:'';};
// камера подлетает к нужной части стола, чтобы подписи были крупными
const VIEW={'ELRS':[1.9,-.6,8.5],'Камера':[-1.9,-.7,8.5],'VTX':[2,.3,8.5],'Зуммер':[-1.9,.9,8],'ESC и моторы':[0,3.7,11],'Весь стол':[0,1,14]};
function look(name){const [x,z,dist]=VIEW[name],d=dist*Math.max(1,1.25/camera.aspect);controls.target.set(x,0,z);camera.position.set(x,d*.92,z+d*.4);controls.update();}
function connect(f){
 const a=f.from.position,b=f.to.position,mid=[(a.x+b.x)/2,.7+wires.length%4*.18,(a.z+b.z)/2],d=f.from.userData.n;
 const c=/^(G|GND|-)$/.test(d)?'#111111':d==='5V'||d==='+'?'#e5352b':/^(VID|Video)$/.test(d)?'#ffd21f':'#2f8cff';
 const many=f.l[0]==='fc.cable'?['#111','#e33','#aaa','#aaa','#aaa','#aaa','#28f','#2a4']:d.startsWith('мотор')?['#111','#111','#111']:[c];
 many.forEach((col,i)=>{const o=(i-(many.length-1)/2)*.06;wires.push(wire([[a.x+o,.04,a.z],[mid[0]+o,mid[1],mid[2]],[b.x+o,.04,b.z]],col));});
}
function choose(m){
 if(!first){first=m;return panel(info(m.userData));}
 const a=first.userData,b=m.userData;first=null;if(a===b)return panel();
 const f=find(a,b);
 if(!f){errors++;return panel(`<p class="bad"><b>Неверно.</b> ${why(a,b)}</p>`);}
 if(done.has(f.l[0]))return panel('<p>Этот провод уже есть.</p>');
 const at=d=>hit.find(h=>h.userData===d);connect({l:f.l,from:at(f.from),to:at(f.to)});
 done.add(f.l[0]);current=f.task;panel('<p class="ok"><b>Верно! Провод подключён.</b></p>');
}
function button(t,fn){const b=document.createElement('button');b.textContent=t;b.onclick=fn;tabs.append(b,' ');}
for(const t of Object.keys(TASKS))button(t,()=>{current=t;first=null;look(t);panel();});
button('Весь стол',()=>look('Весь стол'));
button('Подсказка',()=>{const l=todo();if(!l)return;
 hit.filter(h=>h.userData.id===l[0]||key(h.userData)===l[1]).forEach(h=>glow(h,'#ff4fd8'));
 card.insertAdjacentHTML('beforeend','<p>Нужные контакты подсвечены розовым.</p>');});
button('Снять провода',()=>{wires.splice(0).forEach(w=>{scene.remove(w);w.geometry.dispose();});done.clear();errors=0;first=null;panel();});

const ray=new THREE.Raycaster(),ptr=new THREE.Vector2();let start;
canvas.addEventListener('pointerdown',e=>start=[e.clientX,e.clientY]);
canvas.addEventListener('pointerup',e=>{if(!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>8)return;
 ptr.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);ray.setFromCamera(ptr,camera);
 const p=ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-.02),new THREE.Vector3());if(!p)return;
 const best=hit.map(m=>[Math.hypot(m.position.x-p.x,(m.position.z-p.z)*.7),m]).sort((a,b)=>a[0]-b[0])[0];if(best[0]<.2)choose(best[1]);});
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;if(innerWidth>900)camera.setViewOffset(innerWidth,innerHeight,-200,0,innerWidth,innerHeight);else camera.setViewOffset(innerWidth,innerHeight,0,innerHeight*.14,innerWidth,innerHeight);camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();
look(current);panel();controls.update();
renderer.setAnimationLoop(()=>{controls.update();renderer.render(scene,camera);});
