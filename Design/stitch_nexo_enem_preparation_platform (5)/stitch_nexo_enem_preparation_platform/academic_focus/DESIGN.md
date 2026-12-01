---
name: Academic Focus
colors:
  surface: '#f3fbf5'
  surface-dim: '#d3dcd6'
  surface-bright: '#f3fbf5'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#edf6ef'
  surface-container: '#e7f0e9'
  surface-container-high: '#e2eae4'
  surface-container-highest: '#dce5de'
  on-surface: '#151d19'
  on-surface-variant: '#414846'
  inverse-surface: '#2a322e'
  inverse-on-surface: '#eaf3ec'
  outline: '#717975'
  outline-variant: '#c1c8c4'
  surface-tint: '#44655b'
  primary: '#224239'
  on-primary: '#ffffff'
  primary-container: '#395950'
  on-primary-container: '#abcec3'
  inverse-primary: '#abcec2'
  secondary: '#42655a'
  on-secondary: '#ffffff'
  secondary-container: '#c2e8d9'
  on-secondary-container: '#476a5e'
  tertiary: '#6c5e00'
  on-tertiary: '#ffffff'
  tertiary-container: '#c0ac3a'
  on-tertiary-container: '#494000'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#c7eade'
  primary-fixed-dim: '#abcec2'
  on-primary-fixed: '#002019'
  on-primary-fixed-variant: '#2d4d44'
  secondary-fixed: '#c5ebdc'
  secondary-fixed-dim: '#a9cfc0'
  on-secondary-fixed: '#002018'
  on-secondary-fixed-variant: '#2b4d42'
  tertiary-fixed: '#f9e36b'
  tertiary-fixed-dim: '#dcc752'
  on-tertiary-fixed: '#211b00'
  on-tertiary-fixed-variant: '#514700'
  background: '#f3fbf5'
  on-background: '#151d19'
  surface-variant: '#dce5de'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 3rem
    fontWeight: '700'
    lineHeight: 3.5rem
    letterSpacing: -0.02em
  display-md:
    fontFamily: Inter
    fontSize: 2.25rem
    fontWeight: '600'
    lineHeight: 2.75rem
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: Inter
    fontSize: 1.75rem
    fontWeight: '600'
    lineHeight: 2.25rem
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 1.5rem
    fontWeight: '600'
    lineHeight: 2rem
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Inter
    fontSize: 1.375rem
    fontWeight: '600'
    lineHeight: 1.75rem
  headline-sm:
    fontFamily: Inter
    fontSize: 1.125rem
    fontWeight: '600'
    lineHeight: 1.5rem
  body-lg:
    fontFamily: Inter
    fontSize: 1.125rem
    fontWeight: '400'
    lineHeight: 1.75rem
  body-md:
    fontFamily: Inter
    fontSize: 1rem
    fontWeight: '400'
    lineHeight: 1.625rem
  body-sm:
    fontFamily: Inter
    fontSize: 0.875rem
    fontWeight: '400'
    lineHeight: 1.375rem
  label-lg:
    fontFamily: Inter
    fontSize: 0.875rem
    fontWeight: '600'
    lineHeight: 1.25rem
    letterSpacing: 0.01em
  label-md:
    fontFamily: Inter
    fontSize: 0.75rem
    fontWeight: '600'
    lineHeight: 1rem
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Inter
    fontSize: 0.6875rem
    fontWeight: '500'
    lineHeight: 0.875rem
    letterSpacing: 0.03em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-mobile: 1rem
  margin: 2rem
  margin-mobile: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style
The design system embodies a calm, authoritative, and deeply functional educational aesthetic tailored for high-stakes exam preparation. Its emotional goal is to reduce cognitive fatigue during prolonged study sessions while fostering academic confidence and clarity.

The visual direction follows a modern academic minimalism:
- **Clean Structure:** Strict spatial discipline, eliminating ornamental distraction in favor of content clarity and question readability.
- **Institutional Trust:** Deep petroleum tones combined with warm off-white canvases evoke established editorial scholarship paired with contemporary digital efficiency.
- **Quiet Focus:** Subtle contrasts and muted tint indicators replace flashy gamification, keeping focus squarely on rigorous learning.

## Colors
The color palette directly supports sustained readability and structured educational hierarchy:

- **Primary (`#395950` - Deep Petroleum):** Anchors institutional authority, structural navigation bars, sidebars, and critical page headers.
- **Secondary (`#4D7064` - Muted Sage):** Drives primary interactive states, key action buttons, and active selection filters.
- **Tertiary / Accent (`#F2DC65` - Soft Ochre):** Reserved for milestone achievements, streak badges, bookmarked items, and progress indicators.
- **Surface Neutral (`#F7F6F2` - Warm Off-White):** Provides an eye-friendly, anti-glare canvas for long study hours.
- **Surface Container Lowest (`#FFFFFF` - Pure White):** Used exclusively for distinct content cards, question blocks, and modal overlays to elevate them gently from the canvas.
- **Text & Foreground (`#202824` - Deep Graphite):** Replaces harsh pure black with a high-contrast, natural graphite for comfortable reading across long passages.
- **Soft Indicator (`#E1EAE4` - Pale Mint):** Serves as neutral pill backgrounds, answered state indicators, and subtle borders.

