import React, { useMemo, useRef, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';

const labelTextureCache = new Map<string, THREE.CanvasTexture>();

function getLabelTexture(text: string, accent: string, bg = 'rgba(13, 17, 24, 0.92)') {
  const key = `${text}|${accent}|${bg}`;
  const cached = labelTextureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const font = '600 26px "Inter", system-ui, -apple-system, sans-serif';
  ctx.font = font;
  const textW = Math.ceil(ctx.measureText(text).width);
  const padX = 22;
  const width = Math.max(120, textW + padX * 2);
  const height = 52;

  canvas.width = width;
  canvas.height = height;

  // Rounded pill background
  const r = 12;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(r, 2);
  ctx.lineTo(width - r, 2);
  ctx.quadraticCurveTo(width - 2, 2, width - 2, r);
  ctx.lineTo(width - 2, height - r);
  ctx.quadraticCurveTo(width - 2, height - 2, width - r, height - 2);
  ctx.lineTo(r, height - 2);
  ctx.quadraticCurveTo(2, height - 2, 2, height - r);
  ctx.lineTo(2, r);
  ctx.quadraticCurveTo(2, 2, r, 2);
  ctx.closePath();
  ctx.fill();

  // Accent border
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Colored left indicator dot
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(18, height / 2, 6, 0, Math.PI * 2);
  ctx.fill();

  // Crisp text
  ctx.font = font;
  ctx.fillStyle = '#f8fafc';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(text, 32, height / 2 + 1);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  labelTextureCache.set(key, texture);
  return texture;
}

function LabelBadge({
  text,
  accent,
  position,
  scaleHeight = 14,
}: {
  text: string;
  accent: string;
  position: [number, number, number];
  scaleHeight?: number;
}) {
  const texture = useMemo(() => getLabelTexture(text, accent), [text, accent]);
  const aspect = texture.image ? texture.image.width / texture.image.height : 3;

  return (
    <sprite position={position} scale={[scaleHeight * aspect, scaleHeight, 1]}>
      <spriteMaterial map={texture} transparent depthTest={false} depthWrite={false} />
    </sprite>
  );
}

export default function Simulation3D() {
  const [racks, setRacks] = useState<any[]>([]);
  const [worldW, setWorldW] = useState(1200);
  const [worldH, setWorldH] = useState(800);
  const [cellSize, setCellSize] = useState(25);

  useEffect(() => {
    const sync = () => {
      const sim = (window as any).__AMR_SIM__;
      if (sim && sim.racks && sim.racks.length > 0) {
        setRacks(sim.racks);
        setWorldW(sim.WORLD_W || 1200);
        setWorldH(sim.WORLD_H || 800);
        setCellSize(sim.CELL_SIZE || 25);
        return true;
      }
      return false;
    };
    if (sync()) return;
    const interval = setInterval(() => {
      if (sync()) clearInterval(interval);
    }, 250);
    return () => clearInterval(interval);
  }, []);

  const floorGridGeom = useMemo(() => {
    const pts: number[] = [];
    for (let x = 0; x <= worldW; x += cellSize) {
      pts.push(x, 0.25, 0, x, 0.25, worldH);
    }
    for (let z = 0; z <= worldH; z += cellSize) {
      pts.push(0, 0.25, z, worldW, 0.25, z);
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return geom;
  }, [worldW, worldH, cellSize]);

  return (
    <group position={[-worldW / 2, 0, -worldH / 2]}>
      {/* Studio Backdrop */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[worldW / 2, -3, worldH / 2]}>
        <planeGeometry args={[8000, 8000]} />
        <meshStandardMaterial color="#0d1016" roughness={1} metalness={0} />
      </mesh>

      {/* Warehouse Concrete Epoxy Slab */}
      <mesh position={[worldW / 2, -1.5, worldH / 2]} receiveShadow>
        <boxGeometry args={[worldW, 3, worldH]} />
        <meshStandardMaterial color="#171d27" roughness={0.86} metalness={0.08} />
      </mesh>

      {/* Subtle Color-Coded Operational Floor Zones */}
      {/* Inbound Pickup Bay Zone (Left) */}
      <mesh position={[2.5 * cellSize, 0.15, worldH / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[4 * cellSize, worldH - cellSize * 4]} />
        <meshStandardMaterial color="#064e3b" transparent opacity={0.28} roughness={0.9} />
      </mesh>
      {/* Outbound Dropoff Dock Zone (Right) */}
      <mesh position={[worldW - 2.5 * cellSize, 0.15, worldH / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[4 * cellSize, worldH - cellSize * 4]} />
        <meshStandardMaterial color="#4c1d95" transparent opacity={0.28} roughness={0.9} />
      </mesh>
      {/* Power / Charging Bay Zone (Bottom) */}
      <mesh position={[worldW / 2, 0.15, 29.5 * cellSize]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[18 * cellSize, 3.2 * cellSize]} />
        <meshStandardMaterial color="#0c4a6e" transparent opacity={0.32} roughness={0.9} />
      </mesh>

      {/* Click Interceptor Plane for 3D Floor Tools */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[worldW / 2, 0.5, worldH / 2]}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          const sim = (window as any).__AMR_SIM__;
          const tool = sim?.getActiveTool ? sim.getActiveTool() : 'select';
          if (tool === 'pan') return;
          const pt = e.point;
          const x = pt.x + worldW / 2;
          const y = pt.z + worldH / 2;
          if (sim && sim.handlePointerDown) {
            if (tool !== 'select') {
              e.stopPropagation();
            }
            sim.handlePointerDown(x, y);
            if (tool === 'draw' || tool === 'erase') {
              try {
                (e.target as any).setPointerCapture(e.pointerId);
              } catch (_) {}
            }
          }
        }}
        onPointerMove={(e) => {
          const sim = (window as any).__AMR_SIM__;
          const tool = sim?.getActiveTool ? sim.getActiveTool() : 'select';
          if (tool !== 'draw' && tool !== 'erase') return;
          const pt = e.point;
          const x = pt.x + worldW / 2;
          const y = pt.z + worldH / 2;
          if (sim && sim.handlePointerMove) {
            sim.handlePointerMove(x, y);
          }
        }}
        onPointerUp={(e) => {
          const sim = (window as any).__AMR_SIM__;
          if (sim && sim.handlePointerUp) {
            sim.handlePointerUp();
            try {
              (e.target as any).releasePointerCapture(e.pointerId);
            } catch (_) {}
          }
        }}
        onContextMenu={(e) => {
          e.stopPropagation();
          const pt = e.point;
          const x = pt.x + worldW / 2;
          const y = pt.z + worldH / 2;
          const sim = (window as any).__AMR_SIM__;
          if (sim && sim.handleRightClick) {
            sim.handleRightClick(x, y);
          }
        }}
      >
        <planeGeometry args={[worldW, worldH]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>

      {/* Bounded Warehouse Grid */}
      <lineSegments geometry={floorGridGeom}>
        <lineBasicMaterial color="#252e3e" transparent opacity={0.65} />
      </lineSegments>

      {/* Perimeter Curb Walls */}
      <PerimeterWalls worldW={worldW} worldH={worldH} />

      {/* Transit Corridor Markings & Central Junction Box */}
      <WarehouseLaneMarkings worldW={worldW} worldH={worldH} cellSize={cellSize} />

      {/* Color-Coded Warehouse Racks with Name Labels */}
      {racks.map((rack, i) => (
        <RackUnit key={`rack-${i}`} rack={rack} cellSize={cellSize} />
      ))}

      {/* Pickup, Dropoff, Power & Custom Stations with Name Labels */}
      <DynamicStations cellSize={cellSize} />

      {/* Dynamic Obstacles */}
      <DynamicObstacles />

      {/* Fleet AMRs */}
      <DynamicFleet />
    </group>
  );
}

function PerimeterWalls({ worldW, worldH }: { worldW: number; worldH: number }) {
  const wallH = 14;
  const thick = 8;
  return (
    <group>
      <mesh position={[worldW / 2, wallH / 2, -thick / 2]} castShadow receiveShadow>
        <boxGeometry args={[worldW + thick * 2, wallH, thick]} />
        <meshStandardMaterial color="#222a38" roughness={0.82} metalness={0.25} />
      </mesh>
      <mesh position={[worldW / 2, wallH / 2, worldH + thick / 2]} castShadow receiveShadow>
        <boxGeometry args={[worldW + thick * 2, wallH, thick]} />
        <meshStandardMaterial color="#222a38" roughness={0.82} metalness={0.25} />
      </mesh>
      <mesh position={[-thick / 2, wallH / 2, worldH / 2]} castShadow receiveShadow>
        <boxGeometry args={[thick, wallH, worldH]} />
        <meshStandardMaterial color="#222a38" roughness={0.82} metalness={0.25} />
      </mesh>
      <mesh position={[worldW + thick / 2, wallH / 2, worldH / 2]} castShadow receiveShadow>
        <boxGeometry args={[thick, wallH, worldH]} />
        <meshStandardMaterial color="#222a38" roughness={0.82} metalness={0.25} />
      </mesh>
    </group>
  );
}

function WarehouseLaneMarkings({ worldW, worldH, cellSize }: { worldW: number; worldH: number; cellSize: number }) {
  const midX = 24 * cellSize + cellSize / 2;
  const midZ = 14 * cellSize + cellSize / 2;

  return (
    <group>
      <mesh position={[worldW / 2, 0.35, midZ]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[worldW - cellSize * 6, 3]} />
        <meshBasicMaterial color="#475569" transparent opacity={0.65} />
      </mesh>
      <mesh position={[midX, 0.35, worldH / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3, worldH - cellSize * 4]} />
        <meshBasicMaterial color="#475569" transparent opacity={0.65} />
      </mesh>
      <mesh position={[midX, 0.4, midZ]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[cellSize * 1.45, cellSize * 1.68, 4]} />
        <meshBasicMaterial color="#f59e0b" transparent opacity={0.55} />
      </mesh>
    </group>
  );
}

function RackUnit({ rack, cellSize }: { rack: any; cellSize: number }) {
  const cols = rack.c2 - rack.c1 + 1;
  const rows = rack.r2 - rack.r1 + 1;
  const width = cols * cellSize;
  const depth = rows * cellSize;
  const x = rack.c1 * cellSize + width / 2;
  const z = rack.r1 * cellSize + depth / 2;
  const height = 42;
  const postW = 3;

  // Color-code racks by left (Inbound storage) vs right (Outbound storage) warehouse zones
  const isLeftWing = rack.c1 < 24;
  const frameColor = isLeftWing ? '#2563eb' : '#6366f1';
  const deckColor = isLeftWing ? '#1e3a5f' : '#2e2b59';
  const beamTrim = isLeftWing ? '#38bdf8' : '#a78bfa';

  const cornerOffsets: [number, number][] = [
    [-width / 2 + 2.5, -depth / 2 + 2.5],
    [width / 2 - 2.5, -depth / 2 + 2.5],
    [-width / 2 + 2.5, depth / 2 - 2.5],
    [width / 2 - 2.5, depth / 2 - 2.5],
  ];

  const pallets = useMemo(() => {
    const items: { px: number; py: number; pz: number; pw: number; pd: number; shade: string }[] = [];
    const shades = isLeftWing
      ? ['#0d9488', '#b45309', '#475569', '#0284c7']
      : ['#7c3aed', '#c2410c', '#475569', '#4f46e5'];
    for (let c = 0; c < cols; c += 2) {
      for (let r = 0; r < rows; r += 2) {
        const px = -width / 2 + (c + 1) * cellSize;
        const pz = -depth / 2 + (r + 1) * cellSize;
        if (Math.abs(px) < width / 2 - 4 && Math.abs(pz) < depth / 2 - 4) {
          items.push({ px, py: 10, pz, pw: cellSize * 1.45, pd: cellSize * 1.45, shade: shades[(c + r) % shades.length] });
          items.push({ px, py: 28, pz, pw: cellSize * 1.45, pd: cellSize * 1.45, shade: shades[(c + r + 1) % shades.length] });
        }
      }
    }
    return items;
  }, [cols, rows, width, depth, cellSize, isLeftWing]);

  return (
    <group position={[x, 0, z]}>
      {/* Base Plinth */}
      <mesh position={[0, 1.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[width - 2, 3, depth - 2]} />
        <meshStandardMaterial color="#1c2536" roughness={0.82} metalness={0.25} />
      </mesh>

      {/* Mid & Top Shelf Decks */}
      <mesh position={[0, 20, 0]} castShadow receiveShadow>
        <boxGeometry args={[width - 3, 2.5, depth - 3]} />
        <meshStandardMaterial color={deckColor} roughness={0.68} metalness={0.35} />
      </mesh>
      <mesh position={[0, height - 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width - 2, 3, depth - 2]} />
        <meshStandardMaterial color={deckColor} roughness={0.65} metalness={0.35} />
      </mesh>

      {/* Front & Back Color-Coded Safety Beams */}
      <mesh position={[0, height - 0.3, depth / 2 - 1.5]}>
        <boxGeometry args={[width - 2, 1.2, 1.5]} />
        <meshStandardMaterial color={beamTrim} roughness={0.4} metalness={0.3} />
      </mesh>
      <mesh position={[0, height - 0.3, -depth / 2 + 1.5]}>
        <boxGeometry args={[width - 2, 1.2, 1.5]} />
        <meshStandardMaterial color={beamTrim} roughness={0.4} metalness={0.3} />
      </mesh>

      {/* Steel Corner Uprights */}
      {cornerOffsets.map(([ox, oz], idx) => (
        <mesh key={idx} position={[ox, height / 2, oz]} castShadow>
          <boxGeometry args={[postW, height, postW]} />
          <meshStandardMaterial color={frameColor} roughness={0.45} metalness={0.55} />
        </mesh>
      ))}

      {/* Colored Pallet Cargo Boxes */}
      {pallets.map((p, idx) => (
        <mesh key={idx} position={[p.px, p.py, p.pz]} castShadow receiveShadow>
          <boxGeometry args={[p.pw, 12, p.pd]} />
          <meshStandardMaterial color={p.shade} roughness={0.72} metalness={0.14} />
        </mesh>
      ))}

      {/* Warehouse Rack Name Badge */}
      <LabelBadge text={rack.label || 'WAREHOUSE'} accent={beamTrim} position={[0, height + 12, 0]} scaleHeight={14} />
    </group>
  );
}

function getStationDisplayLabel(id: string, st: any): string {
  if (st.custom && st.name) return st.name.toUpperCase();
  if (id === 'PICKUP_1') return 'PICKUP 1';
  if (id === 'PICKUP_2') return 'PICKUP 2';
  if (id === 'PICKUP_3') return 'PICKUP 3';
  if (id === 'DROPOFF_1') return 'DROP 1';
  if (id === 'DROPOFF_2') return 'DROP 2';
  if (id === 'DROPOFF_3') return 'DROP 3';
  if (id === 'CHARGE_1') return 'POWER 1';
  if (id === 'CHARGE_2') return 'POWER 2';
  if (id === 'JUNCTION_CENTRAL') return 'MAIN JUNCTION';
  return (st.name || id).toUpperCase();
}

function DynamicStations({ cellSize }: { cellSize: number }) {
  const [stationEntries, setStationEntries] = useState<[string, any][]>([]);
  const sigRef = useRef<string>('');

  useEffect(() => {
    const syncStations = () => {
      const stations = (window as any).__AMR_SIM__?.STATIONS || {};
      const entries = Object.entries(stations);
      const sig = entries.map(([k, v]: [string, any]) => `${k}:${v?.col}:${v?.row}:${v?.type}:${v?.name}`).join('|');
      if (sig !== sigRef.current) {
        sigRef.current = sig;
        setStationEntries(entries.map(([k, v]: [string, any]) => [k, { ...v }]));
      }
    };
    syncStations();
    const interval = setInterval(syncStations, 250);
    return () => clearInterval(interval);
  }, []);

  return (
    <group>
      {stationEntries.map(([id, st]) => {
        const x = (st.col !== undefined ? st.col : st.c) * cellSize + cellSize / 2;
        const z = (st.row !== undefined ? st.row : st.r) * cellSize + cellSize / 2;
        const color =
          st.type === 'pickup'
            ? '#10b981'
            : st.type === 'dropoff'
            ? '#a855f7'
            : st.type === 'charge'
            ? '#06b6d4'
            : '#f59e0b';
        const label = getStationDisplayLabel(id, st);
        return <StationPad key={id} x={x} z={z} cellSize={cellSize} color={color} type={st.type} label={label} />;
      })}
    </group>
  );
}

function StationPad({
  x,
  z,
  cellSize,
  color,
  type,
  label,
}: {
  x: number;
  z: number;
  cellSize: number;
  color: string;
  type: string;
  label: string;
}) {
  const size = cellSize * 2;
  const deckTint =
    type === 'pickup'
      ? '#064e3b'
      : type === 'dropoff'
      ? '#3b0764'
      : type === 'charge'
      ? '#083344'
      : '#451a03';

  return (
    <group position={[x, 0, z]}>
      {/* Colored Station Base Platform */}
      <mesh position={[0, 1.2, 0]} receiveShadow castShadow>
        <boxGeometry args={[size, 2.4, size]} />
        <meshStandardMaterial color={deckTint} roughness={0.62} metalness={0.25} />
      </mesh>
      {/* Bright Color Trim Frame */}
      <mesh position={[0, 2.55, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[size * 0.42, size * 0.5, 4]} />
        <meshBasicMaterial color={color} transparent opacity={0.95} />
      </mesh>

      {/* Station Type Hardware Silhouette */}
      {type === 'charge' ? (
        <group>
          <mesh position={[-size * 0.32, 8, -size * 0.32]} castShadow>
            <boxGeometry args={[5, 14, 5]} />
            <meshStandardMaterial color="#0284c7" roughness={0.35} metalness={0.4} />
          </mesh>
          <mesh position={[size * 0.32, 8, -size * 0.32]} castShadow>
            <boxGeometry args={[5, 14, 5]} />
            <meshStandardMaterial color="#0284c7" roughness={0.35} metalness={0.4} />
          </mesh>
          <mesh position={[0, 2.7, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[7, 11, 20]} />
            <meshBasicMaterial color="#22d3ee" />
          </mesh>
        </group>
      ) : (
        <mesh position={[0, 3, 0]}>
          <cylinderGeometry args={[4.5, 5.2, 2.4, 16]} />
          <meshStandardMaterial color={color} roughness={0.38} metalness={0.3} />
        </mesh>
      )}

      {/* Station Name Badge */}
      <LabelBadge text={label} accent={color} position={[0, 22, 0]} scaleHeight={13} />
    </group>
  );
}

function DynamicObstacles() {
  const [obstacles, setObstacles] = useState<number[]>([]);
  const [cellSize, setCellSize] = useState(25);
  const [gridCols, setGridCols] = useState(48);
  const sigRef = useRef<string>('');

  useEffect(() => {
    const interval = setInterval(() => {
      const sim = (window as any).__AMR_SIM__;
      if (sim && sim.dynamicObstacles) {
        const arr = Array.from(sim.dynamicObstacles as Set<number>).sort((a, b) => a - b);
        const sig = arr.join(',');
        if (sig !== sigRef.current) {
          sigRef.current = sig;
          setObstacles(arr);
          setCellSize(sim.CELL_SIZE || 25);
          setGridCols(sim.GRID_COLS || 48);
        }
      }
    }, 120);
    return () => clearInterval(interval);
  }, []);

  return (
    <group>
      {obstacles.map((idx) => {
        const c = idx % gridCols;
        const r = Math.floor(idx / gridCols);
        const x = c * cellSize + cellSize / 2;
        const z = r * cellSize + cellSize / 2;
        return <ObstacleBarrier key={`obs-${idx}`} x={x} z={z} cellSize={cellSize} />;
      })}
    </group>
  );
}

function ObstacleBarrier({ x, z, cellSize }: { x: number; z: number; cellSize: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 1, 0]} receiveShadow>
        <boxGeometry args={[cellSize * 0.9, 2, cellSize * 0.9]} />
        <meshStandardMaterial color="#7f1d1d" roughness={0.8} />
      </mesh>
      <mesh position={[0, 7, 0]} castShadow>
        <cylinderGeometry args={[3, 7, 12, 12]} />
        <meshStandardMaterial color="#ef4444" roughness={0.45} metalness={0.15} />
      </mesh>
      <mesh position={[0, 8, 0]}>
        <cylinderGeometry args={[4.4, 5.2, 2.5, 12]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.4} />
      </mesh>
    </group>
  );
}

function DynamicFleet() {
  const [fleetCount, setFleetCount] = useState(0);
  const [layers, setLayers] = useState({
    nav: false,
    p2p: true,
    traj: false,
    halos: false,
  });

  useEffect(() => {
    const interval = setInterval(() => {
      const sim = (window as any).__AMR_SIM__;
      if (sim) {
        if (sim.fleet && sim.fleet.length !== fleetCount) {
          setFleetCount(sim.fleet.length);
        }
        setLayers({
          nav: sim.getShowAllNav ? sim.getShowAllNav() : false,
          p2p: sim.getShowP2PMesh ? sim.getShowP2PMesh() : true,
          traj: sim.getShowTrajectories ? sim.getShowTrajectories() : false,
          halos: sim.getShowHalos ? sim.getShowHalos() : false,
        });
      }
    }, 100);
    return () => clearInterval(interval);
  }, [fleetCount]);

  const amrs = (window as any).__AMR_SIM__?.fleet || [];

  return (
    <group>
      {amrs.map((amr: any, i: number) => (
        <AMRNode key={amr.id || i} amr={amr} layers={layers} allAmrs={amrs} />
      ))}
    </group>
  );
}

function AMRNode({ amr, layers, allAmrs }: { amr: any; layers: any; allAmrs: any[] }) {
  const meshRef = useRef<THREE.Group>(null);
  const lidarRef = useRef<THREE.Mesh>(null);
  const pathLineRef = useRef<any>(null);
  const trajLineRef = useRef<any>(null);

  const color =
    amr.color ||
    (amr.id === 'AMR-01'
      ? '#06b6d4'
      : amr.id === 'AMR-02'
      ? '#f59e0b'
      : amr.id === 'AMR-03'
      ? '#10b981'
      : '#a855f7');

  const stateColor =
    amr.state === 'YIELDING'
      ? '#f59e0b'
      : amr.state === 'BLOCKED'
      ? '#ef4444'
      : amr.state === 'DETOURING'
      ? '#818cf8'
      : amr.state === 'CHARGING'
      ? '#38bdf8'
      : '#10b981';

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (meshRef.current) {
      meshRef.current.position.set(amr.x || 0, 0, amr.y || 0);
      meshRef.current.rotation.y = -(amr.heading || 0);
    }

    if (lidarRef.current) {
      lidarRef.current.rotation.y = t * 5;
    }

    if (pathLineRef.current && layers.nav && amr.path) {
      const pts = [];
      pts.push(amr.x, 2, amr.y);
      for (let i = amr.pathIndex; i < amr.path.length; i++) {
        pts.push(amr.path[i].x, 2, amr.path[i].y);
      }
      if (pts.length >= 6) {
        pathLineRef.current.geometry.setPositions(pts);
        pathLineRef.current.visible = true;
      } else {
        pathLineRef.current.visible = false;
      }
    } else if (pathLineRef.current) {
      pathLineRef.current.visible = false;
    }

    if (trajLineRef.current && layers.traj && amr.predictedHorizon) {
      const pts = [];
      for (let i = 0; i < amr.predictedHorizon.length; i++) {
        pts.push(amr.predictedHorizon[i].x, 2.5, amr.predictedHorizon[i].y);
      }
      if (pts.length >= 6) {
        trajLineRef.current.geometry.setPositions(pts);
        trajLineRef.current.visible = true;
      } else {
        trajLineRef.current.visible = false;
      }
    } else if (trajLineRef.current) {
      trajLineRef.current.visible = false;
    }
  });

  const p2pLines: [number, number, number][][] = [];
  if (layers.p2p) {
    const commsRadius = (window as any).__AMR_SIM__?.getSystemParameters
      ? (window as any).__AMR_SIM__.getSystemParameters().commsRadius
      : 180;
    for (const other of allAmrs) {
      if (other.id !== amr.id) {
        const dx = amr.x - other.x;
        const dy = amr.y - other.y;
        if (Math.sqrt(dx * dx + dy * dy) <= commsRadius) {
          p2pLines.push([
            [amr.x, 16, amr.y],
            [other.x, 16, other.y],
          ]);
        }
      }
    }
  }

  return (
    <>
      <group ref={meshRef}>
        {/* Lower Drive Skirt */}
        <mesh castShadow receiveShadow position={[0, 4.5, 0]}>
          <boxGeometry args={[24, 5, 16]} />
          <meshStandardMaterial color="#111827" roughness={0.65} metalness={0.4} />
        </mesh>

        {/* 4 Wheel Housings */}
        {[
          [7, 2.5, 8.2],
          [7, 2.5, -8.2],
          [-7, 2.5, 8.2],
          [-7, 2.5, -8.2],
        ].map(([wx, wy, wz], idx) => (
          <mesh key={idx} position={[wx, wy, wz]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[2.5, 2.5, 1.8, 12]} />
            <meshStandardMaterial color="#090d14" roughness={0.9} />
          </mesh>
        ))}

        {/* Painted Upper Deck */}
        <mesh castShadow receiveShadow position={[0, 8.8, 0]}>
          <boxGeometry args={[22, 4, 14.5]} />
          <meshStandardMaterial color={color} roughness={0.42} metalness={0.28} />
        </mesh>

        {/* Front Headlight Bar */}
        <mesh position={[11.2, 6, 0]}>
          <boxGeometry args={[0.8, 2, 10]} />
          <meshBasicMaterial color="#f8fafc" />
        </mesh>

        {/* Rear State Indicator Bar */}
        <mesh position={[-11.2, 6, 0]}>
          <boxGeometry args={[0.8, 2, 10]} />
          <meshBasicMaterial color={stateColor} />
        </mesh>

        {/* Smart Tote Payload */}
        {amr.carryingPayload && (
          <mesh castShadow position={[-2.5, 14, 0]}>
            <boxGeometry args={[12, 6.5, 11]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.7} metalness={0.1} />
          </mesh>
        )}

        {/* LiDAR Dome */}
        <mesh ref={lidarRef} castShadow position={[6.5, 12.2, 0]}>
          <cylinderGeometry args={[2.8, 3.2, 3, 10]} />
          <meshStandardMaterial color="#1e293b" roughness={0.35} metalness={0.6} />
        </mesh>
        <mesh position={[6.5, 13.9, 0]}>
          <cylinderGeometry args={[2.4, 2.4, 0.6, 12]} />
          <meshBasicMaterial color={stateColor} />
        </mesh>

        {/* AMR Callsign Badge */}
        <LabelBadge text={amr.id} accent={color} position={[0, 26, 0]} scaleHeight={11} />
      </group>

      <Line ref={pathLineRef} points={[[0, 0, 0], [0, 0, 0]]} color={color} lineWidth={1.6} transparent opacity={0.75} dashed={true} />
      <Line ref={trajLineRef} points={[[0, 0, 0], [0, 0, 0]]} color={stateColor} lineWidth={2} transparent opacity={0.85} />

      {p2pLines.map((pts: any, idx) => (
        <Line key={`p2p-${amr.id}-${idx}`} points={pts} color="#38bdf8" lineWidth={1.1} transparent opacity={0.4} />
      ))}
    </>
  );
}
