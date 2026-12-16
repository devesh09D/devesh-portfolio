import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { CHAPTERS, SERVICES, CONTACT } from '../config.js'
import { createJourney, progressToT, CARD_T } from '../journey/scene.js'

gsap.registerPlugin(ScrollTrigger)

// Which overlay shows during which part of the scroll (0–1)
const PANELS = {
  hint: [-1, 0.05],
  title: [0.13, 0.27],
  work: [0.29, 0.62],
  s0: [0.645, 0.74],
  s1: [0.75, 0.83],
  s2: [0.84, 0.92],
  contact: [0.935, 2],
}
const FADE = 0.02
const clamp01 = (v) => Math.max(0, Math.min(1, v))

// Outside links: open in a new tab, and if the browser blocks that (some in-app browsers do),
// open in this tab instead so the click never does nothing
const openOut = (e) => {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  const url = e.currentTarget.href
  const w = window.open(url, '_blank')
  if (w) w.opener = null
  else window.location.href = url
}
const vis = (p, [a, b]) => Math.min(clamp01((p - a) / FADE), clamp01((b - p) / FADE))

// Section anchors so the nav links land on the right moment
const ANCHORS = { about: 0.2, work: 0.33, services: 0.69, contact: 0.97 }
const pad = (n) => String(n).padStart(2, '0')

