import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { heightAt, rng } from '../world/terrain'
import { live } from '../store'
import { tod } from '../night/tod'

const PLUMAGES = [
  { body: '#f5f2eb', wing: '#e3ddd3', tip: '#4a4640', breast: '#fffaf0' }, // white dove / gull
  { body: '#4a6b8c', wing: '#385470', tip: '#1f3042', breast: '#d97b43' }, // bluebird / swallow
  { body: '#6e5641', wing: '#574230', tip: '#2e2116', breast: '#cbb89d' }, // songbird / sparrow
  { body: '#e8c45a', wing: '#d4ab3b', tip: '#3a3018', breast: '#fff0b3' }, // golden finch
]

function Bird({ seed, index, total }) {
  const root = useRef()
  const leftWing = useRef()
  const rightWing = useRef()
  const tail = useRef()
  const { camera } = useThree()

  const p = PLUMAGES[seed % PLUMAGES.length]

  const st = useMemo(() => {
    const R = rng(seed * 41 + 17)
    const angle = (index / total) * Math.PI * 2 + R() * 0.6
    const radius = 8 + R() * 18
    const alt = 4.5 + R() * 6.5
    return {
      R,
      angle,
      radius,
      alt,
      angSpeed: (0.14 + R() * 0.14) * (seed % 2 === 0 ? 1 : -1),
      bobPhase: R() * Math.PI * 2,
      flapPhase: R() * Math.PI * 2,
      flapFreq: 7.5 + R() * 3.0,
      glideTimer: 1.5 + R() * 3.0,
      gliding: R() > 0.45,
      scale: 0.72 + R() * 0.35,
      centerOffset: new THREE.Vector2((R() - 0.5) * 14, -8 + (R() - 0.5) * 18),
      pos: new THREE.Vector3(Math.cos(angle) * radius, alt, Math.sin(angle) * radius),
      prevPos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
    }
  }, [seed, index, total])

  const mats = useMemo(
    () => ({
      body: new THREE.MeshStandardMaterial({ color: p.body, roughness: 0.75 }),
      wing: new THREE.MeshStandardMaterial({ color: p.wing, roughness: 0.7, side: THREE.DoubleSide }),
      tip: new THREE.MeshStandardMaterial({ color: p.tip, roughness: 0.8, side: THREE.DoubleSide }),
      breast: new THREE.MeshStandardMaterial({ color: p.breast, roughness: 0.8 }),
      beak: new THREE.MeshStandardMaterial({ color: '#e09b2d', roughness: 0.4 }),
    }),
    [p]
  )

  const wingGeo = useMemo(() => {
    const shape = new THREE.Shape()
    shape.moveTo(0, 0.05)
    shape.quadraticCurveTo(0.24, 0.14, 0.52, 0.02)
    shape.quadraticCurveTo(0.42, -0.1, 0.18, -0.11)
    shape.lineTo(0, -0.07)
    shape.closePath()
    const g = new THREE.ShapeGeometry(shape, 8)
    g.rotateX(-Math.PI / 2)
    return g
  }, [])

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const t = live.time
    if (!root.current) return

    // Birds roost/fade away at deep night
    const nightVis = 1 - THREE.MathUtils.smoothstep(tod.uNight.value, 0.65, 0.98)
    root.current.visible = nightVis > 0.02
    if (!root.current.visible) return

    st.angle += st.angSpeed * dt
    const cx = camera.position.x + st.centerOffset.x
    const cz = camera.position.z + st.centerOffset.y

    const wobbleR = st.radius + Math.sin(t * 0.45 + st.bobPhase) * 2.4
    const nx = cx + Math.cos(st.angle) * wobbleR
    const nz = cz + Math.sin(st.angle) * wobbleR
    const groundY = heightAt(nx, nz)
    const ny = Math.max(groundY + 2.4, groundY + st.alt + Math.sin(t * 0.7 + st.bobPhase) * 0.85)

    st.prevPos.copy(st.pos)
    st.pos.set(nx, ny, nz)
    st.vel.subVectors(st.pos, st.prevPos).divideScalar(Math.max(dt, 0.001))

    root.current.position.copy(st.pos)

    if (st.vel.lengthSq() > 0.0001) {
      const yaw = Math.atan2(st.vel.x, st.vel.z)
      const pitch = THREE.MathUtils.clamp(-st.vel.y * 0.18, -0.35, 0.35)
      const bank = THREE.MathUtils.clamp(-st.angSpeed * 1.4, -0.45, 0.45)
      root.current.rotation.set(pitch, yaw, bank, 'YXZ')
    }

    // Alternate between rhythmic wingbeats and smooth gliding
    st.glideTimer -= dt
    if (st.glideTimer <= 0) {
      st.gliding = !st.gliding
      st.glideTimer = st.gliding ? 1.4 + st.R() * 2.6 : 1.0 + st.R() * 2.0
    }

    let flapAngle
    if (st.gliding) {
      flapAngle = 0.14 + Math.sin(t * 1.6 + st.flapPhase) * 0.05
    } else {
      st.flapPhase += dt * st.flapFreq
      flapAngle = Math.sin(st.flapPhase) * 0.62 + 0.12
      root.current.position.y -= Math.sin(st.flapPhase) * 0.035
    }

    if (leftWing.current && rightWing.current) {
      leftWing.current.rotation.z = flapAngle
      rightWing.current.rotation.z = -flapAngle
    }
    if (tail.current) {
      tail.current.rotation.x = Math.sin(t * 2.1 + st.bobPhase) * 0.08
    }
  })

  return (
    <group ref={root} scale={st.scale}>
      {/* Torso */}
      <mesh material={mats.body} rotation={[Math.PI / 2, 0, 0]} scale={[0.075, 0.16, 0.068]} castShadow>
        <sphereGeometry args={[1, 12, 10]} />
      </mesh>
      {/* Breast */}
      <mesh material={mats.breast} position={[0, -0.015, 0.05]} rotation={[Math.PI / 2, 0, 0]} scale={[0.064, 0.11, 0.055]}>
        <sphereGeometry args={[1, 10, 8]} />
      </mesh>
      {/* Head */}
      <mesh material={mats.body} position={[0, 0.042, 0.145]} scale={0.052}>
        <sphereGeometry args={[1, 10, 8]} />
      </mesh>
      {/* Beak */}
      <mesh material={mats.beak} position={[0, 0.036, 0.205]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.014, 0.055, 6]} />
      </mesh>
      {/* Tail feathers */}
      <group ref={tail} position={[0, 0.01, -0.14]}>
        <mesh material={mats.tip} position={[0, 0, -0.075]} rotation={[0.12, 0, 0]} scale={[0.09, 0.008, 0.15]}>
          <boxGeometry args={[1, 1, 1]} />
        </mesh>
      </group>
      {/* Left Wing */}
      <group ref={leftWing} position={[0.045, 0.02, 0.03]}>
        <mesh geometry={wingGeo} material={mats.wing} castShadow />
      </group>
      {/* Right Wing */}
      <group ref={rightWing} position={[-0.045, 0.02, 0.03]} scale={[-1, 1, 1]}>
        <mesh geometry={wingGeo} material={mats.wing} castShadow />
      </group>
    </group>
  )
}

export default function Birds({ count = 10 }) {
  return Array.from({ length: count }, (_, i) => (
    <Bird key={i} seed={i + 1} index={i} total={count} />
  ))
}
