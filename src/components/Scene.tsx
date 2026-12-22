import { Suspense, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Bvh, OrbitControls, useGLTF } from '@react-three/drei'
import { Box3, Mesh, MeshStandardMaterial, Sphere, Vector3, type PerspectiveCamera } from 'three'
import type { OrbitControls as Controls } from 'three-stdlib'
import { parseMeshName, findPart, type System } from '../content'
import { useAppState } from '../state'
import { useScript } from '../script'
import { Animated, useBounds, Clock } from './Animated'
import { rhythm } from '../rhythm'
import { useWideScreen } from './Tutor'
import { ErrorBoundary } from './ErrorBoundary'

const modelPath = (s: System) => `${import.meta.env.BASE_URL}models/${s}.glb`
// The second argument disables Draco; the third enables meshopt, which is bundled and works offline.
const useModel = (s: System) => useGLTF(modelPath(s), false, true)

const COLOR = { bone: '#e8dfc8', selected: '#ffc72e', wrong: '#5a7be8', cartilage: '#a9c3c4' }
const cartilageIds = new Set(['costal-cartilages', 'intervertebral-discs'])

/** Parts that are currently visible: without removed ones and without organs of the other sex. */
function useVisible(all: Mesh[]) {
  const sex = useAppState((s) => s.sex)
  const removed = useAppState((s) => s.removed)
  return useMemo(() => all.filter((m) => {
    const d = parseMeshName(m.name)
    return (!d.sex || d.sex === sex) && !removed.includes(d.id)
  }), [all, sex, removed])
}

function useParts(system: System) {
  const { scene } = useModel(system)
  return useMemo(() => {
    scene.updateMatrixWorld(true)
    const m: Mesh[] = []
    scene.traverse((o) => { if ((o as Mesh).isMesh) m.push(o as Mesh) })
    return m
  }, [scene])
}

const expansion = { get value() { return rhythm.heartbeat * 0.0016 } }

function ModelPart({ mesh }: { mesh: Mesh }) {
  const { id, side } = parseMeshName(mesh.name)
  const selected = useAppState((s) => s.selection?.id === id)
  const anySelected = useAppState((s) => s.selection !== null)
  const hovered = useAppState((s) => s.hovered === id)
  const wrongId = useAppState((s) => s.quiz?.wrongId === id)
  const { selectPart, setHovered } = useAppState.getState()
  const invalidate = useThree((s) => s.invalidate)
  const material = useMemo(() => {
    const m = new MeshStandardMaterial({ roughness: 0.62 })
    if (id === 'aorta') {
      // The aorta wall expands along the normal with each beat. The geometry is quantized, so millimetres are divided by the scale.
      m.onBeforeCompile = (s) => {
        s.uniforms.expansion = expansion
        s.vertexShader = 'uniform float sirenje;\n' + s.vertexShader.replace('#include <begin_vertex>',
          `#include <begin_vertex>\ntransformed += normalize(normal) * sirenje / ${mesh.scale.x.toFixed(8)};`)
      }
    }
    return m
  }, [id, mesh])
  useEffect(() => () => material.dispose(), [material])

  const faded = anySelected && !selected
  useEffect(() => {
    const baseColor = findPart(id).color ?? (cartilageIds.has(id) ? COLOR.cartilage : COLOR.bone)
    material.color.set(selected ? COLOR.selected : wrongId ? COLOR.wrong : baseColor)
    material.emissive.set(hovered && !selected ? '#5a4a10' : '#000000')
    if (material.transparent !== faded) material.needsUpdate = true
    material.transparent = faded
    material.opacity = faded ? (hovered ? 0.6 : 0.28) : 1
    invalidate()
  }, [id, selected, wrongId, hovered, faded, material, invalidate])

  return (
    <mesh
      geometry={mesh.geometry}
      material={material}
      position={mesh.position}
      quaternion={mesh.quaternion}
      scale={mesh.scale}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation()
        if (e.delta < 6) selectPart({ id, side, point: e.point.toArray() })
      }}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        if (e.pointerType === 'mouse') setHovered(id)
      }}
      onPointerOut={() => { if (useAppState.getState().hovered === id) setHovered(null) }}
    />
  )
}

/** The skeleton behind other systems: pale with the organs, solid under the muscles. Cannot be clicked. */
function SkeletonBackdrop({ solid }: { solid: boolean }) {
  const parts = useParts('skeleton')
  const bounds = useBounds(parts)
  const material = useMemo(
    () => solid
      ? new MeshStandardMaterial({ color: COLOR.bone, roughness: 0.62 })
      : new MeshStandardMaterial({ color: '#cfe0d6', transparent: true, opacity: 0.13, depthWrite: false }), [solid])
  useEffect(() => () => material.dispose(), [material])
  return parts.map((m) => (
    <Animated key={m.name} id={parseMeshName(m.name).id} bounds={bounds}>
      <mesh geometry={m.geometry} material={material} position={m.position} quaternion={m.quaternion}
        scale={m.scale} raycast={() => null} />
    </Animated>
  ))
}

