import { Suspense, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Bvh, OrbitControls, useGLTF } from '@react-three/drei'
import { Box3, Mesh, MeshStandardMaterial, Sphere, Vector3, type PerspectiveCamera } from 'three'
import type { OrbitControls as Kontrole } from 'three-stdlib'
import { izImena, nadjiDeo, type Sistem } from '../sadrzaj'
import { useStanje } from '../stanje'
import { usePismo } from '../pismo'
import { Pokretno, useOkviri, Vreme } from './Pokret'
import { ritam } from '../ritam'
import { useSirokEkran } from './Nastavnik'
import { Granica } from './Granica'

const putanja = (s: Sistem) => `${import.meta.env.BASE_URL}modeli/${s}.glb`
// Drugi argument isključuje Draco, a treći uključuje meshopt, koji je ugrađen i radi bez interneta.
const useModel = (s: Sistem) => useGLTF(putanja(s), false, true)

const BOJA = { kost: '#e8dfc8', izabrano: '#ffc72e', pogresno: '#5a7be8', hrskavica: '#a9c3c4' }
const hrskavicavi = new Set(['hrskavice', 'diskovi'])

/** Delovi koji se trenutno vide: bez sklonjenih i bez organa drugog pola. */
function useVidljivi(svi: Mesh[]) {
  const pol = useStanje((s) => s.pol)
  const sklonjeni = useStanje((s) => s.sklonjeni)
  return useMemo(() => svi.filter((m) => {
    const d = izImena(m.name)
    return (!d.pol || d.pol === pol) && !sklonjeni.includes(d.id)
  }), [svi, pol, sklonjeni])
}

function useDelovi(sistem: Sistem) {
  const { scene } = useModel(sistem)
  return useMemo(() => {
    scene.updateMatrixWorld(true)
    const m: Mesh[] = []
    scene.traverse((o) => { if ((o as Mesh).isMesh) m.push(o as Mesh) })
    return m
  }, [scene])
}

const sirenje = { get value() { return ritam.otkucaj * 0.0016 } }

function DeoModela({ mesh }: { mesh: Mesh }) {
  const { id, strana } = izImena(mesh.name)
  const izabran = useStanje((s) => s.izbor?.id === id)
  const nekiIzabran = useStanje((s) => s.izbor !== null)
  const ispod = useStanje((s) => s.ispod === id)
  const pogresan = useStanje((s) => s.kviz?.pogresan === id)
  const { klikni, postaviIspod } = useStanje.getState()
  const invalidate = useThree((s) => s.invalidate)
  const materijal = useMemo(() => {
    const m = new MeshStandardMaterial({ roughness: 0.62 })
    if (id === 'aorta') {
      // Zid aorte se pri otkucaju širi u pravcu normale. Geometrija je kvantizovana, pa se milimetri dele skalom.
      m.onBeforeCompile = (s) => {
        s.uniforms.sirenje = sirenje
        s.vertexShader = 'uniform float sirenje;\n' + s.vertexShader.replace('#include <begin_vertex>',
          `#include <begin_vertex>\ntransformed += normalize(normal) * sirenje / ${mesh.scale.x.toFixed(8)};`)
      }
    }
    return m
  }, [id, mesh])
  useEffect(() => () => materijal.dispose(), [materijal])

  const providan = nekiIzabran && !izabran
  useEffect(() => {
    const osnovna = nadjiDeo(id).boja ?? (hrskavicavi.has(id) ? BOJA.hrskavica : BOJA.kost)
    materijal.color.set(izabran ? BOJA.izabrano : pogresan ? BOJA.pogresno : osnovna)
    materijal.emissive.set(ispod && !izabran ? '#5a4a10' : '#000000')
    if (materijal.transparent !== providan) materijal.needsUpdate = true
    materijal.transparent = providan
    materijal.opacity = providan ? (ispod ? 0.6 : 0.28) : 1
    invalidate()
  }, [id, izabran, pogresan, ispod, providan, materijal, invalidate])

  return (
    <mesh
      geometry={mesh.geometry}
      material={materijal}
      position={mesh.position}
      quaternion={mesh.quaternion}
      scale={mesh.scale}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation()
        if (e.delta < 6) klikni({ id, strana, tacka: e.point.toArray() })
      }}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        if (e.pointerType === 'mouse') postaviIspod(id)
      }}
      onPointerOut={() => { if (useStanje.getState().ispod === id) postaviIspod(null) }}
    />
  )
}