## Typography
Inter delivers neutral, highly legible letterforms calibrated for dense textual formats such as examination prompts, analytical charts, and mathematical notation.

- **Body Copy Ratios:** Line heights for long-form reading (`body-md` and `body-lg`) are set between 1.55x and 1.625x to ensure optimal horizontal tracking across essay prompts.
- **Headlines:** Clean weight transitions from Semibold (600) to Bold (700) guarantee structural hierarchy without aggressive visual weight.
- **Labels & Meta:** Slight tracking expansion on small labels ensures clarity at 11px and 12px for badges and category indicators.

## Layout & Spacing
The layout follows a fluid 12-column grid system built on an 8px base rhythm:

- **Desktop (1200px+):** 12 columns with a fixed persistent institutional sidebar (260px wide, `#395950`). Main work area utilizes `gutter: 1.5rem` and outer margins of `2rem`.
- **Tablet (768px - 1199px):** 8 columns with a collapsible icon sidebar or bottom navigation bar, `1.25rem` gutters.
- **Mobile (< 768px):** 4 columns, `margin-mobile: 1rem`, `gutter-mobile: 1rem`. Bottom navigation handles persistent context transitions.
- **Component Flow:** Padding within examination modules adheres to `space-md` (16px) internally, scaling to `space-lg` (24px) for full question shells to prevent boundary cramping.

## Elevation & Depth
Depth relies on deliberate surface color stacking and faint, warm-toned outlines rather than prominent drop shadows:

- **Canvas Level (Elevation 0):** `#F7F6F2` establishes the baseline floor.
- **Resting Panels & Cards (Elevation 1):** Solid `#FFFFFF` surfaces paired with a 1px structural border in `#E1EAE4`. Shadows are near-imperceptible: `0 1px 3px rgba(32, 40, 36, 0.04)`.
- **Raised Elements / Popovers (Elevation 2):** Dropdown filters and tooltip panels utilize `#FFFFFF` with `0 4px 12px rgba(32, 40, 36, 0.08)` and `#E1EAE4` perimeter strokes.
- **Modals & Drawers (Elevation 3):** Centered diagnostic overlays utilize `0 12px 32px rgba(32, 40, 36, 0.14)` over a semi-transparent `#202824` backdrop (60% opacity).

## Shapes
A disciplined 8px (`roundedness: 2`) border radius forms the foundational geometry across the platform:

- **Base Radius (0.5rem / 8px):** Applied to question cards, test containers, input fields, interactive option slots, and standard action buttons.
- **Large Radius (1rem / 16px):** Reserved for primary summary dashboards and diagnostic overview modules.
- **Circular / Pill Radius (Full):** Exclusively designated for status badges, question counter pills, tag indicators, and avatar chips to contrast cleanly with rectangular content cards.

## Components

### Buttons
- **Primary:** Background `#4D7064`, text `#FFFFFF`, 8px border radius, medium vertical padding (`space-sm` top/bottom, `space-lg` left/right). Active hover shifts to `#395950`.
- **Secondary / Outline:** Background transparent, border 1.5px solid `#4D7064`, text `#4D7064`. Hover states introduce an `#E1EAE4` tint.
- **Tertiary Accent:** Background `#F2DC65`, text `#202824`, font weight 600. Used exclusively for primary callouts (e.g., "Finalizar Simulado").

### Question Answer Alternatives (Multiple Choice)
- **Default State:** Background `#FFFFFF`, border 1.5px solid `#E1EAE4`, text `#202824`. Letter indicator enclosed in a soft pill.
- **Selected State:** Border 2px solid `#4D7064`, background `#E1EAE4` at 40% opacity, letter pill filled with `#4D7064` and text `#FFFFFF`.
- **Correct Review State:** Border 2px solid `#395950`, background `#E1EAE4`.

### Input Fields
- Background `#FFFFFF`, 1px border in `#E1EAE4`, text `#202824`, radius 8px. Focus ring utilizes a 2px outline in `#4D7064` with no offset.

### Chips & Badges
- **Status / Category Chips:** Background `#E1EAE4`, text `#395950`, fully rounded pill format (`rounded-full`), font size `label-md`.
- **Accent Badges (Streak / ENEM Weight):** Background `#F2DC65`, text `#202824`, font weight 600.

### Checkboxes & Radios
- Size 20x20px, 4px border radius for checkboxes, circular for radios. Default border 1.5px `#4D7064`. Checked state fills with `#4D7064` containing a pure white check or inner dot.

### Question & Content Cards
- Pure white `#FFFFFF` surface resting on `#F7F6F2` canvas, bordered with 1px `#E1EAE4`, 8px radius, `space-lg` internal padding. Clean separation between the stimulus text, command statement, and response options.