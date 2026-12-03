import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Camera, Maximize2 } from 'lucide-react';

const FEEDS = [
  { id: 'entry', label: 'Entrée du campus', note: 'Avant la barrière · Lecture des plaques', position: [37, 18, 35], target: [8, 1, 8] },
  { id: 'exit', label: 'Sortie du campus', note: 'Approche de la voie de sortie', position: [-38, 16, -24], target: [-6, 1, -4] },
  { id: 'parking', label: 'Parking intérieur', note: 'Zone de stationnement', position: [6, 24, -35], target: [0, 0, -6] },
];

export default function CameraWall() {
  const host = useRef(null); const [selected, setSelected] = useState(null); const [state, setState] = useState('Chargement des caméras');
  useEffect(() => {
    const el=host.current, scene=new THREE.Scene(); scene.background=new THREE.Color('#cbd7cb');
    scene.add(new THREE.HemisphereLight('#fff9e8','#64705e',1.3)); const sun=new THREE.DirectionalLight('#fff1d5',2.1); sun.position.set(-30,50,25); scene.add(sun);
    const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false}); renderer.setPixelRatio(Math.min(devicePixelRatio,1.5)); renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=.85; el.appendChild(renderer.domElement);
    const cams=FEEDS.map(feed=>{const cam=new THREE.PerspectiveCamera(47,1,.1,300);cam.position.set(...feed.position);cam.lookAt(...feed.target);return cam;});
    let disposed=false; const loader=new GLTFLoader(); loader.load('/models/Unigate_campuss_v2.glb',({scene:campus})=>{if(disposed)return;const box=new THREE.Box3().setFromObject(campus),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());campus.position.sub(center);const scale=32/Math.max(size.x,size.y,size.z);campus.scale.setScalar(scale);campus.position.y-=box.min.y*scale+center.y*scale;scene.add(campus);setState('Flux simulé actif');},undefined,()=>setState('Caméra indisponible'));
    const resize=()=>{const w=el.clientWidth,h=el.clientHeight;renderer.setSize(w,h);};const observer=new ResizeObserver(resize);observer.observe(el);resize();let frame;
    const draw=()=>{frame=requestAnimationFrame(draw);const nodes=[...el.querySelectorAll('[data-feed]')];renderer.setScissorTest(true);for(const node of nodes){const rect=node.getBoundingClientRect(),base=el.getBoundingClientRect();const x=rect.left-base.left,y=base.bottom-rect.bottom,w=rect.width,h=rect.height;const i=FEEDS.findIndex(f=>f.id===node.dataset.feed);if(i<0)continue;cams[i].aspect=w/h;cams[i].updateProjectionMatrix();renderer.setViewport(x,y,w,h);renderer.setScissor(x,y,w,h);renderer.render(scene,cams[i]);}renderer.setScissorTest(false);};draw();
    return()=>{disposed=true;cancelAnimationFrame(frame);observer.disconnect();renderer.dispose();el.removeChild(renderer.domElement);};
  },[]);
  return <div className={`camera-wall ${selected?'has-selection':''}`} ref={host}>{FEEDS.map(feed=><button type="button" key={feed.id} data-feed={feed.id} className={`camera-tile ${selected===feed.id?'selected':''}`} onClick={()=>setSelected(selected===feed.id?null:feed.id)}><span className="camera-meta"><b><Camera size={14}/>{feed.label}</b><small>{feed.note}</small></span><span className="camera-live"><i/>{state}</span><Maximize2 className="camera-expand" size={15}/></button>)}</div>
}
