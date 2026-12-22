// Pravi public/modeli/skelet.glb, misici.glb i organi.glb iz dva otvorena izvora:
//  - BodyParts3D (STL fajlovi): skelet, mišići, organi i muški polni organi
//  - HuBMAP 3D Reference Organs (GLB): ženski polni organi i ženska bešika
// Pokretanje: node --max-old-space-size=6000 scripts/napravi-modele.mjs <folder sa STL> <3d-vh-f-united.glb>
//
// Zapis u mapa-modela.json:
//  "FMA24474"            ceo STL fajl
//  "FMA16202@ispod:823"  samo deo ispod te visine u milimetrima (ili @iznad)
//  "FMA15571@savij:VH_F_…" cev čiji se donji kraj dovodi do HuBMAP dela
//  "hra:VH_F_cervix"     deo iz HuBMAP modela
import { readFileSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { reorder, quantize } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'

const koren = join(dirname(fileURLToPath(import.meta.url)), '..')
const [stlFolder, hraFajl] = process.argv.slice(2)
if (!stlFolder || !hraFajl) throw new Error('Navedi folder sa STL fajlovima i HuBMAP .glb fajl.')

// Ukupan broj trouglova po sistemu. Manje = lakše za stare uređaje, ali grublji oblik.
const BUDZET = { skelet: 170_000, misici: 190_000, organi: 150_000 }

const { 'poravnanje-hra': poravnanje, ...mapa } = JSON.parse(readFileSync(join(koren, 'scripts/mapa-modela.json'), 'utf8'))

/** Učitava binarni STL i spaja ista temena. Izvor je u mm sa Z nagore; izlaz je u metrima sa Y nagore. */
function ucitajStl(ime) {
  const b = readFileSync(join(stlFolder, `${ime}.stl`))
  const n = b.readUInt32LE(80)
  if (b.length !== 84 + n * 50) throw new Error(`${ime}.stl nije ispravan binarni STL`)
  const temena = new Map()
  const poz = []
  const ind = []
  for (let t = 0; t < n; t++) {
    const tri = []
    for (let v = 0; v < 3; v++) {
      const o = 84 + t * 50 + 12 + v * 12
      const x = b.readFloatLE(o), y = b.readFloatLE(o + 4), z = b.readFloatLE(o + 8)
      const kljuc = `${x},${y},${z}`
      let i = temena.get(kljuc)
      if (i === undefined) {
        i = poz.length / 3
        temena.set(kljuc, i)
        poz.push(x / 1000, z / 1000, -y / 1000)
      }
      tri.push(i)
    }
    if (tri[0] !== tri[1] && tri[1] !== tri[2] && tri[0] !== tri[2]) ind.push(...tri)
  }
  return { poz: new Float32Array(poz), ind: new Uint32Array(ind) }
}

/** Zadržava deo mreže iznad ili ispod zadate visine i zatvara presek. */
function preseci({ poz, ind }, strana, visinaMm) {
  const h = visinaMm / 1000
  const nov = []
  for (let t = 0; t < ind.length; t += 3) {
    const y = (poz[ind[t] * 3 + 1] + poz[ind[t + 1] * 3 + 1] + poz[ind[t + 2] * 3 + 1]) / 3
    if (strana === 'iznad' ? y >= h : y < h) nov.push(ind[t], ind[t + 1], ind[t + 2])
  }
  const ivice = new Set()
  for (let t = 0; t < nov.length; t += 3)
    for (let k = 0; k < 3; k++) ivice.add(`${nov[t + k]},${nov[t + ((k + 1) % 3)]}`)
  const rub = [...ivice].map((e) => e.split(',').map(Number)).filter(([a, b]) => !ivice.has(`${b},${a}`))
  const p = [...poz]
  const sredina = [0, 0, 0]
  for (const [a] of rub) for (let k = 0; k < 3; k++) sredina[k] += poz[a * 3 + k] / rub.length
  const c = p.length / 3
  p.push(...sredina)
  for (const [a, b] of rub) nov.push(b, a, c)
  return { poz: new Float32Array(p), ind: new Uint32Array(nov) }
}

/** Deo HuBMAP modela, prebačen u karlicu našeg modela. Matrica je dobijena poklapanjem karličnih i krsne kosti. */
function ucitajHra(ime) {
  const cvor = hra.getRoot().listNodes().find((n) => n.getName() === ime)
  if (!cvor?.getMesh()) throw new Error(`HuBMAP model nema deo „${ime}“`)
  const temena = new Map(), poz = [], ind = [], m = poravnanje
  for (const prim of cvor.getMesh().listPrimitives()) {
    const p = prim.getAttribute('POSITION'), v = []
    for (const i of prim.getIndices().getArray()) {
      p.getElement(i, v)
      const kljuc = v.map((x) => x.toFixed(6)).join()
      if (!temena.has(kljuc)) {
        temena.set(kljuc, poz.length / 3)
        for (let k = 0; k < 3; k++) poz.push(m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + m[12 + k])
      }
      ind.push(temena.get(kljuc))
    }
  }
  return { poz: new Float32Array(poz), ind: new Uint32Array(ind) }
}

/** Glatko pomera donjih 12 cm cevi tako da se završi u sredini zadatog cilja. */
function savij({ poz, ind }, cilj) {
  const sredina = (p, uslov) => {
    const z = [0, 0, 0]
    let n = 0
    for (let i = 0; i < p.length; i += 3) if (uslov(i)) { n++; for (let k = 0; k < 3; k++) z[k] += p[i + k] }
    return z.map((x) => x / n)
  }
  let dno = Infinity
  for (let i = 1; i < poz.length; i += 3) dno = Math.min(dno, poz[i])
  const kraj = sredina(poz, (i) => poz[i + 1] < dno + 0.003)
  const meta = sredina(cilj, () => true)
  for (let i = 0; i < poz.length; i += 3) {
    const u = Math.max(0, 1 - Math.max(0, poz[i + 1] - kraj[1]) / 0.12)
    const w = u * u * (3 - 2 * u)
    for (let k = 0; k < 3; k++) poz[i + k] += (meta[k] - kraj[k]) * w
  }
  return { poz, ind }
}

function ucitaj(zapis) {
  if (zapis.startsWith('hra:')) return ucitajHra(zapis.slice(4))
  const [ime, rez] = zapis.split('@')
  if (!rez) return ucitajStl(ime)
  const [strana, visina] = rez.split(':')
  if (strana === 'savij') return savij(ucitajStl(ime), ucitajHra(visina).poz)
  return preseci(ucitajStl(ime), strana, Number(visina))
}

function normale(poz, ind) {
  const nor = new Float32Array(poz.length)
  for (let t = 0; t < ind.length; t += 3) {
    const [a, b, c] = [ind[t] * 3, ind[t + 1] * 3, ind[t + 2] * 3]
    const ux = poz[b] - poz[a], uy = poz[b + 1] - poz[a + 1], uz = poz[b + 2] - poz[a + 2]
    const vx = poz[c] - poz[a], vy = poz[c + 1] - poz[a + 1], vz = poz[c + 2] - poz[a + 2]
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
    for (const i of [a, b, c]) for (let k = 0; k < 3; k++) nor[i + k] += n[k]
  }
  for (let i = 0; i < nor.length; i += 3) {
    const d = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1
    nor[i] /= d; nor[i + 1] /= d; nor[i + 2] /= d
  }
  return nor
}

await MeshoptSimplifier.ready
await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const hra = await io.read(hraFajl)

for (const [sistem, delovi] of Object.entries(mapa)) {
  const komadi = []
  for (const [id, strane] of Object.entries(delovi))
    for (const [strana, fajlovi] of Object.entries(strane))
      komadi.push({ ime: `${id}__${strana}`, geo: fajlovi.map(ucitaj) })

  // Budžet se deli po korenu broja trouglova, da sitne kosti ne izgube oblik.
  const sve = komadi.flatMap((k) => k.geo)
  const zbir = sve.reduce((s, g) => s + Math.sqrt(g.ind.length / 3), 0)

  const doc = new Document()
  const bafer = doc.createBuffer()
  const scena = doc.createScene(sistem)
  let ukupno = 0
  for (const { ime, geo } of komadi) {
    const poz = [], nor = [], ind = []
    for (const g of geo) {
      const cilj = Math.max(120, Math.round((BUDZET[sistem] * Math.sqrt(g.ind.length / 3)) / zbir)) * 3
      const novi = cilj < g.ind.length
        ? MeshoptSimplifier.simplify(g.ind, g.poz, 3, cilj, 0.05, [])[0]
        : g.ind
      const [remap, broj] = MeshoptSimplifier.compactMesh(novi.slice())
      const p = new Float32Array(broj * 3)
      remap.forEach((j, i) => { if (j !== 0xffffffff) p.set(g.poz.subarray(i * 3, i * 3 + 3), j * 3) })
      const lokalni = novi.map((i) => remap[i])
      const pomak = poz.length / 3
      for (const v of p) poz.push(v)
      for (const v of normale(p, lokalni)) nor.push(v)
      for (const v of lokalni) ind.push(v + pomak)
    }
    ukupno += ind.length / 3
    const akc = (niz, tip) => doc.createAccessor().setArray(niz).setType(tip).setBuffer(bafer)
    const prim = doc.createPrimitive()
      .setAttribute('POSITION', akc(new Float32Array(poz), 'VEC3'))
      .setAttribute('NORMAL', akc(new Float32Array(nor), 'VEC3'))
      .setIndices(akc(new Uint32Array(ind), 'SCALAR'))
    scena.addChild(doc.createNode(ime).setMesh(doc.createMesh(ime).addPrimitive(prim)))
  }
  doc.getRoot().getAsset().copyright =
    'BodyParts3D, (c) The Database Center for Life Science, CC BY-SA 2.1 Japan. ' +
    (sistem === 'organi' ? 'Zenski organi: HuBMAP, Browne i Schlehlein, CC BY 4.0, doi 10.48539/HBM352.BTSQ.586. ' : '') +
    'Izmenjeno: spojeno i pojednostavljeno.'
  // Zajednička kvantizacija za celu scenu, da se susedne kosti ne razmaknu.
  await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizationVolume: 'scene' }))
  doc.createExtension(KHRMeshQuantization).setRequired(true)
  doc.createExtension(EXTMeshoptCompression).setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  const izlaz = join(koren, `public/modeli/${sistem}.glb`)
  await io.write(izlaz, doc)
  console.log(sistem, komadi.length, 'delova,', ukupno, 'trouglova,', (statSync(izlaz).size / 1e6).toFixed(2), 'MB')
}