/** The point on the surface of a part that is closest to its centre. */
function pointOnPart(mesh: Mesh) {
  const target = new Box3().setFromObject(mesh).getCenter(new Vector3())
  const positions = mesh.geometry.attributes.position
  const v = new Vector3(), nearest = new Vector3()
  let min = Infinity
  for (let i = 0; i < positions.count; i += 3) {
    v.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld)
    const d = v.distanceToSquared(target)
    if (d < min) { min = d; nearest.copy(v) }
  }
  return nearest
}

/** A line with the name, as in an atlas. It sits above the 3D view; `LabelAnchor` sets its position. */
function PartLabel({ frame }: { frame: RefObject<HTMLDivElement | null> }) {
  const t = useScript()
  const id = useAppState((s) => s.selection?.id)
  return (
    <div ref={frame} hidden aria-hidden="true" className="pointer-events-none absolute top-0 left-0 z-5">
      {id && <div className="part-label"><i /><span>{t(findPart(id).name)}</span></div>}
    </div>
  )
}

/** Keeps the label next to the selected part while the camera moves. */
function LabelAnchor({ parts, frame }: { parts: Mesh[]; frame: RefObject<HTMLDivElement | null> }) {
  const selection = useAppState((s) => s.selection)
  // With the tutor visible the label goes right, so the bubble does not cover it, unless it would leave the screen.
  const withTutor = useAppState((s) => s.tutorOn && !s.quiz)
  const edge = useWideScreen() && withTutor ? 1 : 0.15
  const point = useMemo(() => {
    if (!selection) return null
    if (selection.point) return new Vector3(...selection.point)
    const m = parts.find((d) => parseMeshName(d.name).id === selection.id)
    return m ? pointOnPart(m) : null
  }, [selection, parts])
  const p = useMemo(() => new Vector3(), [])
  useEffect(() => {
    const o = frame.current
    return () => { if (o) o.hidden = true }
  }, [point, frame])
  useFrame(({ camera, size }) => {
    const o = frame.current
    if (!o) return
    if (point) p.copy(point).project(camera)
    o.hidden = !point || p.z > 1
    const label = o.firstElementChild as HTMLElement | null
    if (o.hidden || !label) return
    const x = ((p.x + 1) / 2) * size.width
    o.style.transform = `translate(${x}px, ${((1 - p.y) / 2) * size.height}px)`
    label.dataset.left = String(p.x > edge || x + label.offsetWidth + 8 > size.width)
  })
  return null
}

/** Kept outside the model, so the camera continues from where it was when the system changes. */
interface ViewState { first: boolean; offset: number }

