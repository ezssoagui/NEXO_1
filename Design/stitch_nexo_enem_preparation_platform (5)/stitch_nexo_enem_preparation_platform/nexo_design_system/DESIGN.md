---
name: NEXO Design System
colors:
  surface: '#f8f9ff'
  surface-dim: '#cbdbf5'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4ff'
  surface-container: '#e5eeff'
  surface-container-high: '#dce9ff'
  surface-container-highest: '#d3e4fe'
  on-surface: '#0b1c30'
  on-surface-variant: '#434655'
  inverse-surface: '#213145'
  inverse-on-surface: '#eaf1ff'
  outline: '#747686'
  outline-variant: '#c4c5d7'
  surface-tint: '#2151da'
  primary: '#0037b0'
  on-primary: '#ffffff'
  primary-container: '#1d4ed8'
  on-primary-container: '#cad3ff'
  inverse-primary: '#b7c4ff'
  secondary: '#0051d5'
  on-secondary: '#ffffff'
  secondary-container: '#316bf3'
  on-secondary-container: '#fefcff'
  tertiary: '#004870'
  on-tertiary: '#ffffff'
  tertiary-container: '#006194'
  on-tertiary-container: '#b2d9ff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#dce1ff'
  primary-fixed-dim: '#b7c4ff'
  on-primary-fixed: '#001551'
  on-primary-fixed-variant: '#0039b5'
  secondary-fixed: '#dbe1ff'
  secondary-fixed-dim: '#b4c5ff'
  on-secondary-fixed: '#00174b'
  on-secondary-fixed-variant: '#003ea8'
  tertiary-fixed: '#cce5ff'
  tertiary-fixed-dim: '#93ccff'
  on-tertiary-fixed: '#001d31'
  on-tertiary-fixed-variant: '#004b73'
  background: '#f8f9ff'
  on-background: '#0b1c30'
  surface-variant: '#d3e4fe'
typography:
  headline-xl:
    fontFamily: Inter
    fontSize: 30px
    fontWeight: '700'
    lineHeight: 38px
  headline-lg:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  headline-md:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 26px
  headline-sm:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: '600'
    lineHeight: 22px
  body-lg:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 18px
  label-md:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '500'
    lineHeight: 18px
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 16px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  margin: 2rem
  space-xs: 0.375rem
  space-sm: 0.75rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

The design system embodies a modern, focused, and institutional EdTech platform built for clarity, agency, and confidence. It addresses learners preparing for high-stakes examinations through an uncluttered, premium SaaS dashboard aesthetic.

Key principles:
- **Atmospheric Clarity:** Airy compositions with generous whitespace, subtle cool-tinted canvas backdrops, and gentle background gradients.
- **Direct Affordance:** Vibrant royal blue focal points direct cognitive focus to immediate next actions.
- **Tactile Softness:** Balanced corner radii paired with ultra-subtle border strokes, avoiding harsh contrast and visual fatigue during prolonged study sessions.

## Colors

The palette relies on a hierarchy of royal blues grounded by cool slates and ice-white surfaces:

- **Canvas Background:** `#f8faff` blending into `#f1f5f9` with subtle organic radial illumination in the lower perimeter.
- **Surfaces:** Pure `#ffffff` for primary content cards and structural sidebars.
- **Primary / Brand:** Royal cobalt `#1d4ed8` and vibrant electric `#2563eb` for active navigation items, badges, and primary interactive anchors.
- **Hero Gradient:** Linear flow from `#2563eb` through `#1d4ed8` into deep azure `#1e40af`, accented with translucent glassmorphic elements.
- **Subtle Accents:** Soft sky tint `#eff6ff` for icon containers, inactive state pills, and secondary button fills.
- **Borders & Dividers:** High-transparency structural lines using `#e2e8f0` and `#e9eef5`.
- **Text & Content:** Deep charcoal slate `#0f172a` for primary headings, `#475569` for navigation items, and `#64748b` for instructional subtitles.

