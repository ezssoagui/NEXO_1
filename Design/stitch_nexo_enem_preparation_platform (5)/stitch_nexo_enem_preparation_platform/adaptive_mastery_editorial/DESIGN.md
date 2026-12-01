---
name: Adaptive Mastery Editorial
colors:
  surface: '#fbf9f8'
  surface-dim: '#dcd9d9'
  surface-bright: '#fbf9f8'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f5f3f2'
  surface-container: '#f0eded'
  surface-container-high: '#eae8e7'
  surface-container-highest: '#e4e2e1'
  on-surface: '#1b1c1c'
  on-surface-variant: '#4a4734'
  inverse-surface: '#303030'
  inverse-on-surface: '#f3f0f0'
  outline: '#7c7761'
  outline-variant: '#ccc7ad'
  surface-tint: '#695f00'
  primary: '#695f00'
  on-primary: '#ffffff'
  primary-container: '#f0de3a'
  on-primary-container: '#6a6100'
  inverse-primary: '#dac922'
  secondary: '#43655b'
  on-secondary: '#ffffff'
  secondary-container: '#c5ebde'
  on-secondary-container: '#496b61'
  tertiary: '#006c48'
  on-tertiary: '#ffffff'
  tertiary-container: '#93eebf'
  on-tertiary-container: '#006e4a'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#f7e541'
  primary-fixed-dim: '#dac922'
  on-primary-fixed: '#1f1c00'
  on-primary-fixed-variant: '#4f4800'
  secondary-fixed: '#c5ebde'
  secondary-fixed-dim: '#aacec2'
  on-secondary-fixed: '#002019'
  on-secondary-fixed-variant: '#2b4d44'
  tertiary-fixed: '#9af5c6'
  tertiary-fixed-dim: '#7ed8ab'
  on-tertiary-fixed: '#002113'
  on-tertiary-fixed-variant: '#005236'
  background: '#fbf9f8'
  on-background: '#1b1c1c'
  surface-variant: '#e4e2e1'
typography:
  display-lg:
    fontFamily: Epilogue
    fontSize: 3rem
    fontWeight: '800'
    lineHeight: 3.5rem
    letterSpacing: -0.03em
  display-lg-mobile:
    fontFamily: Epilogue
    fontSize: 2.25rem
    fontWeight: '800'
    lineHeight: 2.75rem
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Epilogue
    fontSize: 2rem
    fontWeight: '700'
    lineHeight: 2.5rem
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Epilogue
    fontSize: 1.625rem
    fontWeight: '700'
    lineHeight: 2.125rem
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Epilogue
    fontSize: 1.5rem
    fontWeight: '600'
    lineHeight: 2rem
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Epilogue
    fontSize: 1.25rem
    fontWeight: '600'
    lineHeight: 1.75rem
  body-lg:
    fontFamily: Hanken Grotesk
    fontSize: 1.125rem
    fontWeight: '400'
    lineHeight: 1.75rem
  body-md:
    fontFamily: Hanken Grotesk
    fontSize: 1rem
    fontWeight: '400'
    lineHeight: 1.625rem
  body-sm:
    fontFamily: Hanken Grotesk
    fontSize: 0.875rem
    fontWeight: '400'
    lineHeight: 1.375rem
  label-lg:
    fontFamily: Hanken Grotesk
    fontSize: 0.875rem
    fontWeight: '600'
    lineHeight: 1.25rem
    letterSpacing: 0.01em
  label-md:
    fontFamily: Hanken Grotesk
    fontSize: 0.75rem
    fontWeight: '600'
    lineHeight: 1rem
    letterSpacing: 0.04em
  stat-counter:
    fontFamily: Epilogue
    fontSize: 2.5rem
    fontWeight: '800'
    lineHeight: 2.75rem
    letterSpacing: -0.02em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.25rem
  gutter-desktop: 2rem
  margin: 1rem
  margin-desktop: 2.5rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style

