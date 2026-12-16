// Canvas dot engine for the intro.
// Text glyphs are sampled into points, the cut-out photo is sampled into a
// halftone grid, and each dot flies from a letter to its place in the portrait.

const smooth = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const rand = (a, b) => a + Math.random() * (b - a)

// Points inside the given letters, drawn exactly where the DOM letters sit
export function sampleLetters(letters, W, H, gap = 3) {
  const off = document.createElement('canvas')
  off.width = W
  off.height = H
  const c = off.getContext('2d', { willReadFrequently: true })
  c.fillStyle = '#fff'
  c.textAlign = 'center'
  c.textBaseline = 'alphabetic'
  for (const l of letters) {
    c.font = `${l.size}px ${l.family}`
    const m = c.measureText(l.char)
    // Same baseline maths the browser uses for a line box of height l.h
    const asc = m.fontBoundingBoxAscent
    const desc = m.fontBoundingBoxDescent
    c.fillText(l.char, l.cx, l.top + (l.h - (asc + desc)) / 2 + asc)
  }
  const d = c.getImageData(0, 0, W, H).data
  const pts = []
  for (let y = 0; y < H; y += gap) {
    for (let x = 0; x < W; x += gap) {
      if (d[(y * W + x) * 4 + 3] > 128) pts.push([x, y])
    }
  }
  return pts
}

// Read the DOM letters' positions for sampleLetters
export function measureLetters(nodes) {
  return nodes.map((l) => {
    const r = l.getBoundingClientRect()
    const cs = getComputedStyle(l)
    return {
      char: l.textContent,
      cx: r.left + r.width / 2,
      top: r.top,
      h: r.height,
      size: parseFloat(cs.fontSize) * (r.height / l.offsetHeight || 1),
      family: cs.fontFamily,
    }
  })
}

