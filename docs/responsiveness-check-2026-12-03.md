# Responsiveness Check: index.html / index-fonts.html

**Date**: 2026-12-03
**Mode**: Standard, plus extra real device sizes (portrait tablets, landscape phone)
**Sizes tested**: 320×568, 375×667, 390×844, 430×932, 844×390, 768×1024, 820×1180, 1024×1366, 1024×768, 1280×800, 1440×900, 1920×1080, 2560×1440
**Browser tool**: playwright-cli (Chromium; WebKit won't run on this Fedora host)

## Summary

Before: phones had no animation. Portrait tablets had zero scroll, so the disc never came out. Cover coverage ranged from 48% to 123% of the screen, and scroll from 0 to 0.97 screens.
After: one scroll scene on every size. The disc is fully out after **exactly half a screen of scrolling** on all sizes.

| Size | Cover before | Scroll before | Cover after | Sky band | Disc out after | Total scroll after |
|------|-------------|---------------|-------------|----------|----------------|--------------------|
| 320×568 | 75% (static) | 0.97 | 75% | 12.5% | 0.5 screen | 1.09 |
| 375×667 | 75% (static) | 0.82 | 75% | 12.5% | 0.5 | 0.94 |
| 390×844 | 75% (static) | 0.60 | 75% | 12.5% | 0.5 | 0.72 |
| 430×932 | 75% (static) | 0.53 | 75% | 12.5% | 0.5 | 0.66 |
| 844×390 | — | — | 100% | 0 | 0.5 | 0.90 |
| 768×1024 | 94% (static) | 0.65 | 75% | 12.5% | 0.5 | 0.58 |
| 820×1180 | 48% | **0 (disc never shows)** | 75% | 12.5% | 0.5 | 0.51 |
| 1024×1366 | 52% | **0 (disc never shows)** | 75% | 12.5% | 0.5 | 0.47 |
| 1024×768 | 92% | 0.48 | 92% | 4% | 0.5 | 0.50 |
| 1280×800 | 111% | 0.68 | 100% | 0 | 0.5 | 0.53 |
| 1440×900 | 111% | 0.66 | 100% | 0 | 0.5 | 0.52 |
| 1920×1080 | 123% | 0.82 | 100% | 0 | 0.5 | 0.51 |
| 2560×1440 | 123% | 0.80 | 100% | 0 | 0.5 | 0.50 |

"Total scroll" is longer on phones because the panels and footer stack under the disc. No size has horizontal overflow, and "Compra ahora" is on screen once the disc lands, at every size.

## Sizing rules (CSS, `.stage`)

- **Cover height** `--hc: clamp(75svh, 69.1vw, 100svh)`. It's 75% of the screen on portrait screens. On wide screens it uses the art's natural landscape crop, and it's never taller than one screen.
- **Sky band** `--pad: (100svh − cover) / 2`. It sits above the cover so the cover is centred in the first screen. On landscape screens it shrinks to 0.
- **Art** `--art: max(100vw, cover)`. The square art always fills the cover. Portrait screens crop the sides. Landscape screens keep the old hilltop crop and trim from the bottom.
- **FANTASMAS** stays pinned to the same spot on the art (57.1% down). The letters never leave the screen and are at least 12px.
- **Disc** `min(46vw, 72svh)` side-by-side, `min(72vw, 72svh)` stacked. The cap means it always fits behind the cover before it slides out.
- **Layout switch**: at `(max-width: 800px), (max-aspect-ratio: 1/1)` the panels stack below the disc. Previously only widths ≤ 800px stacked, which left the 820–1024px portrait tablets broken.

## Issues found and fixed

### Portrait tablets: disc never appears (Critical)
**Sizes**: 820×1180, 1024×1366. These screens got the desktop layout, but the page was shorter than the screen. With nothing to scroll, the animation never started. **Fixed** by switching the layout on aspect ratio as well as width.

### Phones: no animation (High, requested)
The disc sat fixed under the cover. **Fixed**: phones use the same scroll scene.

### Logo baked into the cover art shows as a second tag (High)
**Sizes**: every portrait size. `album-cover.jpg` has the red NotMike logo in its top-left sky. The old desktop crop hid it, but portrait screens show the whole picture. **Fixed** with `resources/album-cover-clean.jpg`, which has the logo painted over with sky. The original file is untouched and still used for the disc label.

### Menu stuck open on touch, "CONTACTO" overflowing (Medium)
Phones treat a tap as a hover that never ends, so the menu couldn't be closed. **Fixed**:
- Tapping the tag or the "Menú" strip opens and closes the menu.
- Tapping anywhere else, tapping a link or pressing Esc closes it.
- Hover still opens it with a mouse, and Tab still opens it from the keyboard.

The tag is now at least 116px wide so "CONTACTO" fits. The links are about 44px tall, which is enough to tap.

## Remaining (Low)

- **844×390 (landscape phone)**: the cover crop shows mostly forest. The walker is cut off, and "Compra ahora" wraps to two lines in the narrow side panel.
- **Not tested in Safari**: WebKit won't run on this Fedora host. Check `svh` sizing and the reload-to-top fix on a real iPhone.
