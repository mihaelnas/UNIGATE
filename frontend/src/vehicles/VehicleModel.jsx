import { useMemo } from 'react';
import * as THREE from 'three';

/** Lightweight procedural vehicle, aligned with its forward direction along -Z. */
export default function VehicleModel({ color = '#b89543', scale = 1, ...props }) {
  const paint = useMemo(() => new THREE.MeshStandardMaterial({ color, roughness: 0.48, metalness: 0.16 }), [color]);
  const glass = useMemo(() => new THREE.MeshStandardMaterial({ color: '#52747a', roughness: 0.24, metalness: 0.12 }), []);
  const rubber = useMemo(() => new THREE.MeshStandardMaterial({ color: '#202522', roughness: 0.88 }), []);
  const hub = useMemo(() => new THREE.MeshStandardMaterial({ color: '#b6b8ad', roughness: 0.35, metalness: 0.58 }), []);
  const lamp = useMemo(() => new THREE.MeshStandardMaterial({ color: '#f5d783', emissive: '#c08b2e', emissiveIntensity: 0.25 }), []);
  const rearLamp = useMemo(() => new THREE.MeshStandardMaterial({ color: '#a83f32', emissive: '#781d18', emissiveIntensity: 0.2 }), []);
  const bodyGeometry = useMemo(() => new THREE.BoxGeometry(1.8, 0.48, 3.5), []);
  const hoodGeometry = useMemo(() => new THREE.BoxGeometry(1.72, 0.2, 0.76), []);
  const cabinGeometry = useMemo(() => new THREE.BoxGeometry(1.48, 0.62, 1.82), []);
  const roofGeometry = useMemo(() => new THREE.BoxGeometry(1.42, 0.09, 1.65), []);
  const wheelGeometry = useMemo(() => new THREE.CylinderGeometry(0.35, 0.35, 0.2, 16), []);
  const hubGeometry = useMemo(() => new THREE.CylinderGeometry(0.17, 0.17, 0.205, 12), []);
  const detailsGeometry = useMemo(() => new THREE.BoxGeometry(0.3, 0.11, 0.08), []);

  return <group {...props} scale={scale}>
    {/* Lower shell and hood */}
    <mesh geometry={bodyGeometry} material={paint} position={[0, 0.57, 0]} castShadow receiveShadow />
    <mesh geometry={hoodGeometry} material={paint} position={[0, 0.83, -1.18]} castShadow />
    {/* Cabin, with a slim roof line */}
    <mesh geometry={cabinGeometry} material={glass} position={[0, 1.02, 0.08]} castShadow />
    <mesh geometry={roofGeometry} material={paint} position={[0, 1.35, 0.08]} castShadow />
    {/* Wheels and simple silver hubs */}
    {[-1, 1].flatMap(side => [-1.08, 1.08].map(z => <group key={`${side}-${z}`} position={[side * 0.9, 0.38, z]} rotation={[0, 0, Math.PI / 2]}>
      <mesh geometry={wheelGeometry} material={rubber} castShadow />
      <mesh geometry={hubGeometry} material={hub} position={[0, side * 0.106, 0]} />
    </group>))}
    {/* Headlights and rear lights */}
    {[-0.62, 0.62].map(x => <group key={x}>
      <mesh geometry={detailsGeometry} material={lamp} position={[x, 0.67, -1.77]} />
      <mesh geometry={detailsGeometry} material={rearLamp} position={[x, 0.67, 1.77]} />
    </group>)}
  </group>;
}