function CameraRig({ parts, view }: { parts: Mesh[]; view: ViewState }) {
  const request = useAppState((s) => s.camera)
  const system = useAppState((s) => s.system)
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const controls = useThree((s) => s.controls) as Controls | null
  const aspect = useThree((s) => s.size.width / s.size.height)
  const invalidate = useThree((s) => s.invalidate)
  const { width, height } = useThree((s) => s.size)
  const wide = useWideScreen()
  // When the tutor stands on the left, the model shifts right so that it is not covered.
  const withTutor = useAppState((s) => s.tutorOn && !s.quiz) && wide
  const flight = useRef<{ target: Vector3; place: Vector3 } | null>(null)

  useEffect(() => {
    if (!controls) return
    const selectedMeshes = request.id ? parts.filter((m) => parseMeshName(m.name).id === request.id) : parts
    if (!selectedMeshes.length) return
    const box = new Box3()
    for (const m of selectedMeshes) box.expandByObject(m)
    const target = box.getCenter(new Vector3())
    const dims = box.getSize(new Vector3())

    const angle = Math.tan((camera.fov * Math.PI) / 360)
    let distance: number
    if (request.id) {
      const r = Math.max(box.getBoundingSphere(new Sphere()).radius, 0.06)
      distance = (r * 1.9) / (angle * Math.min(1, aspect))
    } else {
      distance = Math.max(dims.y / 2 / angle, dims.x / 2 / (angle * aspect)) * 1.16 + dims.z / 2
    }
    const side = request.id ? findPart(request.id).view : undefined
    const direction = side === 'back' ? new Vector3(0.35, 0.12, -1)
      : side === 'side' ? new Vector3(-1, 0.1, 0.55)
      : new Vector3(request.id ? 0.18 : 0, 0.04, 1)
    const place = target.clone().addScaledVector(direction.normalize(), distance)

    if (view.first || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      view.first = false
      camera.position.copy(place)
      controls.target.copy(target)
      controls.update()
    } else flight.current = { target, place }
    invalidate()
    // The model changes together with the request; resizing the window must not move the view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request, controls, parts, system])

  useEffect(() => {
    if (!controls) return
    const stop = () => { flight.current = null }
    controls.addEventListener('start', stop)
    return () => controls.removeEventListener('start', stop)
  }, [controls])

  useEffect(() => { invalidate() }, [withTutor, width, height, invalidate])
  useFrame((_, dt) => {
    const target = withTutor ? 0.13 : 0
    const diff = target - view.offset
    if (Math.abs(diff) > 0.001 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      view.offset += diff * (1 - Math.exp(-7 * Math.min(dt, 0.05)))
      invalidate()
    } else view.offset = target
    if (view.offset) camera.setViewOffset(width, height, -view.offset * width, 0, width, height)
    else if (camera.view?.enabled) camera.clearViewOffset()
  })

  useFrame((_, dt) => {
    const l = flight.current
    if (!l || !controls) return
    const k = 1 - Math.exp(-5 * Math.min(dt, 0.05))
    // Orbits around the target instead of passing through the model.
    const diff = camera.position.clone().sub(controls.target)
    const desired = l.place.clone().sub(l.target)
    const length = diff.length() + (desired.length() - diff.length()) * k
    const angleNow = Math.atan2(diff.x, diff.z), angleTarget = Math.atan2(desired.x, desired.z)
    const dAngle = Math.atan2(Math.sin(angleTarget - angleNow), Math.cos(angleTarget - angleNow))
    const angle = angleNow + dAngle * k
    const heightNow = diff.y / diff.length(), heightTarget = desired.y / desired.length()
    const height = heightNow + (heightTarget - heightNow) * k
    const planar = Math.sqrt(1 - height * height)
    controls.target.lerp(l.target, k)
    camera.position.set(Math.sin(angle) * planar, height, Math.cos(angle) * planar).multiplyScalar(length).add(controls.target)
    controls.update()
    if (camera.position.distanceTo(l.place) < 0.002) flight.current = null
    invalidate()
  })
  return null
}

function Model({ view, label }: { view: ViewState; label: RefObject<HTMLDivElement | null> }) {
  const system = useAppState((s) => s.system)
  const all = useParts(system)
  const parts = useVisible(all)
  const bounds = useBounds(all)
  return (
    <>
      <Bvh firstHitOnly key={system}>
        {parts.map((m) => (
          <Animated key={`${system}/${m.name}`} id={parseMeshName(m.name).id} bounds={bounds}><ModelPart mesh={m} /></Animated>
        ))}
      </Bvh>
      {system !== 'skeleton' && <SkeletonBackdrop solid={system === 'muscles'} />}
      {system === 'organs' && <Clock />}
      <LabelAnchor parts={parts} frame={label} />
      <CameraRig parts={parts} view={view} />
    </>
  )
}

/** Signals that the model is loading. The message itself is outside the 3D view. */
function LoadingSignal({ notify }: { notify: (da: boolean) => void }) {
  useEffect(() => { notify(true); return () => notify(false) }, [notify])
  return null
}

export default function Scene() {
  const t = useScript()
  const hovered = useAppState((s) => s.hovered)
  const system = useAppState((s) => s.system)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const view = useRef<ViewState>({ first: true, offset: 0 })
  const label = useRef<HTMLDivElement>(null)
  if (failed) throw new Error('Model failed to load')
  return (
    <>
    {loading && <p role="status" className="pointer-events-none absolute inset-0 z-1 grid place-items-center text-lg">{t('Učitavam model…')}</p>}
    <Canvas
      onCreated={({ gl, invalidate }) => {
        // A phone can take the 3D context away while the app is in the background. When it returns, the image is redrawn.
        gl.domElement.addEventListener('webglcontextrestored', () => invalidate())
      }}
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ fov: 30, near: 0.01, far: 30, position: [0, 0.9, 4] }}
      style={{ cursor: hovered ? 'pointer' : 'grab', touchAction: 'none' }}
      onPointerMissed={(e) => {
        const s = useAppState.getState()
        if (e.type === 'click' && !s.quiz) s.closePart()
      }}
    >
      <hemisphereLight args={['#ffffff', '#4a6b5e', 1.5]} />
      <directionalLight position={[2, 4, 3]} intensity={2} />
      <directionalLight position={[-3, 1, -3]} intensity={1.1} color="#cfe8ff" />
      <ErrorBoundary fallback={null} onFail={() => setFailed(true)}>
        {/* A new system gets a new view, so the old label is removed before the new model arrives. */}
        <Suspense key={system} fallback={<LoadingSignal notify={setLoading} />}><Model view={view.current} label={label} /></Suspense>
      </ErrorBoundary>
      <OrbitControls makeDefault enableDamping dampingFactor={0.12} minDistance={0.15} maxDistance={7} />
    </Canvas>
    <PartLabel frame={label} />
    </>
  )
}

useGLTF.preload(modelPath('skeleton'), false, true)
