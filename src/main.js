import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';

const parts = [
  { id:'frame', name:'Рама 200', short:'РАМА', mass:42, price:'БАЗОВАЯ', desc:'Основа конструкции. Геометрия рамы задаёт расположение моторов и влияет на инерцию аппарата.', specs:[['Класс','200'],['Материал','Карбон'],['Масса','42 г']] },
  { id:'motors', name:'Моторы 2207 · 1750 KV', short:'МОТОРЫ', mass:4*31, price:'КОМПЛЕКТ 4 ШТ.', desc:'Бесколлекторные моторы. KV показывает приблизительное число оборотов на вольт без нагрузки. Реальная тяга зависит также от пропеллера, напряжения и нагрузки.', specs:[['Размер статора','2207'],['KV','1750'],['Количество','4 шт.'],['Масса','4 × 31 г']] },
  { id:'esc', name:'Регулятор 4-в-1', short:'ESC', mass:14, price:'4 КАНАЛА', desc:'Электронный регулятор скорости управляет четырьмя моторами и должен соответствовать силовой установке.', specs:[['Тип','4-in-1'],['Каналы','4'],['Масса','14 г']] },
  { id:'fc', name:'Полётный контроллер', short:'FC', mass:8, price:'F7', desc:'Центральный контроллер: обрабатывает данные датчиков, команды пилота и управляет силовой установкой.', specs:[['Процессор','F7 (условно)'],['Гироскоп','6 осей'],['Масса','8 г']] },
  { id:'battery', name:'Аккумулятор 6S', short:'БАТАРЕЯ', mass:180, price:'1300 mAh', desc:'Источник энергии. Число S определяет количество последовательно соединённых ячеек и номинальное напряжение. Масса батареи влияет на инерцию и нагрузку.', specs:[['Конфигурация','6S'],['Ёмкость','1300 mAh'],['Номинальное напряжение','22,2 В'],['Масса','180 г']] },
  { id:'props', name:'Пропеллеры 5 дюймов', short:'ПРОПЕЛЛЕРЫ', mass:18, price:'3 ЛОПАСТИ', desc:'Преобразуют вращение моторов в тягу. Диаметр, шаг и число лопастей влияют на нагрузку, эффективность и отклик.', specs:[['Диаметр','5″'],['Лопасти','3'],['Масса комплекта','18 г']] },
  { id:'receiver', name:'Приёмник ExpressLRS', short:'ELRS', mass:2, price:'2.4 GHz', desc:'Принимает команды от аппаратуры пилота по радиоканалу ExpressLRS.', specs:[['Протокол','ExpressLRS'],['Диапазон','2.4 GHz'],['Масса','2 г']] }
];

const state = { installed:new Set(['frame']), selected:'motors' };
const $ = id => document.getElementById(id);
let scene, camera, renderer, controls, droneGroup, componentMeshes = {};