/** Skelet iza drugih sistema: bled uz organe, pun ispod mišića. Ne može da se klikne. */
function Pozadina({ pun }: { pun: boolean }) {
  const delovi = useDelovi('skelet')
  const okviri = useOkviri(delovi)
  const materijal = useMemo(
    () => pun
      ? new MeshStandardMaterial({ color: BOJA.kost, roughness: 0.62 })
      : new MeshStandardMaterial({ color: '#cfe0d6', transparent: true, opacity: 0.13, depthWrite: false }), [pun])
  useEffect(() => () => materijal.dispose(), [materijal])
  return delovi.map((m) => (
    <Pokretno key={m.name} id={izImena(m.name).id} okviri={okviri}>
      <mesh geometry={m.geometry} material={materijal} position={m.position} quaternion={m.quaternion}
        scale={m.scale} raycast={() => null} />
    </Pokretno>
  ))
}

/** Tačka na površini dela, najbliža njegovoj sredini. */
function tackaNaDelu(mesh: Mesh) {
  const cilj = new Box3().setFromObject(mesh).getCenter(new Vector3())
  const poz = mesh.geometry.attributes.position
  const v = new Vector3(), naj = new Vector3()
  let min = Infinity
  for (let i = 0; i < poz.count; i += 3) {
    v.fromBufferAttribute(poz, i).applyMatrix4(mesh.matrixWorld)
    const d = v.distanceToSquared(cilj)
    if (d < min) { min = d; naj.copy(v) }
  }
  return naj
}

/** Linija sa nazivom, kao u atlasu. Stoji iznad 3D prikaza, a mesto joj određuje `Oznaka`. */
function Natpis({ okvir }: { okvir: RefObject<HTMLDivElement | null> }) {
  const t = usePismo()
  const id = useStanje((s) => s.izbor?.id)
  return (
    <div ref={okvir} hidden aria-hidden="true" className="pointer-events-none absolute top-0 left-0 z-5">
      {id && <div className="oznaka"><i /><span>{t(nadjiDeo(id).naziv)}</span></div>}
    </div>
  )
}

/** Drži natpis uz izabrani deo dok se kamera pomera. */
function Oznaka({ delovi, okvir }: { delovi: Mesh[]; okvir: RefObject<HTMLDivElement | null> }) {
  const izbor = useStanje((s) => s.izbor)
  // Uz nastavnika oznaka ide udesno, da je oblačić ne prekrije, osim ako bi izašla iz ekrana.
  const saNastavnikom = useStanje((s) => s.nastavnik && !s.kviz)
  const granica = useSirokEkran() && saNastavnikom ? 1 : 0.15
  const tacka = useMemo(() => {
    if (!izbor) return null
    if (izbor.tacka) return new Vector3(...izbor.tacka)
    const m = delovi.find((d) => izImena(d.name).id === izbor.id)
    return m ? tackaNaDelu(m) : null
  }, [izbor, delovi])
  const p = useMemo(() => new Vector3(), [])
  useEffect(() => {
    const o = okvir.current
    return () => { if (o) o.hidden = true }
  }, [tacka, okvir])
  useFrame(({ camera, size }) => {
    const o = okvir.current
    if (!o) return
    if (tacka) p.copy(tacka).project(camera)
    o.hidden = !tacka || p.z > 1
    const oznaka = o.firstElementChild as HTMLElement | null
    if (o.hidden || !oznaka) return
    const x = ((p.x + 1) / 2) * size.width
    o.style.transform = `translate(${x}px, ${((1 - p.y) / 2) * size.height}px)`
    oznaka.dataset.levo = String(p.x > granica || x + oznaka.offsetWidth + 8 > size.width)
  })
  return null
}

