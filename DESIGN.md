---
name: Rewa Mehta · Someone is still up
description: One Delhi street at night, built in code. Six lit rooms are six projects. Scrolling walks the street until morning.
colors:
  night: "#0c2a1d"
  night-2: "#143a29"
  night-3: "#205039"
  day: "#fbdde6"
  day-2: "#f2c5d2"
  ink: "#0c2a1d"
  ink-2: "#35564a"
  moon: "#f3f8ee"
  moon-2: "#b7cfc0"
  lamp: "#ff9dc0"
  lamp-2: "#ffbdd5"
  alarm: "#ff7357"
  warn: "#ffbe4d"
  calm: "#9fd8a0"
typography:
  giant: { fontFamily: "'Anek Latin Variable', sans-serif", fontSize: "clamp(60px, 12.1vw, 236px)", fontWeight: 700 }
  contact: { fontSize: "clamp(52px, 11.3vw, 220px)", fontWeight: 700 }
  case: { fontSize: "clamp(42px, 6.4vw, 104px)", fontWeight: 640 }
  figure: { fontSize: "clamp(52px, 6.6vw, 104px)", fontWeight: 680 }
  h2: { fontSize: "clamp(38px, 4.9vw, 82px)", fontWeight: 640 }
  reading: { fontSize: "42px", fontWeight: 680 }
  mail: { fontSize: "clamp(22px, 2.3vw, 38px)", fontWeight: 640 }
  h3: { fontSize: "clamp(22px, 1.9vw, 30px)", fontWeight: 640 }
  lead: { fontSize: "clamp(20px, 1.65vw, 27px)" }
  name: { fontSize: "21px" }
  prompt: { fontSize: "20px" }
  prose: { fontSize: "19px" }
  body: { fontSize: "18px" }
  ui: { fontSize: "17px" }
  small: { fontSize: "16px" }
  label: { fontSize: "15px" }
  phone-label: { fontSize: "14px" }
rounded:
  pill: "999px"
  sm: "8px"
  md: "16px"
  lg: "28px"
  pane: "2px"
---

# Someone is still up

The previous design (Aperture / koi pond) is in git history, commit 9ef45ad.

## Idea
Rewa designs for people who are tired, worried or in a hurry. So the site is one street at night, and each lit room holds the person a project is for. The page is a walk: the camera goes window to window and the night turns to morning at Contact. The street is the portfolio's index, not decoration.

## Rules
- **The street is the only big gesture.** Type, buttons and layout stay plain so it can carry the page.
- **Bottle-green night, pink morning.** Pink (`--lamp`) means "act here": main button, current stop, time. Yellow belongs to real light: windows, and the lights and warnings inside demos (`--warn`).
- The sky has its own five colours in `engine.ts` (`SKY`). Change them together with the tokens in `site.css`.
- **The headline stands behind the rooftops.** It is real text under a transparent canvas. Keep it readable: roofs may touch the letters, never hide them.
- **Text left, room right** on wide screens; room above, text below on phones.
- **Every project opens with something to do**, then the written case study. Demos use sample data and say so.
- One typeface: Anek Latin, with Anek Devanagari for the signs. No small capitals, no eyebrow labels, no numbering.
- Motion setting in the footer, and the system reduced-motion setting: the camera cuts instead of flying.

## How the street works
- `src/street/build.ts` makes all geometry in code. `npm run bake 144` works out the light for every point and writes `public/street/light.bin`. **Any change to build.ts needs a new bake** (about 5 minutes), or the light will not match.
- `src/street/shots.ts` holds one camera position per section with `data-stop`, in page order.
- `src/street/engine.ts` draws it, sets `--sky` and `data-hour` on the page, and lowers sharpness on slow machines.
- `public/street/night.webp` is the picture shown without WebGL. `share.jpg` is the link preview.
- `src/street/signs.woff2` holds only the Hindi letters used on the signs. For new sign text, subset `@fontsource-variable/anek-devanagari` again with `pyftsubset`, passing the new letters.
