// Atmosphere layer: slow floating dust motes lit by the light line, plus
// short-lived "sand" bursts used when letters disintegrate.

const rand = (a, b) => a + Math.random() * (b - a)

export function createDust(canvas) {
  const ctx = canvas.getContext('2d')
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const W = window.innerWidth
  const H = window.innerHeight
  canvas.width = W * dpr
  canvas.height = H * dpr
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

  // attract > 0 pulls motes to (cx, cy); < 0 blows them outward
  const state = { attract: 0, light: 0.4, cx: W / 2, cy: H / 2 }
  const motes = Array.from({ length: W < 700 ? 80 : 160 }, () => ({
    x: rand(0, W),
    y: rand(0, H),
    z: rand(0.15, 1),
    ph: rand(0, 100),
  }))
  let bits = []
  let last = performance.now()

  function burst(points, o = {}) {
    const max = o.max ?? 1600
    const stepN = Math.max(1, Math.ceil(points.length / max))
    for (let i = 0; i < points.length; i += stepN) {
      const [x, y] = points[i]
      bits.push({
        x,
        y,
        vx: rand(o.vx0 ?? 40, o.vx1 ?? 240),
        vy: rand(o.vy0 ?? -140, o.vy1 ?? 20),
        life: -rand(0, o.stagger ?? 0.35), // small delay so it peels off
        max: rand(1.1, 2.3),
        r: rand(0.7, 1.7),
        red: Math.random() < 0.18,
        ph: rand(0, 100),
      })
    }
  }

  function render() {
    const nowT = performance.now()
    const dt = Math.min(0.05, (nowT - last) / 1000)
    last = nowT
    const t = nowT / 1000
    ctx.clearRect(0, 0, W, H)

    // Motes
    for (const m of motes) {
      m.y -= (5 + 14 * m.z) * dt
      m.x += Math.sin(t * 0.35 + m.ph) * 6 * m.z * dt
      if (state.attract) {
        const k = state.attract * dt * (0.6 + m.z)
        m.x += (state.cx - m.x) * k
        m.y += (state.cy - m.y) * k
      }
      if (m.y < -10) m.y = H + 10
      if (m.x < -10) m.x = W + 10
      if (m.x > W + 10) m.x = -10
      if (m.y > H + 10) m.y = -10
      const band = Math.exp(-Math.pow((m.y - H / 2) / (H * 0.2), 2))
      const a = (0.05 + 0.22 * m.z) * (0.45 + band * state.light * 1.4)
      ctx.globalAlpha = Math.min(0.9, a)
      ctx.fillStyle = band * state.light > 0.5 && m.z > 0.75 ? '#ff6b6b' : '#ffffff'
      ctx.beginPath()
      ctx.arc(m.x, m.y, 0.5 + 1.5 * m.z, 0, Math.PI * 2)
      ctx.fill()
    }

    // Sand bits
    if (bits.length) {
      const white = new Path2D()
      const red = new Path2D()
      const alive = []
      for (const b of bits) {
        b.life += dt
        if (b.life < 0) {
          white.moveTo(b.x + b.r, b.y)
          white.arc(b.x, b.y, b.r, 0, Math.PI * 2)
          alive.push(b)
          continue
        }
        if (b.life > b.max) continue
        b.vx *= 0.986
        b.vy = b.vy * 0.986 - 26 * dt
        b.x += (b.vx + Math.sin(t * 3 + b.ph) * 30) * dt
        b.y += b.vy * dt
        const r = b.r * (1 - b.life / b.max)
        if (r < 0.2) continue
        const p = b.red ? red : white
        p.moveTo(b.x + r, b.y)
        p.arc(b.x, b.y, r, 0, Math.PI * 2)
        alive.push(b)
      }
      bits = alive
      ctx.globalAlpha = 0.9
      ctx.fillStyle = '#ffffff'
      ctx.fill(white)
      ctx.fillStyle = '#ff2b2b'
      ctx.fill(red)
    }
    ctx.globalAlpha = 1
  }

  return { state, burst, render }
}
