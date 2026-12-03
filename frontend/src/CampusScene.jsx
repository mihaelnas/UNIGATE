import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

export default function CampusScene({ immersive = false }) {
  const host = useRef(null);
  const [status, setStatus] = useState('Chargement du campus');
  useEffect(() => {
    const root = host.current;
    const scene = new THREE.Scene(); scene.background = new THREE.Color(immersive ? '#9fb69b' : '#c8d4c9'); scene.fog = new THREE.Fog(immersive ? '#9fb69b' : '#c8d4c9', immersive ? 55 : 45, immersive ? 180 : 150);
    const camera = new THREE.PerspectiveCamera(immersive ? 72 : 38, 1, 0.1, 500); camera.position.set(0, immersive ? 1.7 : 34, immersive ? 13 : 34);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.8; root.appendChild(renderer.domElement);
    // Keep the GLB's authored colors readable; the previous combined light level
    // (hemisphere 2 + directional 3.2, exposure 1.15) washed its muted palette out.
    scene.add(new THREE.HemisphereLight('#f3f4e8', '#637467', 0.85)); const sun = new THREE.DirectionalLight('#fff5dd', 2.0); sun.position.set(-30, 55, 20); scene.add(sun);
    const controls = immersive ? new PointerLockControls(camera, renderer.domElement) : new OrbitControls(camera, renderer.domElement);
    if (!immersive) { controls.enableDamping = true; controls.enableRotate = false; controls.enablePan = true; controls.screenSpacePanning = false; controls.target.set(0, 0, 0); controls.minDistance = 20; controls.maxDistance = 62; controls.maxPolarAngle = Math.PI * .40; }
    const held = new Set(); let moveBounds = { x: 12, z: 12 };
    const onKeyDown = e => { if (['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight'].includes(e.code)) { e.preventDefault(); held.add(e.code); } };
    const onKeyUp = e => held.delete(e.code);
    const lockPointer = () => { if (immersive && !controls.isLocked) controls.lock(); };
    if (immersive) { renderer.domElement.addEventListener('click', lockPointer); window.addEventListener('keydown', onKeyDown); window.addEventListener('keyup', onKeyUp); }
    new GLTFLoader().load('/models/Unigate_campuss_v2.glb', ({ scene: campus }) => {
      const bounds = new THREE.Box3().setFromObject(campus); const size = bounds.getSize(new THREE.Vector3()); const center = bounds.getCenter(new THREE.Vector3());
      const scale = 32 / Math.max(size.x, size.y, size.z); campus.position.sub(center); campus.scale.setScalar(scale); campus.position.y -= bounds.min.y * scale + center.y * scale;
      moveBounds = { x: size.x * scale * .46, z: size.z * scale * .46 };
      if (immersive) { const grass = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshStandardMaterial({ color: '#486345', roughness: 1 })); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.12; grass.frustumCulled = false; scene.add(grass); camera.lookAt(0, 1.6, 0); }
      scene.add(campus); controls.target.set(0, size.y * scale * .16, 0); setStatus('Campus prêt');
    }, undefined, () => setStatus('Impossible de charger le modèle 3D'));
    const resize = () => { const w = root.clientWidth, h = root.clientHeight; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h); }; const observer = new ResizeObserver(resize); observer.observe(root); resize();
    let previous = performance.now(); let frame; const render = now => { frame = requestAnimationFrame(render); const delta=Math.min((now-previous)/1000,.05);previous=now;
      if (immersive) { if (controls.isLocked) { const direction=new THREE.Vector3(Number(held.has('KeyD'))-Number(held.has('KeyA')),0,Number(held.has('KeyS'))-Number(held.has('KeyW')));if(direction.lengthSq()){direction.normalize();const speed=(held.has('ShiftLeft')||held.has('ShiftRight')?8:4)*delta;controls.moveRight(direction.x*speed);controls.moveForward(direction.z*speed);}camera.position.x=THREE.MathUtils.clamp(camera.position.x,-moveBounds.x,moveBounds.x);camera.position.z=THREE.MathUtils.clamp(camera.position.z,-moveBounds.z,moveBounds.z);camera.position.y=1.7;} }
      else { controls.update(); const x=Math.max(-moveBounds.x,Math.min(moveBounds.x,controls.target.x));const z=Math.max(-moveBounds.z,Math.min(moveBounds.z,controls.target.z));const dx=x-controls.target.x,dz=z-controls.target.z;if(dx||dz){controls.target.x=x;controls.target.z=z;camera.position.x+=dx;camera.position.z+=dz;} }
      renderer.render(scene,camera); }; frame=requestAnimationFrame(render);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); controls.dispose(); if(immersive){renderer.domElement.removeEventListener('click',lockPointer);window.removeEventListener('keydown',onKeyDown);window.removeEventListener('keyup',onKeyUp);}renderer.dispose(); root.removeChild(renderer.domElement); };
  }, [immersive]);
  return <div className={`scene ${immersive?'first-person-scene':''}`} ref={host}>{!immersive&&<><div className="scene-status"><i />{status}</div><div className="scene-hint">Glisser pour se déplacer <span>·</span> Molette pour zoomer</div></>}</div>;
}
