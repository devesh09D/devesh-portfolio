import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

const RED = new THREE.Color('#d8141c')
const EMBER = new THREE.Color('#ff3a1a')
const ASH = new THREE.Color('#6b6b70')
const WHITE = new THREE.Color('#ffffff')
const BG = 0x050505

// Scroll progress -> position on the camera path. Flat-ish stretches = the camera "dwells" there.
const KEYS = [
  [0, 0], [0.08, 0.1], [0.16, 0.17], [0.26, 0.2], [0.3, 0.26],
  [0.62, 0.6],
  [0.66, 0.635], [0.73, 0.655], // service 1
  [0.75, 0.72], [0.82, 0.745], // service 2
  [0.84, 0.81], [0.91, 0.835], // service 3
  [0.95, 0.92], [1, 0.955],
]
export const progressToT = (p) => {
  for (let i = 1; i < KEYS.length; i++) {
    const [p0, t0] = KEYS[i - 1], [p1, t1] = KEYS[i]
    if (p <= p1) return t0 + ((p - p0) / (p1 - p0)) * (t1 - t0)
  }
  return KEYS[KEYS.length - 1][1]
}

export const CARD_T = (i, n) => 0.32 + (i / Math.max(1, n - 1)) * 0.25
export const SERVICE_T = [0.68, 0.775, 0.865]

const dot = (() => {
  let tex
  return () => {
    if (tex) return tex
    const c = document.createElement('canvas'); c.width = c.height = 64
    const g = c.getContext('2d')
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.35, 'rgba(255,255,255,0.6)'); grd.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64)
    tex = new THREE.CanvasTexture(c)
    return tex
  }
})()

const points = (positions, colors, size, opacity = 1) => {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  const mat = new THREE.PointsMaterial({
    size, map: dot(), vertexColors: true, transparent: true, opacity,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  })
  return new THREE.Points(geo, mat)
}

// Chapter card: role + year, big name, one line
function chapterTexture(ch, i) {
  const W = 1024, H = 640, r = 36
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')
  g.beginPath(); g.roundRect(0, 0, W, H, r); g.clip()
  g.fillStyle = '#08080a'; g.fillRect(0, 0, W, H)
  const glow = g.createRadialGradient(W * 0.5, H * 1.15, 0, W * 0.5, H * 1.15, W * 0.75)
  glow.addColorStop(0, 'rgba(200,16,20,0.45)'); glow.addColorStop(1, 'rgba(200,16,20,0)')
  g.fillStyle = glow; g.fillRect(0, 0, W, H)
  g.strokeStyle = 'rgba(255,255,255,0.035)'; g.lineWidth = 1
  for (let x = 0; x < W; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke() }
  for (let y = 0; y < H; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke() }

  g.fillStyle = 'rgba(255,255,255,0.45)'; g.font = '500 26px "JetBrains Mono", monospace'
  g.fillText(String(i + 1).padStart(2, '0') + '  /  ' + (ch.role || '').toUpperCase(), 48, 70)
  g.textAlign = 'right'; g.fillText((ch.when || '').toUpperCase(), W - 48, 70); g.textAlign = 'left'

  let size = 150
  g.font = `${size}px Anton, Impact, sans-serif`
  while (g.measureText(ch.name.toUpperCase()).width > W - 96 && size > 60) { size -= 6; g.font = `${size}px Anton, Impact, sans-serif` }
  g.fillStyle = '#e2e2e5'; g.fillText(ch.name.toUpperCase(), 44, 330)
  g.fillStyle = '#ff2b2b'; g.fillRect(48, 362, 120, 6)

  g.fillStyle = 'rgba(255,255,255,0.62)'; g.font = '400 30px Inter, system-ui, sans-serif'
  const words = (ch.line || '').split(' '); let line = '', y = 440
  for (const w of words) {
    const test = line ? line + ' ' + w : w
    if (g.measureText(test).width > W - 110) { g.fillText(line, 48, y); line = w; y += 44 } else line = test
  }
  if (line) g.fillText(line, 48, y)

  g.strokeStyle = 'rgba(216,20,28,0.55)'; g.lineWidth = 3
  g.beginPath(); g.roundRect(1.5, 1.5, W - 3, H - 3, r); g.stroke()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}

