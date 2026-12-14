import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
const h = Math.PI / 2;
const angles: [number, number, number][] = [
  [0, 0, 0],
  [-h, 0, 0],
  [0, h, 0],
  [0, -h, 0],
  [h, 0, 0],
  [0, Math.PI, 0],
];
const dots = [
  [4],
  [0, 8],
  [0, 4, 8],
  [0, 2, 6, 8],
  [0, 2, 4, 6, 8],
  [0, 2, 3, 5, 6, 8],
];
function Cube({ value }: { value: number }) {
  const ref = useRef<Group>(null),
    time = useRef(0);
  useFrame(({ invalidate }, delta) => {
    if (!ref.current) return;
    time.current = Math.min(0.86, time.current + Math.min(delta, 0.035));
    const t = time.current / 0.86,
      p = 1 - (1 - t) ** 3,
      [x, y] = angles[value - 1];
    ref.current.rotation.set(-x + 4 * Math.PI * p, -y + 6 * Math.PI * p, 0);
    ref.current.position.y =
      t < 0.7 ? 4 * t * (0.7 - t) : 2 * (t - 0.7) * (1 - t);
    if (t < 1) invalidate();
  });
  return (
    <group ref={ref}>
      <mesh>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#c6f9ff" />
      </mesh>
      {angles.map((rotation, i) => (
        <group key={i} rotation={rotation}>
          {dots[i].map((d) => (
            <mesh
              key={d}
              position={[
                ((d % 3) - 1) * 0.28,
                (Math.floor(d / 3) - 1) * 0.28,
                0.503,
              ]}
            >
              <circleGeometry args={[0.09, 20]} />
              <meshBasicMaterial color="#142144" />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
export default function Die({ value, roll }: { value: number; roll: number }) {
  return (
    <Canvas
      frameloop="demand"
      camera={{ position: [0, 0, 3.3], fov: 36 }}
      dpr={[1, 1.5]}
    >
      <ambientLight intensity={1.7} />
      <directionalLight position={[3, 4, 6]} intensity={2} />
      <Cube key={roll} value={value} />
    </Canvas>
  );
}
