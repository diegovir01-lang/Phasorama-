# Brand: Phasorama

Chosen 2026-12-14 (ADR-000). Visual board: `brand-options.html`.

- **Name:** Phasorama (phase + panorama). Spanish spelling *fasorama* can redirect.
- **Positioning:** "Every equation, in motion." / "Cada ecuación, en movimiento."
- **Mark:** three parallel slope segments under an arc, a slope field in miniature (originally drawn for the Isoclina option).

```svg
<svg viewBox="0 0 44 44" fill="none" stroke="currentColor">
  <path d="M5 30 L15 18 M17 30 L27 18 M29 30 L39 18" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M4 12 C14 4 30 4 40 12" stroke-width="2" stroke-linecap="round" opacity=".55"/>
</svg>
```

## Type (all SIL Open Font License, full Spanish character support)
| Role | Font |
|---|---|
| Display / wordmark | Unbounded 600 |
| Body / UI | Atkinson Hyperlegible 400/700 |
| Numbers, parameters | DM Mono |
| Math | KaTeX fonts |

Font files are bundled in `packages/brand/fonts`, so the browser and the Node video renderer draw identical text.

## Color tokens

| Token | Light | Dark |
|---|---|---|
| ground | `#FFFCF6` | `#13100C` |
| surface | `#FFFFFF` | `#1E1A15` |
| ink | `#211B15` | `#F6F0E7` |
| muted | `#6B6157` | `#B5AA9B` |
| border | `#EAE2D6` | `#352E25` |
| primary | `#1F4FC4` | `#7FA6FF` |
| on-primary | `#FFFFFF` | `#0D1630` |
| accent | `#B4500A` | `#FF9A4D` |
| vector field (neutral) | `#9C9287` | `#6F6659` |
| series 1 | `#2457C9` | `#4A7FE8` |
| series 2 | `#E0730E` | `#E07A18` |
| series 3 | `#BE3D8C` | `#D6559F` |

## Checks performed
- **Data trio:** passes protanopia/deuteranopia separation for all pairs (OKLab ΔE ≥ 8), the normal-vision floor, the lightness band and ≥ 3:1 contrast against its surface, in both themes.
- **Interface text (WCAG):**
  - Light: ink on ground 16.6:1, muted 5.9:1, white on primary 7.1:1, accent 5.0:1.
  - Dark: ink on ground 16.7:1, muted 8.3:1, on-primary 7.5:1, accent 9.0:1.
- **Vector field:** 3.05:1 (light) and 3.07:1 (dark) against the surface, the WCAG 1.4.11 minimum for graphics needed to understand content. The first values (`#DED4C6`, `#40382D`, about 1.5:1) left direction fields almost invisible in the first rendered test (2026-12-14).
- **Usage rules:**
  - At most three colored series per plot; add dashes and direct labels beyond that.
  - Status colors (good, warning, error) are never reused as series colors.
  - Equilibria are shown as filled (stable) or hollow (unstable) markers.
