import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Box3, type Group, type Mesh } from 'three'
import { parseMeshName } from '../content'
import { useAppState } from '../state'
import { heartbeat, rhythm } from '../rhythm'

/** The box of each part at rest. The points around which a part expands are computed from it. */
export type Bounds = Map<string, Box3>
export function useBounds(parts: Mesh[]): Bounds {
  return useMemo(() => {
    const m: Bounds = new Map()
    for (const d of parts) {
      const { id } = parseMeshName(d.name)
      m.set(id, (m.get(id) ?? new Box3()).union(new Box3().setFromObject(d)))
    }
    return m
  }, [parts])
}

/** Scales the group around the point (x, y, z), then moves it up by dy and forward by dz. All in metres. */
function set(g: Group, sx: number, sy: number, sz: number, x: number, y: number, z: number, dy = 0, dz = 0) {
  g.scale.set(sx, sy, sz)
  g.position.set(x * (1 - sx), y * (1 - sy) + dy, z * (1 - sz) + dz)
}

const DIAPHRAGM_DROP = 0.015 // how far the diaphragm drops during a calm breath in

type Mover = (g: Group, o: Bounds, breath: number, beat: number) => void
const lower = (y: number, z = 0): Mover => (g, _o, d) => { g.position.set(0, -y * d, z * d) }

const movers: Record<string, Mover | undefined> = {
  heart: (g, o, d, k) => {
    const b = o.get('heart')!
    // The heart hangs from the great vessels, so its top stays in place and the lower part contracts towards it.
    set(g, 1 - 0.08 * k, 1 - 0.06 * k + 0.05 * d, 1 - 0.08 * k, (b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2)
  },
  lungs: (g, o, d) => {
    const b = o.get('lungs')!
    set(g, 1 + 0.025 * d, 1 + (DIAPHRAGM_DROP * d) / (b.max.y - b.min.y), 1 + 0.04 * d, (b.min.x + b.max.x) / 2, b.max.y, b.min.z)
  },
  diaphragm: (g, o, d) => {
    const b = o.get('diaphragm')!
    set(g, 1 + 0.025 * d, 1 - (DIAPHRAGM_DROP * d) / (b.max.y - b.min.y), 1 + 0.03 * d, (b.min.x + b.max.x) / 2, b.min.y, b.min.z)
  },
  liver: lower(0.012, 0.003), gallbladder: lower(0.012, 0.003), stomach: lower(0.011, 0.003), spleen: lower(0.011),
  pancreas: lower(0.004), kidneys: lower(0.004), 'small-intestine': lower(0.002, 0.003), 'large-intestine': lower(0.002, 0.003),
  // The rib cage behind the organs: expands sideways and forwards and rises slightly.
  ribs: ribcage, 'costal-cartilages': ribcage, sternum: ribcage,
}
function ribcage(g: Group, o: Bounds, d: number) {
  const b = o.get('ribs')!
  set(g, 1 + 0.025 * d, 1, 1 + 0.04 * d, (b.min.x + b.max.x) / 2, 0, b.min.z, 0.004 * d)
}

export function Animated({ id, bounds, children }: { id: string; bounds: Bounds; children: ReactNode }) {
  const category = useRef<Group>(null)
  const move = movers[id]
  useFrame(() => { if (category.current && move) move(category.current, bounds, rhythm.breath, rhythm.heartbeat) })
  return move ? <group ref={category}>{children}</group> : children
}

/** Advances time while the body is active. Once it stops it saves battery, because nothing is redrawn. */
export function Clock() {
  const activity = useAppState((s) => s.activity)
  const invalidate = useThree((s) => s.invalidate)
  const isRunning = useRef(false)
  useEffect(() => { isRunning.current = true; invalidate() }, [activity, invalidate])
  useFrame((_, dt) => {
    if (!isRunning.current) return
    // After a pause (e.g. a hidden tab) the first dt can be huge.
    isRunning.current = heartbeat(Math.min(dt, 0.25), activity)
    invalidate()
  }, -1)
  // Negative priority: time advances before the parts are positioned.
  return null
}
