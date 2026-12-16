# Devesh — AI Developer, Founder & Creator

**Live:** https://devesh-d.vercel.app

Personal portfolio: a cinematic intro, a helmet hero where the cursor (or your finger) reveals the face
underneath, and a scroll-driven 3D journey through the story so far, what I can build for you, and contact.

Built with Vite, React, GSAP (ScrollTrigger) and Three.js.

## Run it

    npm install
    npm run dev      # http://localhost:5173
    npm run build    # production build in dist/

## Edit the content

All text and links live in `src/config.js`: story chapters (and the details shown when a card is opened),
services, email, booking link and socials. Keep numbers like follower or member counts out of it: they change.

## Going live

Set your live address so the share preview and search tags use it:

- locally: copy `.env.example` to `.env` and fill in `VITE_SITE_URL`, or
- on Vercel / Netlify: add `VITE_SITE_URL` as an environment variable (for example `https://devesh.dev`, no slash at the end).

Cache headers for both hosts are included (`vercel.json`, `public/_headers`).
