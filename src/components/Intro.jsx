import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { PROFILE } from '../config.js'
import { createDots, sampleLetters, measureLetters } from '../intro/dots.js'
import { createDust } from '../intro/dust.js'
import { createSound } from '../intro/sound.js'

const BASE = ['D', 'E', 'V']
const SLOT_A = ['E', 'S', 'H']
const SLOT_B = ['E', 'L', 'O', 'P', 'E', 'R']
const LINE = 'I’m a jack of all trades who never settles for less.'
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=/<>'

// Beat sheet (seconds from the start of the film)
const T = {
  flare: 0.15,
  beats: [0.4, 1.3],
  devHit: 2.1,
  sheen1: 3.1,
  eshSlide: 3.9,
  eshHit: 4.4,
  sheen2: 5.1,
  glitch: 5.9,
  eshDust: 6.35,
  collapse: 6.7,
  eloper: 7.6,
  devHit2: 8.3,
  sheen3: 9.1,
  line: 9.3,
  riser: 10.2,
  burst: 12.0,
}

const pad = (v) => String(v).padStart(2, '0')
const loadImg = (src) =>
  new Promise((res) => {
    const i = new Image()
    i.onload = () => res(i)
    i.onerror = () => res(null)
    i.src = src
  })

const Letters = ({ chars }) =>
  chars.map((c, i) => (
    <span className="intro__l" key={i}>
      {c}
    </span>
  ))

