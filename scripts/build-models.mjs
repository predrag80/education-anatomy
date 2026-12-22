// Builds public/models/skeleton.glb, muscles.glb and organs.glb from two open sources:
//  - BodyParts3D (STL files): skeleton, muscles, organs and male reproductive organs
//  - HuBMAP 3D Reference Organs (GLB): female reproductive organs and female bladder
// Usage: node --max-old-space-size=6000 scripts/build-models.mjs <STL folder> <3d-vh-f-united.glb>
//
// Entries in model-map.json:
//  "FMA24474"            whole STL file
//  "FMA16202@below:823"  only the part below that height in millimetres (or @above)
//  "FMA15571@bend:VH_F_…" a tube whose lower end is brought to a HuBMAP part
//  "hra:VH_F_cervix"     a part from the HuBMAP model
import { readFileSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { reorder, quantize } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..')
const [stlFolder, hraFile] = process.argv.slice(2)
if (!stlFolder || !hraFile) throw new Error('Pass the folder with STL files and the HuBMAP .glb file.')

// Total triangles per system. Fewer = lighter for old devices, but a rougher shape.
const TRIANGLE_BUDGET = { skeleton: 170_000, muscles: 190_000, organs: 150_000 }

const { 'hra-alignment': alignment, ...modelMap } = JSON.parse(readFileSync(join(rootDir, 'scripts/model-map.json'), 'utf8'))

/** Loads a binary STL and merges identical vertices. The source is in mm with Z up; the output is in metres with Y up. */
function loadStl(name) {
  const b = readFileSync(join(stlFolder, `${name}.stl`))
  const n = b.readUInt32LE(80)
  if (b.length !== 84 + n * 50) throw new Error(`${name}.stl is not a valid binary STL`)
  const vertices = new Map()
  const positions = []
  const ind = []
  for (let t = 0; t < n; t++) {
    const tri = []
    for (let v = 0; v < 3; v++) {
      const o = 84 + t * 50 + 12 + v * 12
      const x = b.readFloatLE(o), y = b.readFloatLE(o + 4), z = b.readFloatLE(o + 8)
      const key = `${x},${y},${z}`
      let i = vertices.get(key)
      if (i === undefined) {
        i = positions.length / 3
        vertices.set(key, i)
        positions.push(x / 1000, z / 1000, -y / 1000)
      }
      tri.push(i)
    }
    if (tri[0] !== tri[1] && tri[1] !== tri[2] && tri[0] !== tri[2]) ind.push(...tri)
  }
  return { positions: new Float32Array(positions), ind: new Uint32Array(ind) }
}

/** Keeps the part of the mesh above or below the given height and closes the cut. */
function cutAt({ positions, ind }, side, heightMm) {
  const h = heightMm / 1000
  const kept = []
  for (let t = 0; t < ind.length; t += 3) {
    const y = (positions[ind[t] * 3 + 1] + positions[ind[t + 1] * 3 + 1] + positions[ind[t + 2] * 3 + 1]) / 3
    if (side === 'above' ? y >= h : y < h) kept.push(ind[t], ind[t + 1], ind[t + 2])
  }
  const edges = new Set()
  for (let t = 0; t < kept.length; t += 3)
    for (let k = 0; k < 3; k++) edges.add(`${kept[t + k]},${kept[t + ((k + 1) % 3)]}`)
  const boundary = [...edges].map((e) => e.split(',').map(Number)).filter(([a, b]) => !edges.has(`${b},${a}`))
  const p = [...positions]
  const center = [0, 0, 0]
  for (const [a] of boundary) for (let k = 0; k < 3; k++) center[k] += positions[a * 3 + k] / boundary.length
  const c = p.length / 3
  p.push(...center)
  for (const [a, b] of boundary) kept.push(b, a, c)
  return { positions: new Float32Array(p), ind: new Uint32Array(kept) }
}

/** A part of the HuBMAP model, moved into the pelvis of our model. The matrix comes from aligning the hip bones and sacrum. */
function loadHra(name) {
  const node = hra.getRoot().listNodes().find((n) => n.getName() === name)
  if (!node?.getMesh()) throw new Error(`The HuBMAP model has no part "${name}"`)
  const vertices = new Map(), positions = [], ind = [], m = alignment
  for (const primitive of node.getMesh().listPrimitives()) {
    const p = primitive.getAttribute('POSITION'), v = []
    for (const i of primitive.getIndices().getArray()) {
      p.getElement(i, v)
      const key = v.map((x) => x.toFixed(6)).join()
      if (!vertices.has(key)) {
        vertices.set(key, positions.length / 3)
        for (let k = 0; k < 3; k++) positions.push(m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + m[12 + k])
      }
      ind.push(vertices.get(key))
    }
  }
  return { positions: new Float32Array(positions), ind: new Uint32Array(ind) }
}

/** Smoothly moves the lower 12 cm of a tube so that it ends at the centre of the given target. */
function bend({ positions, ind }, target) {
  const center = (p, condition) => {
    const z = [0, 0, 0]
    let n = 0
    for (let i = 0; i < p.length; i += 3) if (condition(i)) { n++; for (let k = 0; k < 3; k++) z[k] += p[i + k] }
    return z.map((x) => x / n)
  }
  let bottom = Infinity
  for (let i = 1; i < positions.length; i += 3) bottom = Math.min(bottom, positions[i])
  const end = center(positions, (i) => positions[i + 1] < bottom + 0.003)
  const goal = center(target, () => true)
  for (let i = 0; i < positions.length; i += 3) {
    const u = Math.max(0, 1 - Math.max(0, positions[i + 1] - end[1]) / 0.12)
    const w = u * u * (3 - 2 * u)
    for (let k = 0; k < 3; k++) positions[i + k] += (goal[k] - end[k]) * w
  }
  return { positions, ind }
}

function loadPiece(saved) {
  if (saved.startsWith('hra:')) return loadHra(saved.slice(4))
  const [name, cut] = saved.split('@')
  if (!cut) return loadStl(name)
  const [side, height] = cut.split(':')
  if (side === 'bend') return bend(loadStl(name), loadHra(height).positions)
  return cutAt(loadStl(name), side, Number(height))
}

function computeNormals(positions, ind) {
  const nor = new Float32Array(positions.length)
  for (let t = 0; t < ind.length; t += 3) {
    const [a, b, c] = [ind[t] * 3, ind[t + 1] * 3, ind[t + 2] * 3]
    const ux = positions[b] - positions[a], uy = positions[b + 1] - positions[a + 1], uz = positions[b + 2] - positions[a + 2]
    const vx = positions[c] - positions[a], vy = positions[c + 1] - positions[a + 1], vz = positions[c + 2] - positions[a + 2]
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
const hra = await io.read(hraFile)

for (const [system, parts] of Object.entries(modelMap)) {
  const pieces = []
  for (const [id, sides] of Object.entries(parts))
    for (const [side, files] of Object.entries(sides))
      pieces.push({ name: `${id}__${side}`, geo: files.map(loadPiece) })

  // The budget is split by the square root of the triangle count, so that small bones keep their shape.
  const all = pieces.flatMap((k) => k.geo)
  const weightSum = all.reduce((s, g) => s + Math.sqrt(g.ind.length / 3), 0)

  const doc = new Document()
  const gltfBuffer = doc.createBuffer()
  const sceneNode = doc.createScene(system)
  let total = 0
  for (const { name, geo } of pieces) {
    const positions = [], nor = [], ind = []
    for (const g of geo) {
      const target = Math.max(120, Math.round((TRIANGLE_BUDGET[system] * Math.sqrt(g.ind.length / 3)) / weightSum)) * 3
      const next = target < g.ind.length
        ? MeshoptSimplifier.simplify(g.ind, g.positions, 3, target, 0.05, [])[0]
        : g.ind
      const [remap, count] = MeshoptSimplifier.compactMesh(next.slice())
      const p = new Float32Array(count * 3)
      remap.forEach((j, i) => { if (j !== 0xffffffff) p.set(g.positions.subarray(i * 3, i * 3 + 3), j * 3) })
      const localIndices = next.map((i) => remap[i])
      const vertexOffset = positions.length / 3
      for (const v of p) positions.push(v)
      for (const v of computeNormals(p, localIndices)) nor.push(v)
      for (const v of localIndices) ind.push(v + vertexOffset)
    }
    total += ind.length / 3
    const accessor = (items, tip) => doc.createAccessor().setArray(items).setType(tip).setBuffer(gltfBuffer)
    const primitive = doc.createPrimitive()
      .setAttribute('POSITION', accessor(new Float32Array(positions), 'VEC3'))
      .setAttribute('NORMAL', accessor(new Float32Array(nor), 'VEC3'))
      .setIndices(accessor(new Uint32Array(ind), 'SCALAR'))
    sceneNode.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(primitive)))
  }
  doc.getRoot().getAsset().copyright =
    'BodyParts3D, (c) The Database Center for Life Science, CC BY-SA 2.1 Japan. ' +
    (system === 'organs' ? 'Female organs: HuBMAP, Browne and Schlehlein, CC BY 4.0, doi 10.48539/HBM352.BTSQ.586. ' : '') +
    'Modified: merged and simplified.'
  // One shared quantization for the whole scene, so that neighbouring bones do not drift apart.
  await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizationVolume: 'scene' }))
  doc.createExtension(KHRMeshQuantization).setRequired(true)
  doc.createExtension(EXTMeshoptCompression).setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  const output = join(rootDir, `public/models/${system}.glb`)
  await io.write(output, doc)
  console.log(system, pieces.length, 'parts,', total, 'triangles,', (statSync(output).size / 1e6).toFixed(2), 'MB')
}
