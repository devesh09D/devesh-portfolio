import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)
import { PROFILE, CONTACT } from '../config.js'

const Letters = ({ cls }) =>
  PROFILE.name.split('').map((c, i) => (
    <span className="hero__mask" key={i} aria-hidden="true">
      <span className={cls}>{c}</span>
    </span>
  ))

export default function Hero({ start }) {
  const root = useRef(null)
  const [menu, setMenu] = useState(false)
  const burger = useRef(null)
  useEffect(() => {
    if (!menu) return
    const key = (e) => e.key === 'Escape' && setMenu(false)
    window.addEventListener('keydown', key)
    document.documentElement.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', key); document.documentElement.style.overflow = ''; burger.current?.focus() }
  }, [menu])

  useGSAP(
    () => {
      if (!start) {
        gsap.set(root.current, { autoAlpha: 0 })
        return
      }
      gsap.set(root.current, { autoAlpha: 1 })
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

      gsap
        .timeline({ defaults: { ease: 'expo.out' } })
        .from('.hero__glow', { scale: 0.3, autoAlpha: 0, duration: 1.8 }, 0)
        .from('.hero__char', { yPercent: 110, duration: 1.2, stagger: 0.05 }, 0.05)
        .from('.hero__me', { yPercent: 35, autoAlpha: 0, duration: 1.5 }, 0.25)
        .from('.hero__line > span', { yPercent: 110, duration: 1, stagger: 0.08 }, 0.5)
        .from('.nav > *', { y: -30, autoAlpha: 0, duration: 0.9, stagger: 0.08 }, 0.5)
        .from('.hero__sig', { clipPath: 'inset(0% 100% 0% 0%)', duration: 1.6, ease: 'power3.inOut' }, 0.9)
        .from('.hero__meta > *', { autoAlpha: 0, y: 16, duration: 0.8, stagger: 0.08 }, 0.9)

      // Lens: a circle that follows the pointer over you and reveals the "Jack" layer
      const wrap = root.current.querySelector('.hero__me')
      const lens = { x: 0.5, y: 0.42, r: 0 }
      const paint = () => {
        // set on the wrapper so the helmet layer and the face layer share the same circle
        wrap.style.setProperty('--mx', `${lens.x * 100}%`)
        wrap.style.setProperty('--my', `${lens.y * 100}%`)
        wrap.style.setProperty('--r', `${lens.r}px`)
      }
      paint()
      const lensTo = (vars, d = 0.6) =>
        gsap.to(lens, { ...vars, duration: d, ease: 'power3.out', overwrite: 'auto', onUpdate: paint })

      const fine = window.matchMedia('(pointer: fine)').matches

      // Teaser: pop the lens open on your face once, so people know to try it.
      // Phones have no cursor, so there it sweeps across the whole visor first.
      const tease = gsap.timeline({ delay: 1.9 }).to(lens, { r: 85, duration: 0.8, ease: 'expo.out', onUpdate: paint })
      if (!fine) {
        tease
          .to(lens, { x: 0.32, y: 0.4, duration: 0.9, ease: 'power2.inOut', onUpdate: paint })
          .to(lens, { x: 0.68, y: 0.42, duration: 1.4, ease: 'power2.inOut', onUpdate: paint })
      }
      tease
        .to(lens, { x: 0.6, y: 0.4, duration: 0.9, ease: 'power2.inOut', onUpdate: paint })
        .to(lens, { r: 0, duration: 0.6, ease: 'power3.in', onUpdate: paint })

      // Scrolling away: fly into the visor, then hand over to the 3D journey
      gsap
        .timeline({
          scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: 0.6 },
        })
        .to('.hero__stage', { scale: 3.2, transformOrigin: '50% 44%', ease: 'power2.in' }, 0)
        .to('.hero__stage', { autoAlpha: 0, ease: 'power1.in' }, 0.35)
        .to(['.hero__intro', '.hero__meta', '.hero__sig'], { y: -80, autoAlpha: 0, ease: 'none' }, 0)

      const me = fine && gsap.quickTo(wrap, 'x', { duration: 1, ease: 'power3' })
      const name = fine && gsap.quickTo('.hero__name', 'x', { duration: 1.2, ease: 'power3' })

      const move = (e) => {
        if (fine) {
          const dx = e.clientX / window.innerWidth - 0.5
          me(dx * 24)
          name(dx * -36)
        }
        const b = wrap.getBoundingClientRect()
        const x = (e.clientX - b.left) / b.width
        const y = (e.clientY - b.top) / b.height
        const inside = x > -0.1 && x < 1.1 && y > -0.1 && y < 1
        // Bigger lens over the helmet (top ~70% of the portrait)
        const r = !inside ? 0 : y < 0.7 ? 85 : 65
        lensTo({ x, y, r }, inside ? 0.5 : 0.4)
      }
      const leave = () => lensTo({ r: 0 }, 0.4)
      // Touch: the lens follows your finger while it's on the screen, then closes
      const touch = (e) => { tease.kill(); const t = e.touches[0]; if (t) move({ clientX: t.clientX, clientY: t.clientY }) }
      const untouch = () => gsap.delayedCall(0.5, leave)
      window.addEventListener('pointermove', move)
      document.addEventListener('pointerleave', leave)
      wrap.parentElement.addEventListener('touchstart', touch, { passive: true })
      window.addEventListener('touchmove', touch, { passive: true })
      window.addEventListener('touchend', untouch)
      return () => {
        window.removeEventListener('pointermove', move)
        document.removeEventListener('pointerleave', leave)
        wrap.parentElement.removeEventListener('touchstart', touch)
        window.removeEventListener('touchmove', touch)
        window.removeEventListener('touchend', untouch)
      }
    },
    { scope: root, dependencies: [start] }
  )

  return (
    <main ref={root} className="hero">
      <header className="nav">
        <span className="nav__spacer" aria-hidden="true" />
        <nav className="nav__links" aria-label="Primary">
          <a href="#about">About</a>
          <a href="#work">Story</a>
          <a href="#services">Services</a>
          <a href="#contact">Contact</a>
        </nav>
        <button ref={burger} type="button" className="nav__burger" aria-label="Open menu" aria-expanded={menu} onClick={() => setMenu(true)}>
          <i /><i />
        </button>
        <a href="#contact" className="nav__cta">
          Let’s talk
        </a>
      </header>

      {menu && (
        <div className="mnav" role="dialog" aria-modal="true" aria-label="Menu" onClick={() => setMenu(false)}>
          <button type="button" className="mnav__close" autoFocus>Close ✕</button>
          {[['about', 'About'], ['work', 'Story'], ['services', 'Services'], ['contact', 'Contact']].map(([id, label], i) => (
            <a key={id} href={`#${id}`}><span>0{i + 1}</span>{label}</a>
          ))}
          <a className="mnav__mail" href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
        </div>
      )}

      <div className="hero__intro">
        <p className="hero__eyebrow">(01) — Hello, I’m Devesh</p>
        <h2 className="hero__tagline">
          {PROFILE.tagline.map((line, i) => (
            <span className="hero__line" key={i}>
              <span className={i === 1 ? 'is-accent' : undefined}>{line}</span>
            </span>
          ))}
        </h2>
      </div>

      <div className="hero__stage">
        <div className="hero__glow" aria-hidden="true" />
        <h1 className="hero__name" aria-label={PROFILE.name}>
          <span className="hero__name-fill">
            <Letters cls="hero__char" />
          </span>
        </h1>
        <div className="hero__me">
          <img className="hero__me-base" src={PROFILE.portrait} alt="Devesh in a carbon racing helmet" />
          <div className="hero__alt" aria-hidden="true">
            <img src={PROFILE.masked} alt="" />
            <span className="hero__alt-ring" />
          </div>
        </div>
        <span className="hero__sig" aria-hidden="true">
          {PROFILE.signature}
        </span>
      </div>

      {/* Maps the photo's light/dark to red/black for the "Jack" layer */}
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <filter id="duotone" colorInterpolationFilters="sRGB">
          <feColorMatrix
            type="matrix"
            values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 1 0"
          />
          <feComponentTransfer>
            <feFuncR type="table" tableValues="0.04 1" />
            <feFuncG type="table" tableValues="0.04 0.17" />
            <feFuncB type="table" tableValues="0.04 0.17" />
          </feComponentTransfer>
        </filter>
      </svg>

      <div className="hero__meta">
        <span className="hero__scroll">
          Scroll <i />
        </span>
      </div>
    </main>
  )
}
