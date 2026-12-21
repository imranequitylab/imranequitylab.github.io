# Imran Equity Lab

Scroll-animated marketing site for Imran Equity Lab, an Angel One franchise partner in India (option selling, crypto trading, mutual funds / SIPs / insurance, Angel One account support).

Live: https://indomitablespiritinc-theatomicmind.github.io/imran-equity-lab/

## Stack
- Vite (vanilla JS)
- Three.js: interactive 3D candle field in the hero (instanced, spring physics, pointer ripple)
- GSAP + ScrollTrigger + SplitText: pinned scenes, horizontal services track, theta-decay chart
- Lenis smooth scrolling

## Develop
```
npm install
npm run dev
npm run build
```

Every push to `main` builds and deploys to GitHub Pages (`.github/workflows/deploy.yml`).

## Brand
Logo files are in `brand/`. The mark is an "I" pillar with a rising top edge, paired with an emerald candlestick.

## To do
- Add phone, WhatsApp, email and office address in the contact section (`index.html`, `#contact`).