function init3D(){
  const host = $('viewport');
  scene = new THREE.Scene();
  scene.background = new THREE.Color('#111923');
  camera = new THREE.PerspectiveCamera(42, host.clientWidth/host.clientHeight, .1, 100);
  camera.position.set(5.5,5.1,7.2);
  renderer = new THREE.WebGLRenderer({antialias:true, alpha:false});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
  renderer.setSize(host.clientWidth,host.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);
  controls = new OrbitControls(camera,renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor=.06;
  controls.target.set(0,.35,0); controls.minDistance=3.5; controls.maxDistance=13;
  controls.maxPolarAngle=Math.PI*.48;
  scene.add(new THREE.HemisphereLight(0xbdd8ff,0x26303b,2.1));
  const key = new THREE.DirectionalLight(0xffffff,3.2); key.position.set(4,8,5); scene.add(key);
  const rim = new THREE.PointLight(0x20d6bd,35,12); rim.position.set(-4,3,-3); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(5,64),new THREE.MeshStandardMaterial({color:'#18232d',roughness:.8}));
  floor.rotation.x=-Math.PI/2; floor.position.y=-.12; scene.add(floor);
  const grid = new THREE.GridHelper(8,24,0x36505c,0x263844); grid.position.y=-.105; scene.add(grid);
  droneGroup = new THREE.Group(); scene.add(droneGroup);
  buildDrone();
  window.addEventListener('resize',resize);
  animate();
}
function material(color,metalness=.3,roughness=.45){return new THREE.MeshStandardMaterial({color,metalness,roughness});}
function addBox(parent,name,geometry,mat,pos,rot){const m=new THREE.Mesh(geometry,mat);m.position.set(...pos);if(rot)m.rotation.set(...rot);m.castShadow=true;m.receiveShadow=true;parent.add(m);componentMeshes[name]=m;return m;}
function buildDrone(){
  droneGroup.clear(); componentMeshes={};
  const carbon=material('#27333d',.75,.32), edge=material('#52616d',.65,.3), teal=material('#16c7b1',.45,.3), motorMat=material('#9aa8b2',.8,.24), black=material('#101820',.5,.4);
  // X frame arms
  const armGeo=new THREE.BoxGeometry(2.55,.13,.22);
  addBox(droneGroup,'frameA',armGeo,carbon,[0,.25,0],[0,0,Math.PI/4]);
  addBox(droneGroup,'frameB',armGeo,carbon,[0,.25,0],[0,0,-Math.PI/4]);
  addBox(droneGroup,'center',new THREE.BoxGeometry(.8,.16,.75),edge,[0,.28,0]);
  const motorPositions=[[-1.02,.29,-1.02],[1.02,.29,-1.02],[-1.02,.29,1.02],[1.02,.29,1.02]];
  motorPositions.forEach((p,i)=>{
    const g=new THREE.Group();g.position.set(...p);droneGroup.add(g);
    const base=new THREE.Mesh(new THREE.CylinderGeometry(.19,.2,.15,24),motorMat);base.castShadow=true;g.add(base);
    const cap=new THREE.Mesh(new THREE.CylinderGeometry(.11,.11,.08,24),teal);cap.position.y=.11;g.add(cap);
    componentMeshes['motor'+i]=g;
  });
  const stack=addBox(droneGroup,'fc',new THREE.BoxGeometry(.52,.12,.48),teal,[0,.43,0]);
  const esc=addBox(droneGroup,'esc',new THREE.BoxGeometry(.64,.07,.58),black,[0,.34,0]);
  const battery=addBox(droneGroup,'battery',new THREE.BoxGeometry(.55,.35,1.05),material('#e2a53a',.35,.45),[0,.62,-.05]);battery.visible=false;
  const rx=addBox(droneGroup,'receiver',new THREE.BoxGeometry(.22,.09,.3),material('#d9e3e8',.3,.5),[.42,.49,.05]);rx.visible=false;
  const propGeo=new THREE.BoxGeometry(.9,.025,.11);
  motorPositions.forEach((p,i)=>{const prop=new THREE.Mesh(propGeo,material('#16c7b1',.25,.35));prop.position.set(p[0],.48,p[2]);prop.rotation.y=i%2?.5:-.5;prop.visible=false;droneGroup.add(prop);componentMeshes['prop'+i]=prop;});
  componentMeshes.battery=battery;componentMeshes.receiver=rx;componentMeshes.esc=esc;componentMeshes.fc=stack;
  updateDroneVisibility();
}
function updateDroneVisibility(){
  const has=id=>state.installed.has(id);
  ['motor0','motor1','motor2','motor3'].forEach(k=>componentMeshes[k].visible=has('motors'));
  componentMeshes.esc.visible=has('esc');componentMeshes.fc.visible=has('fc');
  componentMeshes.battery.visible=has('battery');componentMeshes.receiver.visible=has('receiver');
  ['prop0','prop1','prop2','prop3'].forEach(k=>componentMeshes[k].visible=has('props'));
  $('sceneTag').textContent=has('battery')?'FPV 200 · '+(has('battery')?'6S':''): 'РАМА 200 КЛАССА';
}
function renderParts(){
  $('partsGrid').innerHTML=parts.map(p=>`<button class="part-card ${state.selected===p.id?'active':''} ${state.installed.has(p.id)?'installed':''}" data-part="${p.id}"><span class="part-icon">${icons[p.id]}</span><span class="part-copy"><b>${p.name}</b><small>${p.short} · ${p.mass} г</small></span><span class="part-check">${state.installed.has(p.id)?'✓':'+'}</span></button>`).join('');
  document.querySelectorAll('[data-part]').forEach(btn=>btn.addEventListener('click',()=>selectPart(btn.dataset.part)));
}
const icons={frame:'⌗',motors:'◉',esc:'▦',fc:'▣',battery:'▰',props:'✣',receiver:'⌁'};
function selectPart(id){
  state.selected=id;const p=parts.find(x=>x.id===id);
  $('partName').textContent=p.name;$('partDescription').textContent=p.desc;
  $('partSpecs').innerHTML=p.specs.map(([k,v])=>`<div><span>${k}</span><b>${v}</b></div>`).join('');
  const installed=state.installed.has(id);
  $('partStatus').textContent=installed?'УСТАНОВЛЕН':'ДОСТУПЕН';
  $('partStatus').classList.toggle('ok',installed);
  $('installBtn').textContent=installed?'Снять компонент':'Установить компонент';
  $('installBtn').disabled=id==='frame';
  $('installBtn').dataset.action=installed?'remove':'install';
  renderParts();
}
function updateStats(){
  const installed=parts.filter(p=>state.installed.has(p.id));
  const mass=installed.reduce((s,p)=>s+p.mass,0);
  $('massValue').textContent=mass+' г';$('summaryMass').textContent=mass+' г';
  $('batteryValue').textContent=state.installed.has('battery')?'6S':'—';
  $('completionValue').textContent=installed.length+' / 7';
  $('installedCount').textContent=installed.length+' из 7';
  $('saveState').textContent='КОМПОНЕНТОВ: '+installed.length;
  updateDroneVisibility();
}
$('installBtn').addEventListener('click',()=>{
  const id=state.selected;
  if(state.installed.has(id))state.installed.delete(id);else state.installed.add(id);
  selectPart(id);updateStats();
});
$('resetBtn').addEventListener('click',()=>{state.installed=new Set(['frame']);selectPart('motors');updateStats();});
$('saveBtn').addEventListener('click',()=>{
  const data={version:1,installed:[...state.installed],savedAt:new Date().toISOString()};
  try{localStorage.setItem('mir-dronov-build',JSON.stringify(data));$('saveBtn').textContent='СБОРКА СОХРАНЕНА ✓';setTimeout(()=>$('saveBtn').textContent='Сохранить сборку на устройстве',1800);}catch{$('saveBtn').textContent='Не удалось сохранить';}
});
function resize(){const host=$('viewport');if(!renderer||!host.clientWidth)return;camera.aspect=host.clientWidth/host.clientHeight;camera.updateProjectionMatrix();renderer.setSize(host.clientWidth,host.clientHeight);}
function animate(){requestAnimationFrame(animate);controls.update();renderer.render(scene,camera);}
init3D();renderParts();selectPart('motors');updateStats();
try{const saved=JSON.parse(localStorage.getItem('mir-dronov-build')||'null');if(saved?.installed){state.installed=new Set(saved.installed);selectPart(state.selected);updateStats();}}catch{}