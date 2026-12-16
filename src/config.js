// Edit your details here.
export const PROFILE = {
  name: 'DEVESH',
  initials: 'DV',
  signature: 'Devesh',
  tagline: ['I’m a jack of', 'all trades who', 'never settles', 'for less.'],
  // Home page: face close-up, and the same shot in the mask (revealed by the cursor lens)
  // Helmet on top; the cursor lens reveals your face underneath
  portrait: '/images/devesh-helmet.webp',
  masked: '/images/devesh-unmasked.webp',
  // Photo used for the white-dot portrait in the intro
  dotPhoto: '/images/devesh-2-cutout.webp',
  // Where your face sits in the photo (x%, y%) — the loader's mask opens here.
  face: { x: 58.5, y: 53 },
}

// ---- Scroll journey (3D) ----
// No counts or stats here on purpose: they keep changing.

// Chapters the camera flies past (most recent first).
// Click/tap a card (or its name in the list) to open `details`; `cta` adds a button there.
export const CHAPTERS = [
  {
    name: 'Fortune 500', role: 'AI Intern', when: '2026',
    line: 'Built AI solutions as an intern at a Fortune 500 company.',
    details: [
      'Built AI tools that take heavy, manual work off real teams.',
      'Took ideas from a rough prototype to something people use every day.',
      'Learned how AI ships inside a large company: reviews, security and real users.',
    ],
  },
  {
    name: 'Phoenix REC', role: 'Founder & President', when: '2025 – 26',
    line: 'Founded a campus AI club from scratch and grew it with workshops, events and a crew of builders.',
    details: [
      'Started a campus AI club from nothing: the name, the plan, the first members.',
      'Run hands-on workshops, build nights and events that people actually show up for.',
      'Grew a crew of students who now build and ship their own projects.',
    ],
  },
  {
    name: 'Hackathons', role: 'Winner · Finalist', when: '2025 – 26',
    line: 'Cracked the hackathon code: wins, podium finishes and national-level finals.',
    details: [
      'Smart India Hackathon 2025: internal round winner.',
      'IITM AI Hackathon: finalist.',
      'DataSprint 3.0: runner-up.',
      'India Innovates 2026: finalist.',
    ],
  },
  {
    name: 'Tech Page', role: 'Creator · @lifeof_devv', when: 'Now',
    line: 'Breaking down AI and tech for people who want to build.',
    details: [
      'Short, simple breakdowns of AI and tech for people who want to start building.',
      'New tools, real builds and honest career lessons.',
    ],
    cta: { label: 'Follow on Instagram', url: 'https://www.instagram.com/lifeof_devv' },
  },
]

// "What I can do for you": each one gets its own 3D scene. `link` is optional.
export const SERVICES = [
  {
    title: 'Build your AI',
    body: 'Bring me your problem. I’ll build the AI solution for it from scratch, from the first idea to a working product.',
    tags: ['RAG', 'Computer vision', 'AI agents', 'LLM apps', 'Automation'],
  },
  {
    title: 'Grow with content',
    body: 'I’ll work with your brand or Instagram page to grow it: content that hooks, builds trust and reaches a massive audience.',
    tags: ['Content strategy', 'Hooks & reels', 'Brand growth', 'Reach'],
  },
  {
    title: 'Build a tech community',
    body: 'I’ve built a tech community on campus from zero. I’ll help you build yours from scratch and scale it.',
    tags: ['Launch', 'Workshops', 'Events', 'Scaling'],
  },
]

export const CONTACT = {
  email: 'devesh090905@gmail.com',
  booking: { label: 'Book a 1:1 on Topmate', url: 'https://topmate.io/devesh_d' },
  socials: [
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/devesh09' },
    { label: 'GitHub', url: 'https://github.com/devesh09D' },
    { label: 'Topmate', url: 'https://topmate.io/devesh_d' },
    { label: 'Instagram', url: 'https://www.instagram.com/lifeof_devv' },
  ],
}
