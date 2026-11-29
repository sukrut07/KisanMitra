# KisanMitra 2.0 Design System

## Brand Philosophy

KisanMitra unifies three distinct experiences under one organic, scientific agricultural identity inspired by editorial agronomy publications and field atlases:

- **Marketing Website**: High editorial expression, generous negative space, serif headlines, dark forest-to-ivory contrast, single unified 3D specimen stage.
- **Farmer Mobile PWA**: Lightweight, high outdoor readability, ≥48px touch targets, plain-language Marathi/Hindi/English controls, one clear primary action per card.
- **Intelligence Dashboard**: Analytical clarity, neutral surfaces, crisp tabular metrics, semantic status indicators, restrained forest accents, zero distracting 3D chrome.

## Core Palette Tokens

```css
:root {
  --forest-black: #0C160D;
  --forest-deep: #14291A;
  --leaf-green: #285D11;
  --fresh-lime: #C6F2A2;
  --warm-ivory: #F3F2E9;
  --sage: #A3A898;
  --earth: #5B563E;
  --moss: #7D8065;
  --charcoal: #202820;
}
```

### Surface-Specific Semantic Mapping

| Token | Public Website | Farmer App (Light / High-Contrast) | Dashboard Light | Dashboard Dark |
|---|---|---|---|---|
| `--bg-canvas` | `#0C160D` / `#F3F2E9` alternating | `#F5F6EF` | `#F4F5F0` | `#0E1912` |
| `--bg-surface` | `#14291A` / `#FFFFFF` | `#FFFFFF` | `#FFFFFF` | `#16261D` |
| `--text-primary` | `#F3F2E9` / `#14291A` | `#13261B` | `#14241B` | `#E6EFE0` |
| `--text-muted` | `#A3A898` / `#5B563E` | `#4F6053` | `#55665B` | `#9FB2A4` |
| `--accent-primary` | `#C6F2A2` | `#285D11` | `#285D11` | `#C6F2A2` |
| `--border-subtle` | `rgba(220,236,201,0.22)` | `#D5DDD0` | `#DCE3D6` | `#293D31` |

## Typography System

Loaded via `next/font/google` with `display: swap` and local CSS variables:

| Role | Font Family | CSS Variable | Notes |
|---|---|---|---|
| Marketing headlines | `Cormorant Garamond` | `--font-editorial` | Weights 400, 500, 600, italic |
| Marketing body | `Manrope` | `--font-marketing-body` | Weights 400, 500, 600, 700 |
| Dashboard & App UI | `Geist` | `--font-ui` | Clean tabular legibility |
| Technical metadata & traces | `Geist Mono` | `--font-mono` | Coordinates, timestamps, units, agent logs |
| Marathi & Hindi script | `Noto Sans Devanagari` | `--font-devanagari` | Explicit fallback stack for all Devanagari strings |

## Brand Mark & Wordmark

The website and both workspace headers display the supplied wordmark PNG with its original proportions, lettering and paper background. Use the supplied leaf image for compact placements. The installation icons use a square canvas around the leaf so the artwork keeps its proportions.

## Accessibility & Reduced Motion

- Visible `:focus-visible` ring (`3px solid #D99B26` / `#C6F2A2` depending on surface polarity).
- Minimum body size 15px (16px on farmer mobile controls), line-height ≥ 1.45 for Devanagari text (`mr`/`hi`) to prevent matra clipping.
- Under `prefers-reduced-motion: reduce`, GSAP ScrollTrigger pinning and WebGL rendering are bypassed cleanly in favor of static photography and instant state switching.