// A phone-shaped "reel" for the content scene
function reelTexture(i) {
  const W = 360, H = 640, r = 34
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')
  g.beginPath(); g.roundRect(0, 0, W, H, r); g.clip()
  g.fillStyle = '#070708'; g.fillRect(0, 0, W, H)
  const gl = g.createRadialGradient(W * (0.3 + (i % 3) * 0.2), H * 0.42, 0, W * 0.5, H * 0.42, H * 0.55)
  gl.addColorStop(0, 'rgba(220,24,28,0.55)'); gl.addColorStop(1, 'rgba(220,24,28,0)')
  g.fillStyle = gl; g.fillRect(0, 0, W, H)
  g.fillStyle = 'rgba(255,255,255,0.85)'
  g.beginPath(); g.moveTo(W / 2 - 22, H * 0.42 - 30); g.lineTo(W / 2 + 32, H * 0.42); g.lineTo(W / 2 - 22, H * 0.42 + 30); g.closePath(); g.fill()
  g.fillStyle = 'rgba(255,255,255,0.28)'
  g.beginPath(); g.roundRect(24, H - 120, 220, 16, 8); g.fill()
  g.beginPath(); g.roundRect(24, H - 92, 150, 16, 8); g.fill()
  for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(W - 40, H * 0.58 + k * 62, 16, 0, Math.PI * 2); g.fill() }
  g.fillStyle = '#ff2b2b'; g.beginPath(); g.roundRect(24, H - 52, (W - 48) * (0.35 + (i % 4) * 0.15), 6, 3); g.fill()
  g.strokeStyle = 'rgba(216,20,28,0.6)'; g.lineWidth = 3
  g.beginPath(); g.roundRect(1.5, 1.5, W - 3, H - 3, r); g.stroke()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

const fib = (i, n, r) => {
  const y = 1 - (i / (n - 1)) * 2, rad = Math.sqrt(1 - y * y), th = i * Math.PI * (3 - Math.sqrt(5))
  return new THREE.Vector3(Math.cos(th) * rad * r, y * r, Math.sin(th) * rad * r)
}