export default function Journey() {
  const root = useRef(null)
  const canvas = useRef(null)
  const panels = useRef({})
  const [active, setActive] = useState(0)
  const [hover, setHover] = useState(-1)
  const [ready, setReady] = useState(false)
  const [open, setOpen] = useState(-1)

  useEffect(() => {
    let journey, st, io, dead = false
    ;(async () => {
      await document.fonts.ready
      if (dead) return
      journey = await createJourney(canvas.current, {
        chapters: CHAPTERS, onCardHover: setHover, onCardClick: setOpen, onReady: () => setReady(true),
      })
      if (dead) return journey.destroy()
      if (import.meta.env.DEV) window.__journey = journey

      const paint = (p) => {
        journey.setProgress(p)
        for (const [k, range] of Object.entries(PANELS)) {
          const el = panels.current[k]
          if (!el) continue
          const v = vis(p, range)
          el.style.opacity = v
          el.style.transform = `translate3d(0, ${(1 - v) * 24}px, 0)`
          el.style.pointerEvents = v > 0.5 ? 'auto' : 'none'
        }
        const t = progressToT(p)
        let best = 0, bd = Infinity
        CHAPTERS.forEach((_, i) => { const d = Math.abs(CARD_T(i, CHAPTERS.length) - 0.025 - t); if (d < bd) { bd = d; best = i } })
        setActive(best)
      }
      st = ScrollTrigger.create({
        trigger: root.current, start: 'top top', end: 'bottom bottom',
        onUpdate: (self) => paint(self.progress),
      })
      paint(st.progress)

      io = new IntersectionObserver(([e]) => journey.setRunning(e.isIntersecting))
      io.observe(root.current)
    })()
    return () => { dead = true; st?.kill(); io?.disconnect(); journey?.destroy() }
  }, [])

  const reg = (k) => (el) => { panels.current[k] = el }

  // Chapter detail: Esc closes, focus moves into it and back out again
  const closeBtn = useRef(null)
  const lastFocus = useRef(null)
  useEffect(() => {
    if (open < 0) return
    lastFocus.current = document.activeElement
    closeBtn.current?.focus()
    document.documentElement.style.overflow = 'hidden'
    const key = (e) => e.key === 'Escape' && setOpen(-1)
    window.addEventListener('keydown', key)
    return () => { window.removeEventListener('keydown', key); document.documentElement.style.overflow = ''; lastFocus.current?.focus?.() }
  }, [open])
  const ch = CHAPTERS[open]

  return (
    <section ref={root} className="journey" aria-label="Story, services and contact">
      {Object.entries(ANCHORS).map(([id, p]) => (
        <span key={id} id={id} className="journey__anchor" style={{ top: `calc(${p} * (100% - 100svh))` }} />
      ))}

      <div className="journey__sticky">
        <canvas ref={canvas} className="journey__canvas" aria-hidden="true" />
        <div className={`journey__loader${ready ? ' is-done' : ''}`} aria-hidden="true"><i /></div>

        <div ref={reg('hint')} className="jp jp--hint">
          <span>(02) — Enter</span>
          <span>Keep scrolling</span>
        </div>

        <div ref={reg('title')} className="jp jp--title">
          <p className="jp__eyebrow">AI developer · Founder · Creator</p>
          <h2 className="jp__big">
            I build<br />AI that<br /><em>sees.</em>
          </h2>
          <p className="jp__body">
            Stuck on a tech problem? Content that isn’t reaching anyone? A community that won’t take off? <strong>That’s where I come in.</strong>
          </p>
        </div>

        <div ref={reg('work')} className="jp jp--work">
          <p className="jp__eyebrow">(03) — The story so far</p>
          <ol className="jp__list">
            {CHAPTERS.map((c, i) => (
              <li key={c.name} className={i === active || i === hover ? 'is-on' : undefined}>
                <button type="button" onClick={() => setOpen(i)} aria-haspopup="dialog">
                  <span>{pad(i + 1)}</span>
                  {c.name}
                  <small>{c.role}</small>
                </button>
              </li>
            ))}
          </ol>
          <p className="jp__hint">Click or tap a card for the full story</p>
          <p className="jp__count">
            {pad(active + 1)} <i>/</i> {pad(CHAPTERS.length)}
          </p>
        </div>

        {SERVICES.map((s, i) => (
          <div key={s.title} ref={reg(`s${i}`)} className="jp jp--service">
            <p className="jp__eyebrow">(04) — What I can do for you</p>
            <p className="jp__num">{pad(i + 1)}<i>/</i>{pad(SERVICES.length)}</p>
            <h2 className="jp__mid">{s.title}</h2>
            <p className="jp__body">{s.body}</p>
            <ul className="jp__tags">
              {s.tags.map((t) => <li key={t}>{t}</li>)}
            </ul>
            {s.proof && <p className="jp__proof">{s.proof}</p>}
            {s.link && (
              <a className="jp__link" href={s.link.url} target="_blank" rel="noreferrer" onClick={openOut}>
                {s.link.label} <span aria-hidden="true">→</span>
              </a>
            )}
          </div>
        ))}

        <div ref={reg('contact')} className="jp jp--contact">
          <p className="jp__eyebrow">(05) — Contact</p>
          <h2 className="jp__big">Let’s build<br /><em>something.</em></h2>
          <div className="jp__ctas">
            <a className="jp__mail" href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
            {CONTACT.booking && (
              <a className="jp__book" href={CONTACT.booking.url} target="_blank" rel="noreferrer" onClick={openOut}>
                {CONTACT.booking.label} <span aria-hidden="true">→</span>
              </a>
            )}
          </div>
          <ul className="jp__socials">
            {CONTACT.socials.map((s) => (
              <li key={s.label}><a href={s.url} target="_blank" rel="noreferrer" onClick={openOut}>{s.label}</a></li>
            ))}
          </ul>
        </div>
      </div>

      {ch && (
        <div className="chd" role="dialog" aria-modal="true" aria-labelledby="chd-title" onClick={() => setOpen(-1)}>
          <div className="chd__card" onClick={(e) => e.stopPropagation()}>
            <div className="chd__top">
              <span>{pad(open + 1)} / {ch.role}</span>
              <span>{ch.when}</span>
            </div>
            <h3 id="chd-title" className="chd__name">{ch.name}</h3>
            <i className="chd__rule" />
            <ul className="chd__list">
              {(ch.details || [ch.line]).map((d) => <li key={d}>{d}</li>)}
            </ul>
            <div className="chd__actions">
              {ch.cta && (
                <a className="jp__link" href={ch.cta.url} target="_blank" rel="noreferrer" onClick={openOut}>
                  {ch.cta.label} <span aria-hidden="true">→</span>
                </a>
              )}
              <button ref={closeBtn} type="button" className="chd__close" onClick={() => setOpen(-1)}>
                Close <span aria-hidden="true">✕</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
