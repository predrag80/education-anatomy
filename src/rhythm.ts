/** Heart and lung activity. The numbers are approximate and apply to an adult. */
export type Activity = 'rest' | 'running'

export const TARGET = {
  rest: { heartRate: 70, breathRate: 14, depth: 1 },
  running: { heartRate: 150, breathRate: 40, depth: 1.7 },
} as const

/** Current state shared by the 3D view, readings and sound. Deliberately outside React, because it changes every frame. */
export const rhythm = {
  heartRate: 70, breathRate: 14, depth: 0, strength: 0,
  heartPhase: 0, breathPhase: 0,
  /** 0 = relaxed heart, 1 = fully contracted. */
  heartbeat: 0,
  /** 0 = breathed out, 1 = full breath at rest, above 1 when running. */
  breath: 0,
}

const listeners = new Set<(sound: 'lub' | 'dub') => void>()
export function onHeartSound(f: (sound: 'lub' | 'dub') => void) {
  listeners.add(f)
  return () => { listeners.delete(f) }
}

const approach = (now: number, target: number, dt: number, seconds: number) => now + (target - now) * (1 - Math.exp(-dt / seconds))

/** Advances time by dt seconds. Returns false once the body has fully stopped. */
export function heartbeat(dt: number, activity: Activity | null) {
  const r = rhythm
  const target = TARGET[activity ?? 'rest']
  if (activity && r.strength < 0.01) { r.heartRate = TARGET.rest.heartRate; r.breathRate = TARGET.rest.breathRate; r.heartPhase = 0; r.breathPhase = 0 }
  // The heart rate rises quickly and settles more slowly after effort, as in reality.
  r.heartRate = approach(r.heartRate, target.heartRate, dt, target.heartRate > r.heartRate ? 2.5 : 5)
  r.breathRate = approach(r.breathRate, target.breathRate, dt, target.breathRate > r.breathRate ? 2.5 : 5)
  r.depth = approach(r.depth, activity ? target.depth : 0, dt, activity ? 1.5 : 0.35)
  r.strength = approach(r.strength, activity ? 1 : 0, dt, 0.35)

  if (!activity && r.strength < 0.01 && r.depth < 0.01) {
    r.strength = r.depth = r.heartbeat = r.breath = 0
    return false
  }

  // Ventricular contraction takes a third of the cycle at rest, and almost half during effort.
  const contraction = 0.34 + 0.14 * Math.min(1, Math.max(0, (r.heartRate - 70) / 80))
  const before = r.heartPhase
  r.heartPhase += (r.heartRate / 60) * dt
  if (activity) {
    if (before < contraction && r.heartPhase >= contraction) listeners.forEach((f) => f('dub'))
    if (r.heartPhase >= 1) listeners.forEach((f) => f('lub'))
  }
  r.heartPhase %= 1
  const f = r.heartPhase
  const ventricles = f < contraction ? Math.sin((Math.PI * f) / contraction) ** 2 : 0
  const atria = f > 0.84 ? 0.25 * Math.sin((Math.PI * (f - 0.84)) / 0.16) ** 2 : 0
  r.heartbeat = (ventricles + atria) * r.strength

  // Breathing in is shorter than breathing out.
  r.breathPhase = (r.breathPhase + (r.breathRate / 60) * dt) % 1
  const d = r.breathPhase
  r.breath = (d < 0.4 ? (1 - Math.cos((Math.PI * d) / 0.4)) / 2 : (1 + Math.cos((Math.PI * (d - 0.4)) / 0.6)) / 2) * r.depth
  return true
}