export async function createJourney(canvas, { chapters, onCardHover, onCardClick, onReady }) {
  const mobile = window.matchMedia('(max-width: 760px)').matches
  // Visitors who asked their system for less motion get a calmer flight: no sway, slower spins
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const fine = window.matchMedia('(pointer: fine)').matches
  const spin = reduce ? 0.25 : 1
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.5 : 1.75))
  renderer.setClearColor(BG, 1)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.85

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(BG)
  scene.fog = new THREE.FogExp2(BG, 0.065)
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400)

  // Camera path, flying down -z with gentle sways
  const path = new THREE.CatmullRomCurve3([
    [0, 0, 14], [0, 0, 2], [-0.6, 0.3, -12], [0.8, 0.4, -26], [0, -0.2, -44], [-1, 0, -62],
    [0.8, 0.3, -80], [0, 0, -98], [-0.5, -0.2, -116], [0, 0, -134], [0, 0, -150], [0, 0, -164],
  ].map((v) => new THREE.Vector3(...v)), false, 'catmullrom', 0.4)
  const at = (t) => path.getPointAt(THREE.MathUtils.clamp(t, 0, 1))
  const sideAt = (t) => {
    const tan = path.getTangentAt(THREE.MathUtils.clamp(t, 0, 1))
    return new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize()
  }

  // ---- Ambient dust along the whole route
  {
    const n = mobile ? 2500 : 6000, pos = [], col = []
    for (let i = 0; i < n; i++) {
      const p = at(Math.random())
      pos.push(p.x + (Math.random() - 0.5) * 26, p.y + (Math.random() - 0.5) * 16, p.z + (Math.random() - 0.5) * 12)
      const c = Math.random() < 0.35 ? EMBER : ASH, k = 0.15 + Math.random() * 0.35
      col.push(c.r * k, c.g * k, c.b * k)
    }
    scene.add(points(pos, col, 0.055))
  }

  // ---- 1. Opening ring + particle swarm that bursts as you fly through
  const ringCenter = at(0.075)
  const ring = new THREE.Group(); ring.position.copy(ringCenter); scene.add(ring)
  const torus = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.022, 16, 160), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2a1c').multiplyScalar(1.6), transparent: true }))
  const torus2 = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.006, 8, 160), new THREE.MeshBasicMaterial({ color: 0x3a3a3e }))
  ring.add(torus, torus2)
  const swarmN = mobile ? 2000 : 4500
  const swarmBase = new Float32Array(swarmN * 3), swarmSpeed = new Float32Array(swarmN)
  const swarm = (() => {
    const pos = [], col = []
    for (let i = 0; i < swarmN; i++) {
      const a = Math.random() * Math.PI * 2, rr = 1.4 + (Math.random() - 0.5) * 0.9 * Math.random()
      const x = Math.cos(a) * rr, y = Math.sin(a) * rr, z = (Math.random() - 0.5) * 0.6
      swarmBase.set([x, y, z], i * 3); swarmSpeed[i] = 0.5 + Math.random() * 1.5
      pos.push(x, y, z)
      const c = Math.random() < 0.85 ? EMBER : new THREE.Color('#ff9a5a'), k = 0.35 + Math.random() * 0.65
      col.push(c.r * k, c.g * k, c.b * k)
    }
    return points(pos, col, 0.05)
  })()
  swarm.material.fog = false
  ring.add(swarm)
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot(), color: '#b3100c', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }))
  flash.scale.set(4, 4, 1); ring.add(flash)

  // ---- 2. Chrome knot beside the title
  const titleT = 0.2
  const knot = new THREE.Mesh(
    new THREE.TorusKnotGeometry(1.05, 0.26, 260, 36, 2, 3),
    new THREE.MeshPhysicalMaterial({ color: 0x2c2c30, metalness: 1, roughness: 0.32, clearcoat: 0.3, envMapIntensity: 0.12 }),
  )
  knot.position.copy(at(titleT + 0.02)).add(sideAt(titleT).multiplyScalar(mobile ? 0 : 2.4)).add(new THREE.Vector3(0, mobile ? 1.3 : 0, 0))
  scene.add(knot)
  const keyLight = new THREE.PointLight('#ff1e12', 40, 12); keyLight.position.copy(knot.position).add(new THREE.Vector3(1.5, 1.5, -2.5)); scene.add(keyLight)
  const fillLight = new THREE.PointLight('#ff3a1a', 10, 10); fillLight.position.copy(knot.position).add(new THREE.Vector3(-3, -1, 2)); scene.add(fillLight)

  // ---- 3. Red double helix tunnel with chapter cards
  {
    const n = mobile ? 3000 : 7000, pos = [], col = []
    const t0 = 0.27, t1 = 0.61
    for (let i = 0; i < n; i++) {
      const u = Math.random(), t = t0 + u * (t1 - t0), p = at(t)
      const strand = i % 2, ang = u * Math.PI * 22 + strand * Math.PI
      const rr = 3.6 + (Math.random() - 0.5) * 0.25
      pos.push(p.x + Math.cos(ang) * rr + (Math.random() - 0.5) * 0.12, p.y + Math.sin(ang) * rr + (Math.random() - 0.5) * 0.12, p.z + (Math.random() - 0.5) * 0.2)
      const c = Math.random() < 0.92 ? RED : ASH, k = 0.3 + Math.random() * 0.6
      col.push(c.r * k, c.g * k, c.b * k)
    }
    scene.add(points(pos, col, 0.065))
  }
  const cards = []
  const cardGeo = new THREE.PlaneGeometry(3.2, 2)
  for (let i = 0; i < chapters.length; i++) {
    const t = CARD_T(i, chapters.length), side = i % 2 ? -1 : 1
    const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.94, side: THREE.DoubleSide, toneMapped: false })
    mat.map = chapterTexture(chapters[i], i)
    // Slightly below full white, so the bloom glow on the card title stays soft
    mat.color.setScalar(0.93)
    const m = new THREE.Mesh(cardGeo, mat)
    // On phones the cards are smaller and closer to the middle so they fit the narrow screen
    const p = at(t).add(sideAt(t).multiplyScalar(side * (mobile ? 0.65 : 2.1)))
    m.position.copy(p); m.rotation.y = side * (mobile ? -0.18 : -0.32)
    if (mobile) m.userData.s = 0.75
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot(), color: '#ff2b2b', transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending }))
    glow.scale.set(4.6, 3, 1); glow.position.z = -0.2; m.add(glow)
    m.userData = { ...m.userData, i, baseY: p.y, side }
    m.scale.setScalar(m.userData.s || 1)
    scene.add(m); cards.push(m)
  }

  // ---- 4. Services: each gets its own scene, to the right of the text
  const stationAt = (t) => at(t).add(sideAt(t).multiplyScalar(mobile ? 0 : 2.7)).add(new THREE.Vector3(0, mobile ? 1.3 : 0.15, 0))

  // 4a. Build your AI: a neural constellation with signals running along it, and a scanning ring
  const neural = new THREE.Group(); neural.position.copy(stationAt(SERVICE_T[0])); scene.add(neural)
  neural.scale.setScalar(0.8)
  const nodes = []
  {
    const n = 90, pos = [], col = []
    for (let i = 0; i < n; i++) {
      const v = fib(i, n, 1.8).add(new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4))
      nodes.push(v); pos.push(v.x, v.y, v.z)
      const c = Math.random() < 0.2 ? EMBER : ASH, k = Math.random() < 0.2 ? 1 : 0.7
      col.push(c.r * k, c.g * k, c.b * k)
    }
    const np = points(pos, col, 0.13); np.material.fog = false; neural.add(np)
  }
  const edges = []
  {
    const seg = []
    nodes.forEach((a, i) => {
      nodes.map((b, j) => [j, a.distanceTo(b)]).filter(([j]) => j !== i).sort((x, y) => x[1] - y[1]).slice(0, 3)
        .forEach(([j]) => { if (i < j) { edges.push([i, j]); seg.push(a.x, a.y, a.z, nodes[j].x, nodes[j].y, nodes[j].z) } })
    })
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3))
    neural.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: RED, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })))
  }
  const sigN = 60, sigEdge = new Int32Array(sigN), sigPhase = new Float32Array(sigN), sigSpeed = new Float32Array(sigN)
  const signals = (() => {
    const pos = [], col = []
    for (let i = 0; i < sigN; i++) {
      sigEdge[i] = Math.floor(Math.random() * edges.length); sigPhase[i] = Math.random(); sigSpeed[i] = 0.4 + Math.random() * 0.8
      pos.push(0, 0, 0); col.push(1, 0.35, 0.2)
    }
    const pts = points(pos, col, 0.09); pts.material.fog = false; return pts
  })()
  neural.add(signals)
  const scan = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.012, 6, 140, Math.PI * 0.55), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2a1c').multiplyScalar(1.4), fog: false }))
  const scanTrack = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.004, 6, 200), new THREE.MeshBasicMaterial({ color: 0x2a2a2e, fog: false }))
  neural.add(scan, scanTrack)

  // 4b. Grow with content: a carousel of reels
  const reels = new THREE.Group(); reels.position.copy(stationAt(SERVICE_T[1])); scene.add(reels)
  {
    const n = 8, geo = new THREE.PlaneGeometry(0.95, 1.69)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: reelTexture(i), transparent: true, opacity: 0.95, side: THREE.DoubleSide, toneMapped: false, fog: false }))
      m.position.set(Math.sin(a) * 2.1, Math.sin(a * 3) * 0.25, Math.cos(a) * 2.1)
      m.rotation.y = a
      reels.add(m)
    }
    const halo = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.006, 6, 200), new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.4, fog: false }))
    halo.rotation.x = Math.PI / 2; halo.position.y = -1.05; reels.add(halo)
  }
  reels.rotation.x = 0.12

  // 4c. Build a tech community: scattered sparks gather into one group as you arrive
  const crowd = new THREE.Group(); crowd.position.copy(stationAt(SERVICE_T[2])); scene.add(crowd)
  const crowdN = mobile ? 900 : 1800
  const crowdFrom = new Float32Array(crowdN * 3), crowdTo = new Float32Array(crowdN * 3)
  const crowdPts = (() => {
    const pos = [], col = []
    for (let i = 0; i < crowdN; i++) {
      const dir = new THREE.Vector3().randomDirection()
      const from = dir.clone().multiplyScalar(4 + Math.random() * 7)
      const to = i % 5 === 0 ? new THREE.Vector3().randomDirection().multiplyScalar(Math.random() * 0.6) : fib(i, crowdN, 1.55)
      crowdFrom.set([from.x, from.y, from.z], i * 3); crowdTo.set([to.x, to.y, to.z], i * 3)
      pos.push(from.x, from.y, from.z)
      const c = i % 5 === 0 ? EMBER : (Math.random() < 0.5 ? RED : ASH), k = 0.5 + Math.random() * 0.5
      col.push(c.r * k, c.g * k, c.b * k)
    }
    const pts = points(pos, col, 0.07); pts.material.fog = false; return pts
  })()
  crowd.add(crowdPts)
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot(), color: '#c4120e', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }))
  core.scale.set(3, 3, 1); crowd.add(core)

  // ---- 5. Ending ring of particles
  const end = new THREE.Group(); end.position.copy(at(1)); scene.add(end)
  {
    const n = mobile ? 2500 : 6000, pos = [], col = []
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, rr = 4.5 + Math.pow(Math.random(), 3) * 3 * (Math.random() < 0.5 ? -1 : 1) * 0.5
      pos.push(Math.cos(a) * rr, Math.sin(a) * rr, (Math.random() - 0.5) * 0.8)
      const c = Math.random() < 0.9 ? RED : EMBER, k = 0.25 + Math.random() * 0.6
      col.push(c.r * k, c.g * k, c.b * k)
    }
    end.add(points(pos, col, 0.06))
  }

  // ---- Post
  const composer = new EffectComposer(renderer)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.7, 0.6, 0.55)
  composer.addPass(bloom)
  composer.addPass(new OutputPass())

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight
    renderer.setSize(w, h, false); composer.setSize(w, h); bloom.setSize(w, h)
    camera.aspect = w / h; camera.fov = w / h < 0.8 ? 70 : 55; camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)

  // ---- Interaction
  const mouse = new THREE.Vector2(), smooth = new THREE.Vector2()
  const ray = new THREE.Raycaster()
  let hovered = null
  const onMove = (e) => {
    const r = canvas.getBoundingClientRect()
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
  }
  // Raycast at the click itself, so a tap on a phone works without a hover first
  const onClick = (e) => {
    onMove(e); ray.setFromCamera(mouse, camera)
    const hit = ray.intersectObjects(cards, false)[0]
    if (hit && hit.distance < 14) onCardClick?.(hit.object.userData.i)
  }
  window.addEventListener('pointermove', onMove)
  canvas.addEventListener('click', onClick)

  // ---- Loop
  let target = 0, cur = 0, raf = 0, running = true, last = performance.now(), time = 0
  const pos = swarm.geometry.attributes.position
  const tick = (now) => {
    raf = requestAnimationFrame(tick)
    if (!running) return
    const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt * spin
    cur += (target - cur) * Math.min(1, dt * 4)
    const t = progressToT(cur)

    // camera
    const p = at(t), look = at(Math.min(1, t + 0.03))
    if (!reduce) smooth.lerp(mouse, Math.min(1, dt * 3))
    camera.position.copy(p).add(new THREE.Vector3(smooth.x * 0.5, smooth.y * 0.3, 0))
    camera.lookAt(look)
    if (!reduce) camera.rotation.z += Math.sin(time * 0.3) * 0.01

    // burst: 0 until the camera nears the ring, 1 once it has flown through
    const b = THREE.MathUtils.smoothstep(t, 0.03, 0.11)
    for (let i = 0; i < swarmN; i++) {
      const k = 1 + b * (0.4 + swarmSpeed[i] * 1.1)
      const wob = Math.sin(time * 0.8 + i) * 0.03 * (1 - b)
      pos.array[i * 3] = swarmBase[i * 3] * k + wob
      pos.array[i * 3 + 1] = swarmBase[i * 3 + 1] * k + wob
      pos.array[i * 3 + 2] = swarmBase[i * 3 + 2] - b * swarmSpeed[i] * 16
    }
    pos.needsUpdate = true
    swarm.material.opacity = 1 - b * 0.45
    swarm.material.size = 0.05 + b * 0.09
    swarm.rotation.z = time * 0.15
    flash.material.opacity = Math.sin(Math.PI * b) * 0.12
    flash.scale.setScalar(4 + b * 6)
    torus.rotation.z = time * 0.4; torus2.rotation.z = -time * 0.3
    torus.material.opacity = 1 - b

    knot.rotation.x = time * 0.25; knot.rotation.y = time * 0.35

    // cards float; find hovered
    cards.forEach((m, i) => { m.position.y = m.userData.baseY + Math.sin(time * 0.9 + i) * 0.12; m.rotation.z = Math.sin(time * 0.5 + i) * 0.02 })
    // Hover highlight only with a real mouse; on touch screens the cards react to taps
    let h = null
    if (fine) { ray.setFromCamera(mouse, camera); const hit = ray.intersectObjects(cards, false)[0]; h = hit && hit.distance < 14 ? hit.object : null }
    if (h !== hovered) { hovered = h; canvas.style.cursor = h ? 'pointer' : ''; onCardHover?.(h ? h.userData.i : -1) }
    cards.forEach((m) => { const s = (m.userData.s || 1) * (m === hovered ? 1.08 : 1); m.scale.lerp(new THREE.Vector3(s, s, s), Math.min(1, dt * 8)) })

    // services
    const sp = signals.geometry.attributes.position
    for (let i = 0; i < sigN; i++) {
      sigPhase[i] += dt * sigSpeed[i]
      if (sigPhase[i] > 1) { sigPhase[i] = 0; sigEdge[i] = Math.floor(Math.random() * edges.length) }
      const [a, b2] = edges[sigEdge[i]], A = nodes[a], B = nodes[b2], f = sigPhase[i]
      sp.array[i * 3] = A.x + (B.x - A.x) * f; sp.array[i * 3 + 1] = A.y + (B.y - A.y) * f; sp.array[i * 3 + 2] = A.z + (B.z - A.z) * f
    }
    sp.needsUpdate = true
    neural.rotation.y = time * 0.18; neural.rotation.x = Math.sin(time * 0.2) * 0.15
    scan.rotation.z = -time * 1.2

    reels.rotation.y = time * 0.25

    const lp = THREE.MathUtils.smoothstep(t, 0.79, 0.835)
    const cpos = crowdPts.geometry.attributes.position
    for (let i = 0; i < crowdN * 3; i++) cpos.array[i] = crowdFrom[i] + (crowdTo[i] - crowdFrom[i]) * lp
    cpos.needsUpdate = true
    crowd.rotation.y = time * 0.15 * (0.4 + lp)
    core.material.opacity = lp * 0.35 + Math.sin(time * 2) * 0.04 * lp

    end.rotation.z = -time * 0.05

    composer.render()
    if (!readySent) { readySent = true; onReady?.() }
  }
  let readySent = false
  renderer.compile(scene, camera)
  raf = requestAnimationFrame(tick)

  return {
    setProgress: (p) => { target = p },
    jump: (p) => { target = cur = p },
    setRunning: (v) => { running = v; last = performance.now() },
    destroy: () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('click', onClick)
      scene.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose() } })
      pmrem.dispose(); composer.dispose(); renderer.dispose()
    },
  }
}