export default function Intro({ onReveal, onDone }) {
  const root = useRef(null)
  const cb = useRef({ onReveal, onDone })
  cb.current = { onReveal, onDone }

  useEffect(() => {
    const el = root.current
    const q = gsap.utils.selector(el)
    const ctx = gsap.context(() => {}, el)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const touch = window.matchMedia('(pointer: coarse)').matches
    let killed = false
    let exiting = false
    let dots = null
    let dust = null
    let snd = createSound()
    let timers = []
    const S = (fn) => () => snd && fn(snd)

    if (touch) q('.intro__hint')[0].textContent = 'Drag to play · Tap to enter'

    // ---- Camera: shake + flash ----
    const cam = q('.intro__cam')[0]
    const shake = { amp: 0 }
    const kick = (amp, dur = 0.7) =>
      gsap.fromTo(shake, { amp }, { amp: 0, duration: dur, ease: 'power2.out', overwrite: true })
    const flash = (o = 0.55, d = 0.5) =>
      gsap.fromTo(q('.intro__flash'), { opacity: o }, { opacity: 0, duration: d, ease: 'power2.out', overwrite: true })
    const split = (em = 0.07, d = 0.45) =>
      gsap.fromTo(q('.intro__word'), { '--split': `${em}em` }, { '--split': '0em', duration: d, ease: 'power3.out' })
    const impact = (amp, fl, sp) => {
      kick(amp)
      flash(fl)
      split(sp)
    }

    // ---- Frame loop: timecode, camera, canvases ----
    const tc = q('.intro__tc')[0]
    let t0 = 0
    const tick = () => {
      const s = t0 ? (performance.now() - t0) / 1000 : 0
      tc.textContent = `00:${pad(Math.floor(s / 60))}:${pad(Math.floor(s) % 60)}:${pad(Math.floor((s % 1) * 24))}`
      // Uses the separate `translate` property so it never fights GSAP's scale
      cam.style.translate =
        shake.amp > 0.2 ? `${(Math.random() - 0.5) * shake.amp}px ${(Math.random() - 0.5) * shake.amp}px` : ''
      dust?.render()
      dots?.render()
    }
    gsap.ticker.add(tick)

    const onMove = (e) => {
      if (!dots) return
      dots.pointer.x = e.clientX
      dots.pointer.y = e.clientY
    }
    window.addEventListener('pointermove', onMove)

    const scramble = (node, text, duration) => {
      const o = { p: 0 }
      return gsap.to(o, {
        p: 1,
        duration,
        ease: 'none',
        onUpdate: () => {
          const done = Math.floor(o.p * text.length)
          let out = text.slice(0, done)
          for (let i = done; i < Math.min(text.length, done + 6); i++) {
            out += text[i] === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0]
          }
          node.textContent = out
        },
        onComplete: () => (node.textContent = text),
      })
    }

    const wordCentre = () => {
      const r = q('.intro__word')[0].getBoundingClientRect()
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    }

    // ---- Exit: shutter closes, then opens on the home page ----
    const exit = () => {
      if (exiting || killed) return
      exiting = true
      timers.forEach((t) => t.kill())
      if (snd) {
        snd.drone.stop(3)
        snd.padOff(2.5)
        snd.shutter()
      }
      ctx.add(() => {
        gsap
          .timeline()
          .to('.intro__bar > *, .intro__hint, .intro__caption', { autoAlpha: 0, duration: 0.3 }, 0)
          .to('.intro__word, .intro__line, .intro__flare, .intro__rule', { autoAlpha: 0, duration: 0.4 }, 0)
          .to(dots ? dots.state : { exit: 0 }, { exit: 1, duration: 1.1, ease: 'power3.in' }, 0)
          .to('.intro__grid, .intro__dust', { autoAlpha: 0, duration: 0.8 }, 0.2)
          .to('.intro__bar', { height: '50.5vh', duration: 1, ease: 'expo.inOut' }, 0.25)
          .call(() => {
            kick(10, 0.5)
            el.classList.add('is-open')
            cb.current.onReveal?.()
            snd?.whoosh(1.3, true, 0.25)
          })
          .to('.intro__bar', { height: 0, duration: 1.3, ease: 'expo.inOut' }, '+=0.15')
          .call(() => cb.current.onDone?.())
      })
    }

    // ---- Act 3: the word bursts and rebuilds as the dot portrait ----
    const dissolve = (img) => {
      if (killed || exiting) return
      const letters = measureLetters([...q('.intro__base .intro__l'), ...q('.intro__slot--b .intro__l')])
      dots = createDots(q('.intro__dots')[0], q('.intro__grid')[0])
      const { targets } = dots.samplePortrait(img)
      dots.build(dots.sampleText(letters), targets)
      dots.drawGrid()
      const c = wordCentre()
      dots.state.cx = c.x
      dots.state.cy = c.y
      dots.render()

      ctx.add(() => {
        const tl = gsap
          .timeline()
          .set('.intro__dots', { autoAlpha: 1 })
          .set('.intro__word', { autoAlpha: 0 })
          .to('.intro__line, .intro__rule', { autoAlpha: 0, duration: 0.3 }, 0)
          .to(dots.state, { shimmer: 1, duration: 0.3 }, 0)
          .call(() => impact(22, 0.85, 0), null, 0.12)
          .call(S((s) => {
            s.hit(1.4)
            s.braam(1.2, 55)
            s.subDrop()
          }), null, 0.12)
          .to(dots.state, { ring: 1, duration: 1.4, ease: 'power2.out' }, 0.12)
          .to(dust.state, { attract: -0.6, duration: 0.2 }, 0.12)
          .to(dust.state, { attract: 0, duration: 1.5 }, 0.4)
          .to('.intro__flare', { scaleY: 8, autoAlpha: 0, duration: 0.9, ease: 'power2.out' }, 0.12)
          .to(dots.state, { morph: 1, duration: 3.4, ease: 'none' }, 0.25)
          .fromTo('.intro__dots', { scale: 1.1 }, { scale: 1, duration: 4.2, ease: 'power2.out' }, 0.25)
          .call(S((s) => s.sparkle(3.2, 26)), null, 0.6)
          .call(S((s) => s.scan(1.5)), null, 1.95)
          .to('.intro__grid', { autoAlpha: 1, duration: 2.2 }, 1.6)
          .call(() => (dots.state.interactive = true), null, 3.7)
          .call(S((s) => {
            s.pad()
            s.drone.swell(0.1, 260, 3)
          }), null, 3.4)
          .fromTo('.intro__caption', { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 1 }, 3.6)
          .fromTo('.intro__hint', { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.8 }, 4.0)
          .call(exit, null, 9.0)
        timers.push(tl)
      })
    }

    // ---- Start: autoplay sound if allowed, otherwise one tap anywhere ----
    const begin = () =>
      new Promise((resolve) => {
        let started = false
        const go = () => {
          if (started || killed) return
          started = true
          window.removeEventListener('pointerdown', go)
          window.removeEventListener('keydown', go)
          snd?.ctx.resume()
          snd?.heartbeat(0.6)
          ctx.add(() =>
            gsap
              .timeline({ onComplete: resolve })
              .to('.intro__gate-ring', { scale: 0, duration: 0.45, ease: 'expo.in' }, 0)
              .to('.intro__gate', { autoAlpha: 0, duration: 0.35 }, 0.15)
          )
        }
        const tryAuto = snd
          ? Promise.race([snd.ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 150))])
          : Promise.resolve()
        tryAuto.then(() => {
          if (killed) return
          if (snd && snd.ctx.state === 'running') return go()
          ctx.add(() => gsap.to('.intro__gate', { autoAlpha: 1, duration: 0.8 }))
          window.addEventListener('pointerdown', go)
          window.addEventListener('keydown', go)
        })
      })

    const run = async () => {
      const [img] = await Promise.all([
        loadImg(PROFILE.dotPhoto),
        document.fonts.load('400 120px Anton'),
        document.fonts.load('400 14px "JetBrains Mono"'),
      ]).catch(() => [null])
      await document.fonts.ready
      if (killed) return
      await begin()
      if (killed) return
      t0 = performance.now()
      if (import.meta.env.DEV) window.__snd = snd

      if (reduce || !img) {
        ctx.add(() => {
          gsap.set('.intro__bar', { height: '9vh' })
          gsap.set('.intro__slot--b', { width: 'auto' })
          gsap.set('.intro__base .intro__l, .intro__slot--b .intro__l', { autoAlpha: 1, filter: 'none' })
        })
        timers.push(gsap.delayedCall(1.6, exit))
        return
      }

      dust = createDust(q('.intro__dust')[0])

      ctx.add(() => {
        const word = q('.intro__word')[0]
        const base = q('.intro__base .intro__l')
        const a = q('.intro__slot--a .intro__l')
        const b = q('.intro__slot--b .intro__l')
        const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })

        tl
          // ACT 1 — darkness, a heartbeat, a red light line
          .to('.intro__dust', { autoAlpha: 1, duration: 2.5, ease: 'power1.inOut' }, 0)
          .to('.intro__bar', { height: '9vh', duration: 1.6, ease: 'expo.inOut' }, 0)
          .fromTo('.intro__bar > *', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8, stagger: 0.1 }, 1.2)
          .fromTo('.intro__flare', { scaleX: 0, autoAlpha: 1 }, { scaleX: 1, duration: 1.9, ease: 'expo.inOut' }, T.flare)
          .to(dust.state, { light: 1, duration: 2 }, T.flare)
          .to('.intro__flare', { autoAlpha: 0.4, duration: 1 }, 2.4)
          .fromTo(cam, { scale: 1.04 }, { scale: 1, duration: 0.5, ease: 'power2.out', immediateRender: false }, T.beats[0])
          .fromTo(cam, { scale: 1.05 }, { scale: 1, duration: 0.5, ease: 'power2.out', immediateRender: false }, T.beats[1])

          // DEV — emerges blurred from the dark, snaps into focus on the hit
          .set(word, { scale: 1.8 }, 0)
          .fromTo(
            base,
            { autoAlpha: 0, filter: 'blur(36px)', xPercent: (i) => (i - 1) * 90, scale: 1.25 },
            { autoAlpha: 0.55, filter: 'blur(10px)', xPercent: (i) => (i - 1) * 12, scale: 1.05, duration: 1.1, ease: 'power2.in', stagger: { each: 0.08, from: 'center' } },
            T.devHit - 1.15
          )
          .to(base, { autoAlpha: 1, filter: 'blur(0px)', xPercent: 0, scale: 1, duration: 0.35, ease: 'expo.out' }, T.devHit)
          .call(() => impact(14, 0.5, 0.08), null, T.devHit)
          .to('.intro__flare', { autoAlpha: 1, scaleY: 3, duration: 0.1, ease: 'none' }, T.devHit)
          .to('.intro__flare', { autoAlpha: 0.4, scaleY: 1, duration: 1.2, ease: 'power2.out' }, T.devHit + 0.1)
          .to(word, { scale: 1.55, duration: 2.6, ease: 'power2.out' }, T.devHit)
          .fromTo('.intro__sheen', { xPercent: -130 }, { xPercent: 130, duration: 1.4, ease: 'power2.inOut' }, T.sheen1)

          // DEV → DEVESH
          .to('.intro__slot--a', { width: 'auto', duration: 1.1, ease: 'expo.inOut' }, T.eshSlide)
          .to(word, { scale: 1.24, duration: 1.4, ease: 'expo.inOut' }, T.eshSlide - 0.1)
          .fromTo(a, { autoAlpha: 0, xPercent: -90, filter: 'blur(14px)' }, { autoAlpha: 1, xPercent: 0, filter: 'blur(0px)', duration: 1.1, stagger: 0.08 }, T.eshSlide + 0.15)
          .call(() => impact(6, 0.2, 0.04), null, T.eshHit)
          .fromTo('.intro__sheen', { xPercent: -130 }, { xPercent: 130, duration: 1.3, ease: 'power2.inOut' }, T.sheen2)

          // ESH glitches, then crumbles into sand and blows away
          .call(() => {
            q('.intro__slot--a')[0].classList.add('is-glitch')
            el.classList.add('is-scan')
          }, null, T.glitch)
          .to(a, { x: () => gsap.utils.random(-16, 16), skewX: () => gsap.utils.random(-20, 20), duration: 0.05, repeat: 7, yoyo: true, ease: 'steps(1)' }, T.glitch)
          .call(() => el.classList.add('is-invert'), null, T.glitch + 0.12)
          .call(() => el.classList.remove('is-invert'), null, T.glitch + 0.17)
          .call(() => el.classList.add('is-invert'), null, T.glitch + 0.29)
          .call(() => el.classList.remove('is-invert'), null, T.glitch + 0.33)
          .call(() => kick(8, 0.4), null, T.glitch)
          .call(() => {
            el.classList.remove('is-scan')
            dust.burst(sampleLetters(measureLetters(a), window.innerWidth, window.innerHeight, 2), {
              vx0: 60,
              vx1: 320,
              vy0: -160,
              vy1: 30,
              stagger: 0.45,
            })
            gsap.set(a, { autoAlpha: 0 })
          }, null, T.eshDust)
          .to('.intro__slot--a', { width: 0, duration: 0.9, ease: 'expo.inOut' }, T.collapse)
          .to(word, { scale: 1.5, duration: 0.9, ease: 'expo.inOut' }, T.collapse)

          // DEV → DEVELOPER
          .to('.intro__slot--b', { width: 'auto', duration: 1.3, ease: 'expo.inOut' }, T.eloper)
          .to(word, { scale: 1, duration: 1.5, ease: 'expo.inOut' }, T.eloper - 0.1)
          .fromTo(b, { autoAlpha: 0, xPercent: -90, filter: 'blur(14px)' }, { autoAlpha: 1, xPercent: 0, filter: 'blur(0px)', duration: 1.1, stagger: 0.06 }, T.eloper + 0.15)
          .call(() => impact(16, 0.6, 0.08), null, T.devHit2)
          .to('.intro__flare', { autoAlpha: 1, scaleY: 3, duration: 0.1, ease: 'none' }, T.devHit2)
          .to('.intro__flare', { autoAlpha: 0.7, scaleY: 1, duration: 1.2, ease: 'power2.out' }, T.devHit2 + 0.1)
          .fromTo('.intro__rule', { scaleX: 0, autoAlpha: 1 }, { scaleX: 1, duration: 1.1, ease: 'expo.inOut' }, T.devHit2 + 0.2)
          .fromTo('.intro__sheen', { xPercent: -130 }, { xPercent: 130, duration: 1.4, ease: 'power2.inOut' }, T.sheen3)
          .set('.intro__line', { autoAlpha: 1 }, T.line)
          .add(scramble(q('.intro__line')[0], LINE, 1.3), T.line)

          // Tension: everything gets pulled in toward the word
          .call(() => {
            const c = wordCentre()
            dust.state.cx = c.x
            dust.state.cy = c.y
          }, null, T.riser)
          .to(dust.state, { attract: 1.4, duration: 1.8, ease: 'power2.in' }, T.riser)
          .to(word, { scale: 1.12, duration: 1.8, ease: 'power2.in' }, T.riser)
          .to('.intro__flare', { autoAlpha: 1, scaleY: 2, duration: 1.8, ease: 'power2.in' }, T.riser)
          .to('.intro__vignette', { opacity: 1.6, duration: 1.8, ease: 'power2.in' }, T.riser)
          .to('.intro__word', { '--split': '0.03em', duration: 1.8, ease: 'power2.in' }, T.riser)
          // A beat of silence, then the burst
          .to('.intro__flare', { autoAlpha: 0, duration: 0.08 }, T.burst - 0.18)
          .call(() => dissolve(img), null, T.burst)

        // ---- Sound cues ----
        tl.call(S((s) => s.drone.start()), null, 0)
          .call(S((s) => s.whoosh(2, true, 0.1)), null, T.flare)
          .call(S((s) => s.heartbeat(1)), null, T.beats[0])
          .call(S((s) => s.heartbeat(1.15)), null, T.beats[1])
          .call(S((s) => s.reverse(1.15)), null, T.devHit - 1.15)
          .call(S((s) => {
            s.hit(0.8)
            s.braam(0.75, 55)
          }), null, T.devHit)
          .call(S((s) => s.sheen()), null, T.sheen1)
          .call(S((s) => s.whoosh(1.1, true, 0.3)), null, T.eshSlide)
          .call(S((s) => {
            s.hit(0.45)
            s.braam(0.55, 65.4)
          }), null, T.eshHit)
          .call(S((s) => s.sheen()), null, T.sheen2)
          .call(S((s) => {
            s.glitch()
            s.drone.stutter(0.45)
          }), null, T.glitch)
          .call(S((s) => s.sand(1.7)), null, T.eshDust)
          .call(S((s) => s.whoosh(0.9, false, 0.18)), null, T.collapse)
          .call(S((s) => s.whoosh(1.3, true, 0.3)), null, T.eloper)
          .call(S((s) => s.reverse(0.7, 0.35)), null, T.devHit2 - 0.7)
          .call(S((s) => {
            s.hit(1)
            s.braam(1, 82.4)
            s.drone.swell(0.2, 420)
          }), null, T.devHit2)
          .call(S((s) => s.sheen()), null, T.sheen3)
          .call(S((s) => s.type(1.3)), null, T.line)
          .call(S((s) => {
            s.riser(T.burst - 0.18 - T.riser)
            s.ticks(T.burst - 0.2 - T.riser)
          }), null, T.riser)

        timers.push(tl)
        if (import.meta.env.DEV) window.__intro = tl // for frame-by-frame checks
      })
    }
    run()

    const skip = q('.intro__skip')[0]
    skip.addEventListener('click', exit)
    const mute = q('.intro__mute')[0]
    const onMute = () => {
      if (!snd) return
      snd.setMuted(!snd.muted)
      mute.textContent = snd.muted ? 'Sound: off' : 'Sound: on'
    }
    mute.addEventListener('click', onMute)
    if (!snd) mute.hidden = true
    const onClick = (e) => {
      if (dots?.state.interactive && !e.target.closest('button')) exit()
    }
    el.addEventListener('click', onClick)

    return () => {
      killed = true
      gsap.ticker.remove(tick)
      window.removeEventListener('pointermove', onMove)
      skip.removeEventListener('click', exit)
      mute.removeEventListener('click', onMute)
      el.removeEventListener('click', onClick)
      timers.forEach((t) => t.kill())
      ctx.revert()
      if (snd) {
        snd.drone.stop(0.5)
        snd.padOff(0.5)
        snd.close(3500)
        snd = null
      }
    }
  }, [])

  return (
    <div ref={root} className="intro" aria-label="Intro">
      <div className="intro__cam">
        <canvas className="intro__dust" aria-hidden="true" />
        <canvas className="intro__grid" aria-hidden="true" />
        <canvas className="intro__dots" aria-hidden="true" />
        <div className="intro__flare" aria-hidden="true" />

        <div className="intro__stage">
          <h1 className="intro__word" aria-label="Devesh, developer">
            <span className="intro__base">
              <Letters chars={BASE} />
            </span>
            <span className="intro__slot intro__slot--a">
              <Letters chars={SLOT_A} />
            </span>
            <span className="intro__slot intro__slot--b">
              <Letters chars={SLOT_B} />
            </span>
            <span className="intro__sheen-clip" aria-hidden="true">
              <span className="intro__sheen" />
            </span>
          </h1>
          <span className="intro__rule" aria-hidden="true" />
          <p className="intro__line" />
        </div>
        <p className="intro__caption">
          <i /> Devesh — Developer
        </p>
      </div>

      <div className="intro__flash" aria-hidden="true" />
      <div className="intro__scanlines" aria-hidden="true" />

      <div className="intro__bar intro__bar--top">
        <span>Devesh — Portfolio ’26</span>
        <span>Scene 01</span>
      </div>
      <div className="intro__bar intro__bar--bottom">
        <span className="intro__tc">00:00:00:00</span>
        <span className="intro__controls">
          <button type="button" className="intro__mute">
            Sound: on
          </button>
          <button type="button" className="intro__skip">
            Skip intro →
          </button>
        </span>
      </div>
      <p className="intro__hint">Move to play · Click to enter</p>

      <div className="intro__gate">
        <span className="intro__gate-ring" aria-hidden="true">
          <svg viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="46" />
          </svg>
          <i />
        </span>
        <p className="intro__gate-note">Turn your sound up · Click anywhere to begin</p>
      </div>

      <div className="intro__grain" aria-hidden="true" />
      <div className="intro__vignette" aria-hidden="true" />
    </div>
  )
}