The design system establishes an academic yet dynamic preparatory environment engineered specifically for standardized exam mastery. It balances the rigor of classic Brazilian editorial education with motivating, progressive gamification mechanics.

### Brand Personality & Mood
- **Disciplined & Scholarly:** Clean structured reading experiences reminiscent of high-end editorial test preparation materials.
- **Energizing & Celebratory:** Vivid achievement accents that turn grueling test routines into satisfying, milestone-driven daily rituals.
- **Calm Clarity:** Intentional spatial containment that diminishes cognitive fatigue and test anxiety while sustaining deep focus.

### Visual Style
A modern editorial-meets-gamification aesthetic. Layouts emphasize structured, tactile containers, balanced borders, and deliberate typographic pacing. Dynamic metric blocks and progress accents break utilitarian academic monotony without sacrificing WCAG AA compliance.

## Colors

The color architecture is built around an electric achievement yellow (`#F0DE3A`) juxtaposed against deep institutional foliage green (`#416359`), tactical progress green (`#359169`), and grounded graphite neutrals (`#3D3D3D`).

### Light Mode Roles
- **Primary / Gamification Accent (`#F0DE3A`):** Reserved for active streaks, XP counters, badge unlocks, and focus badges. Text placed over this seed yellow must strictly use graphite `#3D3D3D` or `#1E1E1E` to preserve a minimum 4.5:1 WCAG AA contrast ratio.
- **Institutional Primary (`#416359`):** Controls high-level navigation, structural brand anchors, and primary workflow triggers. Always paired with `#FFFFFF` text.
- **Progress & Validation (`#359169`):** Indicator fills, accuracy graphs, and mastery bars. For standalone textual feedback, use `#2B7A58`.
- **Canvas & Card Architecture:** The canvas sits at `#E9E9E9` with elevated card containers at pure `#FFFFFF`. Subdued line borders utilize `#D1D5DB` or `#8A8A8A` for deliberate structural framing.
- **Feedback Alerts:** Critical error states deploy `#B3402F` with accessible tints for alert foundations.

### Dark Mode Adaptation
- **Base Canvas:** Deep neutral `#262626` layered with elevated containers at `#2F2F2F` and interactive floating blocks at `#3D3D3D`.
- **Adapted Actions:** Primary dark actions and success states shift to high-legibility mint `#6FC9A2` paired with `#262626` text.
- **Critical Alerts:** Softened crimson `#F08A7A` ensuring high legibility against dark slate surfaces.

## Typography

The typographic pairing reinforces an authoritative, editorial presence with contemporary technical precision:

- **Epilogue (Headlines & Gamified Stats):** Possesses architectural weight, deliberate geometry, and distinctive editorial character. It provides high-impact presence for TRI scores, XP numbers, and subject module headings.
- **Hanken Grotesk (Body & Interface):** Exceptional micro-clarity and even tone. Its modern grotesque proportions make lengthy ENAM contextual passages, multi-part math stems, and dense question answer choices effortless to read.

### Execution Principles
- Maintain generous line heights (`1.625rem` on body text) to accommodate dense academic extracts and source citations.
- Render all metric markers, question timers, and accuracy badges in bold weights with controlled letter-spacing.

## Layout & Spacing

The layout is constructed on an adaptable 12-column grid system tuned for asymmetric, distraction-free study sessions.

### Grid & Breakpoints
- **Mobile (< 768px):** 4 columns, `1rem` outer margin, `1.25rem` gutter. Diagnostic questions and answer matrices stack into a single column flow.
- **Tablet (768px – 1024px):** 8 columns, `1.5rem` outer margin, `1.5rem` gutter. Side drawers provide glanceable navigation for test questions.
- **Desktop (> 1024px):** 12 columns, max-width `1280px`, `2.5rem` outer margins. Dedicated 4-column module for question metadata/gamified metrics alongside an 8-column reading and examination stem.