/** Pamti se van modela, da kamera pri promeni sistema nastavi odakle je bila. */
interface Pogled { prvi: boolean; pomeraj: number }

function Kamera({ delovi, pogled }: { delovi: Mesh[]; pogled: Pogled }) {
  const zahtev = useStanje((s) => s.kamera)
  const sistem = useStanje((s) => s.sistem)
  const kamera = useThree((s) => s.camera) as PerspectiveCamera
  const kontrole = useThree((s) => s.controls) as Kontrole | null
  const odnos = useThree((s) => s.size.width / s.size.height)
  const invalidate = useThree((s) => s.invalidate)
  const { width, height } = useThree((s) => s.size)
  const sirok = useSirokEkran()
  // Kada nastavnik stoji levo, model se pomera udesno da ga ne zakloni.
  const saNastavnikom = useStanje((s) => s.nastavnik && !s.kviz) && sirok
  const let_ = useRef<{ cilj: Vector3; mesto: Vector3 } | null>(null)

  useEffect(() => {
    if (!kontrole) return
    const izabrani = zahtev.id ? delovi.filter((m) => izImena(m.name).id === zahtev.id) : delovi
    if (!izabrani.length) return
    const kutija = new Box3()
    for (const m of izabrani) kutija.expandByObject(m)
    const cilj = kutija.getCenter(new Vector3())
    const dim = kutija.getSize(new Vector3())

    const ugao = Math.tan((kamera.fov * Math.PI) / 360)
    let daljina: number
    if (zahtev.id) {
      const r = Math.max(kutija.getBoundingSphere(new Sphere()).radius, 0.06)
      daljina = (r * 1.9) / (ugao * Math.min(1, odnos))
    } else {
      daljina = Math.max(dim.y / 2 / ugao, dim.x / 2 / (ugao * odnos)) * 1.16 + dim.z / 2
    }
    const strana = zahtev.id ? nadjiDeo(zahtev.id).pogled : undefined
    const smer = strana === 'nazad' ? new Vector3(0.35, 0.12, -1)
      : strana === 'bok' ? new Vector3(-1, 0.1, 0.55)
      : new Vector3(zahtev.id ? 0.18 : 0, 0.04, 1)
    const mesto = cilj.clone().addScaledVector(smer.normalize(), daljina)

    if (pogled.prvi || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      pogled.prvi = false
      kamera.position.copy(mesto)
      kontrole.target.copy(cilj)
      kontrole.update()
    } else let_.current = { cilj, mesto }
    invalidate()
    // Model se menja zajedno sa zahtevom, a promena veličine prozora ne treba da pomera pogled.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zahtev, kontrole, delovi, sistem])

  useEffect(() => {
    if (!kontrole) return
    const stani = () => { let_.current = null }
    kontrole.addEventListener('start', stani)
    return () => kontrole.removeEventListener('start', stani)
  }, [kontrole])

  useEffect(() => { invalidate() }, [saNastavnikom, width, height, invalidate])
  useFrame((_, dt) => {
    const cilj = saNastavnikom ? 0.13 : 0
    const razlika = cilj - pogled.pomeraj
    if (Math.abs(razlika) > 0.001 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      pogled.pomeraj += razlika * (1 - Math.exp(-7 * Math.min(dt, 0.05)))
      invalidate()
    } else pogled.pomeraj = cilj
    if (pogled.pomeraj) kamera.setViewOffset(width, height, -pogled.pomeraj * width, 0, width, height)
    else if (kamera.view?.enabled) kamera.clearViewOffset()
  })

  useFrame((_, dt) => {
    const l = let_.current
    if (!l || !kontrole) return
    const k = 1 - Math.exp(-5 * Math.min(dt, 0.05))
    // Kruži oko cilja umesto da prolazi kroz model.
    const razlika = kamera.position.clone().sub(kontrole.target)
    const zeljena = l.mesto.clone().sub(l.cilj)
    const duzina = razlika.length() + (zeljena.length() - razlika.length()) * k
    const ugaoSad = Math.atan2(razlika.x, razlika.z), ugaoCilj = Math.atan2(zeljena.x, zeljena.z)
    const dUgao = Math.atan2(Math.sin(ugaoCilj - ugaoSad), Math.cos(ugaoCilj - ugaoSad))
    const ugao = ugaoSad + dUgao * k
    const visinaSad = razlika.y / razlika.length(), visinaCilj = zeljena.y / zeljena.length()
    const visina = visinaSad + (visinaCilj - visinaSad) * k
    const ravan = Math.sqrt(1 - visina * visina)
    kontrole.target.lerp(l.cilj, k)
    kamera.position.set(Math.sin(ugao) * ravan, visina, Math.cos(ugao) * ravan).multiplyScalar(duzina).add(kontrole.target)
    kontrole.update()
    if (kamera.position.distanceTo(l.mesto) < 0.002) let_.current = null
    invalidate()
  })
  return null
}

function Model({ pogled, natpis }: { pogled: Pogled; natpis: RefObject<HTMLDivElement | null> }) {
  const sistem = useStanje((s) => s.sistem)
  const svi = useDelovi(sistem)
  const delovi = useVidljivi(svi)
  const okviri = useOkviri(svi)
  return (
    <>
      <Bvh firstHitOnly key={sistem}>
        {delovi.map((m) => (
          <Pokretno key={`${sistem}/${m.name}`} id={izImena(m.name).id} okviri={okviri}><DeoModela mesh={m} /></Pokretno>
        ))}
      </Bvh>
      {sistem !== 'skelet' && <Pozadina pun={sistem === 'misici'} />}
      {sistem === 'organi' && <Vreme />}
      <Oznaka delovi={delovi} okvir={natpis} />
      <Kamera delovi={delovi} pogled={pogled} />
    </>
  )
}

/** Javlja da se model učitava. Sam natpis je van 3D prikaza. */
function Ucitavanje({ javi }: { javi: (da: boolean) => void }) {
  useEffect(() => { javi(true); return () => javi(false) }, [javi])
  return null
}

export default function Scena() {
  const t = usePismo()
  const ispod = useStanje((s) => s.ispod)
  const sistem = useStanje((s) => s.sistem)
  const [ucitava, postaviUcitava] = useState(false)
  const [pao, postaviPao] = useState(false)
  const pogled = useRef<Pogled>({ prvi: true, pomeraj: 0 })
  const natpis = useRef<HTMLDivElement>(null)
  if (pao) throw new Error('Model nije učitan')
  return (
    <>
    {ucitava && <p role="status" className="pointer-events-none absolute inset-0 z-1 grid place-items-center text-lg">{t('Učitavam model…')}</p>}
    <Canvas
      onCreated={({ gl, invalidate }) => {
        // Telefon može da oduzme 3D prikaz dok je aplikacija u pozadini. Kad ga vrati, slika se crta ponovo.
        gl.domElement.addEventListener('webglcontextrestored', () => invalidate())
      }}
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ fov: 30, near: 0.01, far: 30, position: [0, 0.9, 4] }}
      style={{ cursor: ispod ? 'pointer' : 'grab', touchAction: 'none' }}
      onPointerMissed={(e) => {
        const s = useStanje.getState()
        if (e.type === 'click' && !s.kviz) s.zatvori()
      }}
    >
      <hemisphereLight args={['#ffffff', '#4a6b5e', 1.5]} />
      <directionalLight position={[2, 4, 3]} intensity={2} />
      <directionalLight position={[-3, 1, -3]} intensity={1.1} color="#cfe8ff" />
      <Granica umesto={null} naGresku={() => postaviPao(true)}>
        {/* Nov sistem dobija nov prikaz, da se natpis starog ukloni pre nego što novi model stigne. */}
        <Suspense key={sistem} fallback={<Ucitavanje javi={postaviUcitava} />}><Model pogled={pogled.current} natpis={natpis} /></Suspense>
      </Granica>
      <OrbitControls makeDefault enableDamping dampingFactor={0.12} minDistance={0.15} maxDistance={7} />
    </Canvas>
    <Natpis okvir={natpis} />
    </>
  )
}

useGLTF.preload(putanja('skelet'), false, true)