export function createDots(canvas, gridCanvas) {
  const ctx = canvas.getContext('2d')
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const W = window.innerWidth
  const H = window.innerHeight
  for (const c of [canvas, gridCanvas]) {
    c.width = W * dpr
    c.height = H * dpr
    c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  const state = { morph: 0, exit: 0, shimmer: 0, interactive: false, ring: 0, cx: W / 2, cy: H / 2 }
  const pointer = { x: -9999, y: -9999 }
  let n = 0
  let SX, SY, CX, CY, TX, TY, TR, DL, OX, OY, PH, AC
  let step = 6
  let box = { left: 0, top: 0, bw: 0, bh: 0 }

  const sampleText = (letters, gap = 3) => sampleLetters(letters, W, H, gap)

  // Halftone grid of the photo: brighter = bigger dot (histogram-equalised)
  function samplePortrait(img) {
    let bh = H * 0.78
    let bw = (bh * img.naturalWidth) / img.naturalHeight
    if (bw > W * 0.9) {
      bw = W * 0.9
      bh = (bw * img.naturalHeight) / img.naturalWidth
    }
    step = Math.max(4, Math.round(bh / 135))
    const cols = Math.floor(bw / step)
    const rows = Math.floor(bh / step)
    const left = (W - cols * step) / 2
    const top = H * 0.53 - (rows * step) / 2

    const off = document.createElement('canvas')
    off.width = cols
    off.height = rows
    const c = off.getContext('2d', { willReadFrequently: true })
    c.imageSmoothingQuality = 'high'
    c.drawImage(img, 0, 0, cols, rows)
    const d = c.getImageData(0, 0, cols, rows).data

    const cells = []
    const grid = new Int32Array(cols * rows).fill(-1)
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4
        const a = d[i + 3]
        if (a < 140) continue
        const lum = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
        grid[y * cols + x] = cells.length
        cells.push({ x: left + (x + 0.5) * step, y: top + (y + 0.5) * step, gx: x, gy: y, lum, a, fy: y / rows })
      }
    }
    // Global rank (overall tone) blended with local rank (detail), so a dark
    // face against a bright hoodie still shows its features
    const order = cells.map((_, i) => i).sort((a, b) => cells[a].lum - cells[b].lum)
    order.forEach((ci, rank) => (cells[ci].g = rank / Math.max(1, cells.length - 1)))
    const K = 7
    for (const cell of cells) {
      let below = 0
      let total = 0
      for (let y = Math.max(0, cell.gy - K); y <= Math.min(rows - 1, cell.gy + K); y++) {
        for (let x = Math.max(0, cell.gx - K); x <= Math.min(cols - 1, cell.gx + K); x++) {
          const j = grid[y * cols + x]
          if (j < 0) continue
          total++
          if (cells[j].lum < cell.lum) below++
        }
      }
      const local = total ? below / total : cell.g
      const b = 0.55 * local + 0.45 * cell.g
      const fade = Math.min(1, (1 - cell.fy) / 0.2) // soft bottom edge
      cell.r = step * 0.5 * (0.14 + 0.86 * Math.pow(b, 1.05)) * (cell.a / 255) * fade
    }
    box = { left, top, bw: cols * step, bh: rows * step }
    return { targets: cells.filter((c) => c.r > 0.35), box }
  }

  function drawGrid() {
    const g = gridCanvas.getContext('2d')
    g.clearRect(0, 0, W, H)
    const max = Math.hypot(W / 2, H / 2)
    for (let y = step / 2; y < H; y += step) {
      for (let x = step / 2; x < W; x += step) {
        const k = 1 - Math.hypot(x - W / 2, y - H * 0.53) / max
        g.fillStyle = `rgba(255,255,255,${(0.03 + 0.1 * k * k).toFixed(3)})`
        g.beginPath()
        g.arc(x, y, 0.85, 0, Math.PI * 2)
        g.fill()
      }
    }
  }

  function build(textPts, targets) {
    n = targets.length
    const F = (k) => new Float32Array(k)
    SX = F(n); SY = F(n); CX = F(n); CY = F(n); TX = F(n); TY = F(n)
    TR = F(n); DL = F(n); OX = F(n); OY = F(n); PH = F(n); AC = new Uint8Array(n)

    // Left letters feed the left of the portrait, right feed the right
    const tOrder = targets.map((t, i) => [t.x + rand(-60, 60), i]).sort((a, b) => a[0] - b[0])
    const sPts = textPts.length ? [...textPts].sort((a, b) => a[0] - b[0]) : [[W / 2, H / 2]]
    const top = Math.min(...targets.map((t) => t.y))
    const span = Math.max(...targets.map((t) => t.y)) - top || 1

    tOrder.forEach(([, ti], k) => {
      const t = targets[ti]
      const s = sPts[Math.floor((k / n) * sPts.length)]
      const sx = s[0] + rand(-1.2, 1.2)
      const sy = s[1] + rand(-1.2, 1.2)
      const ang = rand(0, Math.PI * 2)
      const burst = rand(60, 280)
      SX[ti] = sx
      SY[ti] = sy
      CX[ti] = sx + (t.x - sx) * 0.35 + Math.cos(ang) * burst
      CY[ti] = sy + (t.y - sy) * 0.35 + Math.sin(ang) * burst
      TX[ti] = t.x
      TY[ti] = t.y
      TR[ti] = t.r
      DL[ti] = 0.55 * (0.2 * Math.random() + 0.8 * ((t.y - top) / span))
      PH[ti] = rand(0, 100)
      AC[ti] = 0 // red is reserved for the scan line
    })
  }

  function render() {
    if (!n) return
    ctx.clearRect(0, 0, W, H)
    const m = state.morph
    const ex = state.exit
    const time = performance.now() / 1000
    const white = new Path2D()
    const red = new Path2D()

    // Shockwave rings when the word bursts
    if (state.ring > 0 && state.ring < 1) {
      const k = state.ring
      const maxR = Math.hypot(W, H) * 0.6
      ctx.lineWidth = 2.5 * (1 - k) + 0.5
      ctx.strokeStyle = `rgba(255,43,43,${(1 - k) * 0.9})`
      ctx.beginPath()
      ctx.arc(state.cx, state.cy, k * maxR, 0, Math.PI * 2)
      ctx.stroke()
      ctx.strokeStyle = `rgba(255,255,255,${(1 - k) * 0.5})`
      ctx.beginPath()
      ctx.arc(state.cx, state.cy, k * maxR * 0.62, 0, Math.PI * 2)
      ctx.stroke()
    }

    // Red scan line that locks the portrait in, top to bottom
    const scan = (m - 0.5) / 0.45
    const scanY = box.top + box.bh * scan
    const scanning = scan > 0 && scan < 1
    const R = Math.min(W, H) * 0.12
    const R2 = R * R

    for (let i = 0; i < n; i++) {
      let t = (m - DL[i]) / 0.45
      t = t < 0 ? 0 : t > 1 ? 1 : t
      const e = smooth(t)
      const u = 1 - e
      let x = u * u * SX[i] + 2 * u * e * CX[i] + e * e * TX[i]
      let y = u * u * SY[i] + 2 * u * e * CY[i] + e * e * TY[i]
      let r = 1.2 + (TR[i] - 1.2) * e

      if (e === 0 && state.shimmer) {
        x += Math.sin(time * 4 + PH[i]) * 0.9 * state.shimmer
        y += Math.cos(time * 3 + PH[i]) * 0.9 * state.shimmer
      }
      if (e === 1) r *= 0.9 + 0.1 * Math.sin(time * 2.2 + PH[i])

      // Cursor pushes dots away, they spring back
      let px = 0
      let py = 0
      if (state.interactive) {
        const dx = x - pointer.x
        const dy = y - pointer.y
        const d2 = dx * dx + dy * dy
        if (d2 < R2 && d2 > 0.01) {
          const d = Math.sqrt(d2)
          const f = (1 - d / R) ** 2 * R * 0.45
          px = (dx / d) * f
          py = (dy / d) * f
        }
      }
      OX[i] += (px - OX[i]) * 0.14
      OY[i] += (py - OY[i]) * 0.14
      x += OX[i]
      y += OY[i]

      if (ex > 0) {
        const k = ex * ex * (1.2 + (PH[i] % 1.5))
        x += (x - W / 2) * k
        y += (y - H / 2) * k
        r *= 1 - ex
      }
      if (r < 0.3) continue
      const lit = scanning && e === 1 && Math.abs(TY[i] - scanY) < step * 2.2
      const p = AC[i] || lit ? red : white
      p.moveTo(x + r, y)
      p.arc(x, y, r, 0, Math.PI * 2)
    }
    ctx.fillStyle = '#ffffff'
    ctx.fill(white)
    ctx.fillStyle = '#ff2b2b'
    ctx.fill(red)
    if (scanning && !ex) {
      ctx.save()
      ctx.shadowColor = 'rgba(255,43,43,0.9)'
      ctx.shadowBlur = 18
      ctx.fillStyle = 'rgba(255,90,90,0.95)'
      ctx.fillRect(box.left - 40, scanY - 0.75, box.bw + 80, 1.5)
      ctx.restore()
    }
  }

  return { state, pointer, sampleText, samplePortrait, drawGrid, build, render, get box() { return box } }
}
