// Cinematic sound design, synthesized live with the Web Audio API.
// No audio files: drones, impacts, whooshes, glitches and sparkles are all
// built from oscillators, filtered noise and a generated reverb.

export function createSound() {
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return null
  const ctx = new AC()
  const now = () => ctx.currentTime

  const out = ctx.createGain()
  out.gain.value = 0.85
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -14
  comp.ratio.value = 4
  out.connect(comp).connect(ctx.destination)

  // Generated reverb impulse: long, dark tail
  const verb = ctx.createConvolver()
  const len = ctx.sampleRate * 3.4
  const ir = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6)
  }
  verb.buffer = ir
  const verbLp = ctx.createBiquadFilter()
  verbLp.type = 'lowpass'
  verbLp.frequency.value = 4200
  verb.connect(verbLp).connect(out)

  const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const nd = noiseBuf.getChannelData(0)
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1

  const gain = (v = 0) => {
    const g = ctx.createGain()
    g.gain.value = v
    return g
  }
  // Route a node to the dry bus and the reverb
  const send = (node, wet = 0.3, dry = 1) => {
    const d = gain(dry)
    const w = gain(wet)
    node.connect(d).connect(out)
    node.connect(w).connect(verb)
  }
  const noise = (loop = false) => {
    const s = ctx.createBufferSource()
    s.buffer = noiseBuf
    s.loop = loop
    return s
  }
  const env = (g, t, a, peak, hold, rel) => {
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(peak, t + a)
    g.gain.setValueAtTime(peak, t + a + hold)
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel)
  }
  const curve = (() => {
    const c = new Float32Array(1024)
    for (let i = 0; i < 1024; i++) {
      const x = (i / 1023) * 2 - 1
      c[i] = Math.tanh(x * 2.4)
    }
    return c
  })()

  // ---- Drone bed ----
  const drone = (() => {
    const g = gain(0)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 160
    lp.Q.value = 3
    const oscs = [55, 55.35, 82.6, 110.2].map((f, i) => {
      const o = ctx.createOscillator()
      o.type = i === 3 ? 'triangle' : 'sawtooth'
      o.frequency.value = f
      o.connect(lp)
      return o
    })
    const sub = ctx.createOscillator()
    sub.frequency.value = 41.2
    const subG = gain(0.5)
    sub.connect(subG).connect(g)
    lp.connect(g)
    send(g, 0.4)
    let started = false
    let level = 0.16
    return {
      start() {
        if (started) return
        started = true
        oscs.forEach((o) => o.start())
        sub.start()
        g.gain.setValueAtTime(0.0001, now())
        g.gain.exponentialRampToValueAtTime(0.16, now() + 3)
      },
      swell(lv, freq, time = 1.5) {
        level = lv
        g.gain.setTargetAtTime(lv, now(), time / 3)
        lp.frequency.setTargetAtTime(freq, now(), time / 3)
      },
      // Chop the drone on and off, like a broken signal
      stutter(dur = 0.45) {
        const t = now()
        g.gain.cancelScheduledValues(t)
        for (let i = 0; i * 0.035 < dur; i++) {
          g.gain.setValueAtTime(i % 2 ? 0.0001 : level * 1.6, t + i * 0.035)
        }
        g.gain.setTargetAtTime(level, t + dur, 0.1)
      },
      stop(time = 2.5) {
        if (!started) return
        g.gain.cancelScheduledValues(now())
        g.gain.setTargetAtTime(0.0001, now(), time / 4)
        const end = now() + time + 0.5
        oscs.forEach((o) => o.stop(end))
        sub.stop(end)
        started = false
      },
    }
  })()

  // ---- Impact / "braam" hit ----
  function hit(power = 1) {
    const t = now()
    const shaper = ctx.createWaveShaper()
    shaper.curve = curve
    const g = gain()
    shaper.connect(g)
    send(g, 0.55)
    env(g, t, 0.01, 0.9 * power, 0.05, 2.4 * power)

    const boom = ctx.createOscillator()
    boom.frequency.setValueAtTime(120, t)
    boom.frequency.exponentialRampToValueAtTime(34, t + 0.9)
    boom.connect(shaper)
    boom.start(t)
    boom.stop(t + 3)

    const body = ctx.createOscillator()
    body.type = 'sawtooth'
    body.frequency.value = 55
    const bodyLp = ctx.createBiquadFilter()
    bodyLp.type = 'lowpass'
    bodyLp.frequency.setValueAtTime(900, t)
    bodyLp.frequency.exponentialRampToValueAtTime(90, t + 1.6)
    const bodyG = gain(0.35)
    body.connect(bodyLp).connect(bodyG).connect(shaper)
    body.start(t)
    body.stop(t + 3)

    const n = noise()
    const nLp = ctx.createBiquadFilter()
    nLp.type = 'lowpass'
    nLp.frequency.value = 1400
    const nG = gain()
    env(nG, t, 0.003, 0.5 * power, 0, 0.35)
    n.connect(nLp).connect(nG)
    send(nG, 0.6)
    n.start(t)
    n.stop(t + 0.6)
  }

  // ---- Whoosh: filtered noise sweep with a stereo pan ----
  function whoosh(dur = 1.2, up = true, level = 0.35) {
    const t = now()
    const n = noise(true)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = 1.4
    const [f0, f1] = up ? [250, 4200] : [4200, 250]
    bp.frequency.setValueAtTime(f0, t)
    bp.frequency.exponentialRampToValueAtTime(f1, t + dur)
    const g = gain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(level, t + dur * 0.65)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    const pan = ctx.createStereoPanner()
    pan.pan.setValueAtTime(up ? -0.7 : 0.7, t)
    pan.pan.linearRampToValueAtTime(up ? 0.7 : -0.7, t + dur)
    n.connect(bp).connect(g).connect(pan)
    send(pan, 0.35)
    n.start(t)
    n.stop(t + dur + 0.05)
  }

  // ---- Sheen: airy high swish for the light sweep ----
  function sheen() {
    const t = now()
    const n = noise(true)
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.setValueAtTime(5000, t)
    hp.frequency.exponentialRampToValueAtTime(9000, t + 1.2)
    const g = gain()
    env(g, t, 0.5, 0.08, 0.1, 0.7)
    const pan = ctx.createStereoPanner()
    pan.pan.setValueAtTime(-0.8, t)
    pan.pan.linearRampToValueAtTime(0.8, t + 1.3)
    n.connect(hp).connect(g).connect(pan)
    send(pan, 0.5)
    n.start(t)
    n.stop(t + 1.5)
  }

  // ---- Digital glitch stutter ----
  function glitch() {
    const t = now()
    for (let i = 0; i < 8; i++) {
      const s = t + i * 0.045 + Math.random() * 0.01
      const o = ctx.createOscillator()
      o.type = 'square'
      o.frequency.setValueAtTime(200 + Math.random() * 2200, s)
      const g = gain()
      env(g, s, 0.002, 0.12, 0.025, 0.01)
      const pan = ctx.createStereoPanner()
      pan.pan.value = Math.random() * 2 - 1
      o.connect(g).connect(pan)
      send(pan, 0.15)
      o.start(s)
      o.stop(s + 0.05)
    }
    const n = noise()
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 2500
    const g = gain()
    env(g, t, 0.002, 0.2, 0.3, 0.05)
    n.connect(hp).connect(g)
    send(g, 0.2)
    n.start(t)
    n.stop(t + 0.4)
  }

  // ---- Riser into the big moment ----
  function riser(dur = 1.8) {
    const t = now()
    const n = noise(true)
    const hp = ctx.createBiquadFilter()
    hp.type = 'bandpass'
    hp.Q.value = 2
    hp.frequency.setValueAtTime(300, t)
    hp.frequency.exponentialRampToValueAtTime(7000, t + dur)
    const g = gain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.4, t + dur)
    g.gain.setValueAtTime(0.0001, t + dur + 0.02)
    n.connect(hp).connect(g)
    send(g, 0.3)
    n.start(t)
    n.stop(t + dur + 0.05)

    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(110, t)
    o.frequency.exponentialRampToValueAtTime(880, t + dur)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(400, t)
    lp.frequency.exponentialRampToValueAtTime(5000, t + dur)
    const og = gain()
    og.gain.setValueAtTime(0.0001, t)
    og.gain.exponentialRampToValueAtTime(0.12, t + dur)
    og.gain.setValueAtTime(0.0001, t + dur + 0.02)
    o.connect(lp).connect(og)
    send(og, 0.3)
    o.start(t)
    o.stop(t + dur + 0.05)
  }

  // ---- Sparkle: glassy plucks as the dots settle ----
  function sparkle(dur = 2.6, count = 18) {
    const notes = [1046.5, 1318.5, 1568, 1760, 2093, 2349.3, 2637]
    for (let i = 0; i < count; i++) {
      const s = now() + Math.pow(Math.random(), 0.8) * dur
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = notes[(Math.random() * notes.length) | 0]
      const g = gain()
      env(g, s, 0.005, 0.07, 0, 0.9)
      const pan = ctx.createStereoPanner()
      pan.pan.value = Math.random() * 1.6 - 0.8
      o.connect(g).connect(pan)
      send(pan, 0.8, 0.6)
      o.start(s)
      o.stop(s + 1.1)
    }
  }

  // ---- Type ticks for the scrambled tagline ----
  function type(dur = 1.3, count = 22) {
    for (let i = 0; i < count; i++) {
      const s = now() + (i / count) * dur + Math.random() * 0.02
      const n = noise()
      const hp = ctx.createBiquadFilter()
      hp.type = 'highpass'
      hp.frequency.value = 3000 + Math.random() * 3000
      const g = gain()
      env(g, s, 0.001, 0.09, 0, 0.02)
      n.connect(hp).connect(g)
      send(g, 0.1)
      n.start(s)
      n.stop(s + 0.05)
    }
  }

  // ---- Shutter close: heavy whoosh + thud ----
  function shutter() {
    whoosh(0.9, false, 0.45)
    setTimeout(() => hit(0.55), 750)
  }

  // ---- Heartbeat: lub-dub ----
  function heartbeat(power = 1) {
    ;[0, 0.2].forEach((off, k) => {
      const t = now() + off
      const o = ctx.createOscillator()
      o.frequency.setValueAtTime(k ? 58 : 66, t)
      o.frequency.exponentialRampToValueAtTime(34, t + 0.14)
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 140
      const g = gain()
      env(g, t, 0.006, (k ? 0.55 : 0.75) * power, 0.02, 0.28)
      o.connect(lp).connect(g)
      send(g, 0.15)
      o.start(t)
      o.stop(t + 0.5)
    })
  }

  // ---- Reverse swell that ends exactly `dur` seconds from now ----
  function reverse(dur = 1.2, level = 0.45) {
    const t = now()
    const len = Math.floor(ctx.sampleRate * dur)
    const buf = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c)
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(i / len, 3)
    }
    const src = ctx.createBufferSource()
    src.buffer = buf
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = 0.8
    bp.frequency.setValueAtTime(600, t)
    bp.frequency.exponentialRampToValueAtTime(3500, t + dur)
    const g = gain(level)
    src.connect(bp).connect(g)
    send(g, 0.6)
    src.start(t)
    // tonal layer rising into the hit
    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(220, t)
    o.frequency.exponentialRampToValueAtTime(440, t + dur)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(300, t)
    lp.frequency.exponentialRampToValueAtTime(2400, t + dur)
    const og = gain()
    og.gain.setValueAtTime(0.0001, t)
    og.gain.exponentialRampToValueAtTime(0.07 * (level / 0.45), t + dur)
    og.gain.setValueAtTime(0.0001, t + dur + 0.01)
    o.connect(lp).connect(og)
    send(og, 0.5)
    o.start(t)
    o.stop(t + dur + 0.02)
  }

  // ---- Braam: brassy cinematic chord (root, fifth, octave, minor 10th) ----
  function braam(power = 1, root = 55) {
    const t = now()
    const shaper = ctx.createWaveShaper()
    shaper.curve = curve
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.Q.value = 4
    lp.frequency.setValueAtTime(180, t)
    lp.frequency.exponentialRampToValueAtTime(1800 * power, t + 0.12)
    lp.frequency.exponentialRampToValueAtTime(260, t + 2.6)
    const g = gain()
    env(g, t, 0.04, 0.32 * power, 0.25, 3.2)
    ;[1, 1.5, 2, 2.378, 3].forEach((m, i) => {
      ;[-6, 6].forEach((cents) => {
        const o = ctx.createOscillator()
        o.type = 'sawtooth'
        o.frequency.value = root * m
        o.detune.value = cents + i
        o.connect(shaper)
        o.start(t)
        o.stop(t + 4)
      })
    })
    shaper.connect(lp).connect(g)
    send(g, 0.6)
  }

  // ---- Sand: letters disintegrating, drifting right ----
  function sand(dur = 1.6) {
    for (let i = 0; i < 90; i++) {
      const k = i / 90
      const s = now() + k * dur + Math.random() * 0.05
      const n = noise()
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.Q.value = 6
      bp.frequency.value = 2500 + Math.random() * 6000
      const g = gain()
      env(g, s, 0.002, 0.16 * (1 - k * 0.8), 0.01, 0.04)
      const pan = ctx.createStereoPanner()
      pan.pan.value = Math.min(1, k * 1.2 + (Math.random() - 0.5) * 0.3)
      n.connect(bp).connect(g).connect(pan)
      send(pan, 0.35)
      n.start(s, Math.random() * 1.5)
      n.stop(s + 0.08)
    }
  }

  // ---- Clock ticks that speed up ----
  function ticks(dur = 1.7) {
    let s = now()
    const end = s + dur
    let gap = 0.28
    while (s < end) {
      const n = noise()
      const hp = ctx.createBiquadFilter()
      hp.type = 'highpass'
      hp.frequency.value = 3800
      const g = gain()
      env(g, s, 0.001, 0.18, 0, 0.03)
      n.connect(hp).connect(g)
      send(g, 0.25)
      n.start(s)
      n.stop(s + 0.05)
      s += gap
      gap = Math.max(0.035, gap * 0.82)
    }
  }

  // ---- Sub drop ----
  function subDrop() {
    const t = now()
    const o = ctx.createOscillator()
    o.frequency.setValueAtTime(95, t)
    o.frequency.exponentialRampToValueAtTime(22, t + 2.4)
    const shaper = ctx.createWaveShaper()
    shaper.curve = curve
    const g = gain()
    env(g, t, 0.01, 0.75, 0.2, 2.6)
    o.connect(shaper).connect(g)
    send(g, 0.2)
    o.start(t)
    o.stop(t + 3.2)
  }

  // ---- Scanner hum while the red line sweeps ----
  function scan(dur = 1.5) {
    const t = now()
    const o = ctx.createOscillator()
    o.frequency.setValueAtTime(1500, t)
    o.frequency.linearRampToValueAtTime(2300, t + dur)
    const am = ctx.createOscillator()
    am.frequency.value = 22
    const amG = gain(0.5)
    const g = gain()
    am.connect(amG).connect(g.gain)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.03, t + 0.15)
    g.gain.setValueAtTime(0.03, t + dur - 0.15)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    const pan = ctx.createStereoPanner()
    pan.pan.setValueAtTime(-0.5, t)
    pan.pan.linearRampToValueAtTime(0.5, t + dur)
    o.connect(g).connect(pan)
    send(pan, 0.4)
    o.start(t)
    am.start(t)
    o.stop(t + dur + 0.05)
    am.stop(t + dur + 0.05)
  }

  // ---- Soft resolving chord under the portrait (A minor add9) ----
  let padStop = null
  function pad() {
    const t = now()
    const g = gain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.09, t + 2.2)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 1800
    const oscs = [110, 220, 261.6, 329.6, 493.9].map((f, i) => {
      const o = ctx.createOscillator()
      o.type = i ? 'sine' : 'triangle'
      o.frequency.value = f
      o.detune.value = (Math.random() - 0.5) * 8
      o.connect(lp)
      o.start(t)
      return o
    })
    lp.connect(g)
    send(g, 0.7)
    padStop = (time = 2) => {
      const e = now()
      g.gain.cancelScheduledValues(e)
      g.gain.setTargetAtTime(0.0001, e, time / 4)
      oscs.forEach((o) => o.stop(e + time + 0.3))
      padStop = null
    }
  }
  const padOff = (time) => padStop?.(time)

  let muted = false
  return {
    ctx,
    drone,
    hit,
    whoosh,
    sheen,
    glitch,
    riser,
    sparkle,
    type,
    shutter,
    heartbeat,
    reverse,
    braam,
    sand,
    ticks,
    subDrop,
    scan,
    pad,
    padOff,
    get muted() {
      return muted
    },
    setMuted(m) {
      muted = m
      out.gain.setTargetAtTime(m ? 0 : 0.85, now(), 0.08)
    },
    close(delay = 4000) {
      setTimeout(() => ctx.close().catch(() => {}), delay)
    },
  }
}
