import { useEffect, useRef } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import Simulation3D from './Simulation3D';

function CameraController({ controlsRef }: { controlsRef: React.RefObject<any> }) {
  const { camera } = useThree();
  const baseDistanceRef = useRef<number>(Math.hypot(0, 620, 640));

  useEffect(() => {
    const sim = ((window as any).__AMR_SIM__ = (window as any).__AMR_SIM__ || {});

    const getControlsTarget = () => {
      return controlsRef.current?.target
        ? (controlsRef.current.target as THREE.Vector3)
        : new THREE.Vector3(0, 0, 0);
    };

    const getZoomFactor = () => {
      const target = getControlsTarget();
      const dist = camera.position.distanceTo(target);
      if (dist <= 1) return 1;
      return Math.min(3.5, Math.max(0.4, baseDistanceRef.current / dist));
    };

    const syncZoomDisplay = (factor: number) => {
      const pct = Math.round(factor * 100);
      const vp = document.getElementById('viewport-zoom-indicator');
      if (vp) vp.textContent = `${pct}%`;
      const nav = document.getElementById('nav-zoom-label');
      if (nav) nav.textContent = `Zoom: ${pct}%`;
    };

    const setZoomFactor = (factor: number) => {
      const clamped = Math.min(3.5, Math.max(0.4, factor));
      const target = getControlsTarget();
      const dir = new THREE.Vector3().subVectors(camera.position, target);
      if (dir.lengthSq() < 0.001) dir.set(0, 620, 640);
      dir.normalize().multiplyScalar(baseDistanceRef.current / clamped);
      camera.position.copy(target).add(dir);
      camera.updateProjectionMatrix();
      controlsRef.current?.update();
      syncZoomDisplay(clamped);
      return clamped;
    };

    sim.camera3D = {
      getZoomFactor,
      setZoomFactor,
      syncZoomDisplay,
      zoomIn: () => setZoomFactor(getZoomFactor() + 0.25),
      zoomOut: () => setZoomFactor(getZoomFactor() - 0.25),
      reset: () => {
        camera.position.set(0, 620, 640);
        if (controlsRef.current) {
          controlsRef.current.target.set(0, 0, 0);
          controlsRef.current.update();
        }
        syncZoomDisplay(1.0);
      },
      setPanMode: (isPan: boolean) => {
        if (controlsRef.current) {
          controlsRef.current.mouseButtons = {
            LEFT: isPan ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
            MIDDLE: THREE.MOUSE.DOLLY,
            RIGHT: THREE.MOUSE.PAN,
          };
        }
      },
    };
  }, [camera, controlsRef]);

  return null;
}

export default function App() {
  const controlsRef = useRef<any>(null);

  const handleControlsChange = () => {
    const cam3d = (window as any).__AMR_SIM__?.camera3D;
    if (cam3d?.getZoomFactor && cam3d?.syncZoomDisplay) {
      cam3d.syncZoomDisplay(cam3d.getZoomFactor());
    }
  };

  return (
    <Canvas camera={{ position: [0, 620, 640], fov: 48, near: 1, far: 10000 }} shadows dpr={[1, 2]}>
      <color attach="background" args={['#0d1016']} />
      <fog attach="fog" args={['#0d1016', 1600, 4200]} />
      <ambientLight intensity={0.65} />
      <hemisphereLight args={['#e2e8f0', '#1e293b', 0.6]} />
      <directionalLight
        position={[450, 1200, 650]}
        intensity={1.55}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-750}
        shadow-camera-right={750}
        shadow-camera-top={550}
        shadow-camera-bottom={-550}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-500, 600, -400]} intensity={0.45} color="#93c5fd" />

      <Simulation3D />
      <CameraController controlsRef={controlsRef} />

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        target={[0, 0, 0]}
        minDistance={220}
        maxDistance={2400}
        maxPolarAngle={Math.PI / 2 - 0.06}
        onChange={handleControlsChange}
      />
    </Canvas>
  );
}