## Typography

Typography relies entirely on the geometric clarity and legibility of Inter. 

- **Weight Hierarchy:** Bold (700) and Semi-bold (600) designate section entrances and primary card titles. Regular (400) and Medium (500) guide secondary explanations, metadata tags, and navigational labels.
- **Letter Spacing:** Headlines above 20px apply tight tracking (`-0.02em`) to maintain cohesion. Small badges and functional search indicators employ neutral tracking (`0`).

## Layout & Spacing

The workspace uses a persistent fixed-fluid layout model:

- **Sidebar Architecture:** Fixed left column (240px desktop, collapsible to 72px icon-only via the chevron trigger).
- **Header Bar:** Sticky top navigation containing breadcrumbs, unified `Ctrl + K` global search input, quick mode toggles, and user identity.
- **Main Canvas:** A flexible grid system consisting of a dominant 8-column content feed and a dedicated 4-column contextual sidebar ("Progresso").
- **Component Padding:** Standard cards utilize `1.5rem` (`space-lg`) of internal padding, while compact navigational tiles and input fields utilize `0.75rem` (`space-sm`) to `1rem` (`space-md`).

## Elevation & Depth

Depth is established primarily through clean tonal separation rather than heavy physical drops:

- **Base Surfaces:** Pure `#ffffff` resting over the `#f8faff` ice-tinted backdrop, articulated with hairline borders (`1px solid #e2e8f0`).
- **Standard Card Elevation:** Soft, diffused shadow `0 2px 8px -2px rgba(15, 23, 42, 0.04), 0 1px 3px -1px rgba(15, 23, 42, 0.02)`.
- **Interactive Hover:** Translates slightly upward (`-1px`) with elevated luminescence: `0 8px 16px -4px rgba(29, 78, 216, 0.08), 0 2px 6px -2px rgba(15, 23, 42, 0.03)`.
- **Hero Callout:** Uses a saturated linear gradient (`135deg, #2563eb 0%, #1d4ed8 60%, #1e40af 100%`) with translucent overlay elements and soft internal reflection rings.

## Shapes

The design system standardizes on smooth, modern geometry:

- **Primary Interactive Elements & Navigation Items:** Pill-soft corners with `rounded-xl` (12px) to `rounded-2xl` (16px) for an inviting, non-rigid feel.
- **Content Cards & Containers:** Generous `rounded-2xl` (16px) perimeter curvature to maintain modern product aesthetics.
- **Badges & Pills:** Full pill radius (`rounded-full`) for status chips ("Ponto de partida") and small shortcut tags (`Ctrl + K`).

## Components

### Buttons
- **Hero CTA (Inverted Primary):** Solid `#ffffff` background, `#1d4ed8` bold text, pill-rounded geometry, inline directional icon with subtle slide on hover.
- **Secondary / Soft Button:** Tinted background (`#eff6ff`), vibrant text (`#1d4ed8`), hover state deepening to `#dbeafe`.
- **Icon / Utility Actions:** Ghost styling with `#64748b` stroke and muted hover backgrounds (`#f1f5f9`).

### Navigation Items
- **Active Navigation:** Full pill background in solid primary blue (`#1d4ed8`), crisp `#ffffff` text and icon.
- **Default Navigation:** Transparent background, `#475569` text, soft hover transition introducing `#f8faff` surface background.

### Search Field
- Pill-shaped input container with hairline border (`#e2e8f0`), `#f8faff` subtle fill, search icon prefix, and dedicated `Ctrl + K` mono-styled pill indicator on the trailing edge.

### Content & Recommendation Cards
- Horizontal structured containers with pure white background, perimeter border (`#e2e8f0`), left-aligned square icon tile with tinted backing (`#eff6ff`), dual-line headline/subhead, contextual tag badge, and trailing arrow navigation affordance.