### Rhythmic Discipline
- Spacing relies on a strict 4px/8px base unit. Component internal padding maps uniformly to `space-sm` (8px), `space-md` (16px), and `space-lg` (24px).
- Section stacking leverages `space-xl` (40px) to delineate conceptual shifts between question analysis and answer review.

## Elevation & Depth

This system avoids heavy, muddy drop-shadows, maintaining a crisp editorial and academic tactility. Visual depth is established through layered background fills, structural micro-borders, and tight, low-diffusion ambient offsets.

### Depth Hierarchy
- **Level 0 (Base Canvas):** Flat tint (`#E9E9E9` light / `#262626` dark). Serves as the negative space framework.
- **Level 1 (Structural Cards & Modules):** Pure white container (`#FFFFFF`) framed by a subtle 1px border (`#D1D5DB`). Zero blur elevation for clear boundary definition.
- **Level 2 (Interactive Modules & Gamified Trackers):** Supported by a subtle directional offset: `box-shadow: 0 2px 4px rgba(61, 61, 61, 0.06), 0 1px 2px rgba(61, 61, 61, 0.04)`.
- **Level 3 (Modals, Overlays & Sticky Actions):** Soft atmospheric projection: `box-shadow: 0 12px 24px -4px rgba(38, 38, 38, 0.12), 0 4px 8px -2px rgba(38, 38, 38, 0.06)`.

## Shapes

The design uses balanced, intentional rounding (Level 2) that feels both structurally sound and ergonomically approachable:

- **Inputs, Buttons, and Chips:** Set to `0.5rem` (8px). Maintains a reliable tactile feel for swift interaction during timed drills.
- **Cards & Analytical Containers:** Set to `0.75rem` - `1rem` (12px - 16px). Softens large analytical cards without losing editorial structure.
- **Achievement & Streak Badges:** Specialized nested capsules using full rounded pill profiles for quick visual recognition of rewards and gamified states.

## Components

### Buttons
- **Primary Brand:** Background `#416359`, text `#FFFFFF`, border-radius `0.5rem`, height `2.75rem`. Hover state slightly darkens background.
- **Gamified Action / Milestone:** Background `#F0DE3A`, text `#3D3D3D`, font weight `700`, subtle press-down transform (`translateY(1px)`).
- **Secondary / Outline:** Transparent background, 1.5px border `#416359`, text `#416359`.

### Question Option Cards
- Container with 1.5px border in `#D1D5DB`, background `#FFFFFF`, radius `0.75rem`.
- Left-aligned indicator index (A, B, C, D, E) styled with neutral graphite or primary green on selection.
- **Selected State:** Border `#416359`, background tint `rgba(65, 99, 89, 0.04)`.
- **Validated Correct:** Border `#359169`, background tint `rgba(53, 145, 105, 0.08)`, indicator `#2B7A58`.
- **Validated Incorrect:** Border `#B3402F`, background tint `rgba(179, 64, 47, 0.08)`, indicator `#B3402F`.

### Metric Chips & Streak Badges
- Compact pill-shaped modules (`height: 2rem`, `padding: 0 0.75rem`).
- Yellow streak badge pairs `#F0DE3A` fill with `#3D3D3D` text and flame/streak vector icon.
- Mastery chips use neutral graphite `#3D3D3D` background with high-contrast `#F0DE3A` typography for TRI score tracking.

### Input Fields
- Height `2.75rem`, radius `0.5rem`, background `#FFFFFF`, border `1px solid #8A8A8A`.
- Active focus state applies a crisp outline: `2px solid #416359` with zero offset blur.
- Placeholder text calibrated at `#5C5C5C` for readability without visual clutter.

### Progress & Mastery Bars
- Track height `0.5rem`, background `#D1D5DB`, radius `0.25rem`.
- Fill in `#359169` with continuous CSS transition. Key checkpoints (e.g., predicted cutoff threshold) demarcated with `#F0DE3A` indicator pips.