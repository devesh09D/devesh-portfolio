import { lazy, Suspense, useEffect, useState } from 'react'
import Intro from './components/Intro.jsx'
import Hero from './components/Hero.jsx'
import Cursor from './components/Cursor.jsx'
// The 3D journey (three.js) is the heaviest part of the site, so it loads in its own file
// while the intro plays instead of holding up the first paint.
const loadJourney = () => import('./components/Journey.jsx')
const Journey = lazy(loadJourney)

export default function App() {
  const [revealed, setRevealed] = useState(false)
  const [introDone, setIntroDone] = useState(false)

  useEffect(() => { loadJourney() }, [])

  // No scrolling until the intro has handed over to the home page
  useEffect(() => {
    document.documentElement.style.overflow = revealed ? '' : 'hidden'
    if (!revealed) window.scrollTo(0, 0)
  }, [revealed])

  return (
    <>
      <Cursor />
      {!introDone && (
        <Intro onReveal={() => setRevealed(true)} onDone={() => setIntroDone(true)} />
      )}
      <Hero start={revealed} />
      {revealed && (
        <Suspense fallback={<section className="journey" aria-hidden="true" />}>
          <Journey />
        </Suspense>
      )}
    </>
  )
}
