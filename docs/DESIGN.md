# CaptionLab Design System Specification

**Version**: 1.0.0 (Phase 4b)  
**Philosophy**: Precision Studio Interface. Dark charcoal structural surfaces, warm gold active accents, ultra-high text contrast, and tactile liquid-glass floating controls.

---

## 1. Visual Identity & Brand Principles

- **Not a VEED Clone**: Own bespoke aesthetic. No purple accents, no copied icons, no marketing placeholders. Built specifically for high-efficiency bilingual caption editing and professional desktop workflows.
- **Surface Hierarchy**: Grounded, dark charcoal matte foundation (`#0e1015`, `#14171f`, `#1b1f2b`). The structural shell stays quiet and distraction-free.
- **Accent Identity**: Warm refined gold (`#e5b869`, hover `#f3cb82`, deep `#c29547`). Used purposefully for active selections, playheads, primary actions, and key frame indicators.
- **Floating Liquid-Glass Principle**:
  - Reserved strictly for floating overlays (e.g. Floating Preview Toolbar, snap guide indicators, quick context controls).
  - Multi-layer translucent background (`rgba(22, 26, 36, 0.75)`), strong hardware backdrop-blur (`16px`), saturated color boost (`180%`), 1px subtle white edge border (`rgba(255, 255, 255, 0.12)`), and inward highlight bevel.
  - Mandatory `@supports not (backdrop-filter: blur(1px))` fallback for environments or headless browsers where backdrop filters are inactive.
- **Single Iconography Language**: **Lucide Icons** exclusively. Every icon is paired with either a clear visible label or an explicit accessible tooltip (`title` attribute).

---

## 2. Design Tokens

### A. Color Palette

```css
:root {
  /* Core Charcoal Surfaces */
  --bg-app: #0c0e12;               /* Root application backdrop */
  --bg-surface-0: #12151c;         /* Primary sidebar & bottom timeline foundation */
  --bg-surface-1: #181c26;         /* Tool rail, cards, modals, input containers */
  --bg-surface-2: #212634;         /* Hovered rows, chip backgrounds, elevated menus */
  --bg-surface-active: #2b3244;    /* Selected items, active tabs */

  /* Warm Gold Accent Palette */
  --accent-gold: #e5b869;          /* Primary active color, selection outlines, playhead */
  --accent-gold-hover: #f3cb82;    /* Interactive hover state */
  --accent-gold-active: #c79948;   /* Click / active depression state */
  --accent-gold-subtle: rgba(229, 184, 105, 0.12); /* Selected chip tint, table highlight */
  --accent-gold-border: rgba(229, 184, 105, 0.38); /* Active input / card border */

  /* Text & Contrast Scale */
  --text-primary: #f8fafc;         /* Primary typography (100% white-slate) */
  --text-secondary: #cbd5e1;       /* Labels, secondary captions, metadata */
  --text-muted: #8492a6;           /* Timestamps, keyboard hints, disabled placeholders */
  --text-gold: #f5cf87;            /* Highlighted terms, gold badges */

  /* Borders & Dividers */
  --border-subtle: #242938;        /* Panel dividers, idle component borders */
  --border-medium: #353c50;        /* Card outlines, active panel splits */
  --border-bright: #4f5975;        /* Focused inputs */

  /* Functional Status Colors */
  --color-success: #10b981;        /* Saved state, verified checks */
  --color-success-bg: rgba(16, 185, 129, 0.14);
  --color-warning: #f59e0b;        /* Unsaved changes, warnings */
  --color-warning-bg: rgba(245, 158, 11, 0.14);
  --color-danger: #ef4444;         /* Delete, split error */
  --color-danger-bg: rgba(239, 68, 68, 0.14);
  --color-info: #38bdf8;           /* Timecodes, playback links */

  /* Liquid-Glass Floating Tokens */
  --glass-bg: rgba(20, 24, 34, 0.78);
  --glass-fallback-bg: #181c26;
  --glass-border: rgba(255, 255, 255, 0.13);
  --glass-shadow: 0 16px 36px -8px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(255, 255, 255, 0.08) inset;
  --glass-blur: blur(14px) saturate(180%);
}
```

### B. Radii Scale
- `--radius-xs: 3px` (badges, micro tags)
- `--radius-sm: 6px` (buttons, inputs, word chips)
- `--radius-md: 10px` (cards, floating glass toolbar, preset items)
- `--radius-lg: 14px` (modals, dialogs, project cards)
- `--radius-full: 9999px` (status pills, playhead scrubber, circular avatars)

### C. Spacing Scale
- `--space-1: 4px`
- `--space-2: 8px`
- `--space-3: 12px`
- `--space-4: 16px`
- `--space-5: 20px`
- `--space-6: 24px`
- `--space-8: 32px`

### D. Typography & Type Scale
- Base Family: `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`
- Devanagari Script Support: `'Noto Sans Devanagari', 'Hind', 'Poppins', sans-serif`
- Monospace / Timecode: `'JetBrains Mono', 'Fira Code', 'Consolas', monospace`
- Type Hierarchy:
  - Header / Display: `18px`, `font-weight: 700`, line-height `1.2`
  - Section Title: `14px`, `font-weight: 600`, line-height `1.3`
  - Body Text: `13px`, `font-weight: 400`, line-height `1.4`
  - UI Labels & Controls: `12px`, `font-weight: 500`
  - Micro / Timecodes / Shortcuts: `11px`, `font-weight: 500`, uppercase letter-spacing `0.5px`

### E. Motion & Transitions
- `--transition-fast: 120ms cubic-bezier(0.16, 1, 0.3, 1)` (hover, button clicks)
- `--transition-smooth: 220ms cubic-bezier(0.16, 1, 0.3, 1)` (tab switching, panel collapses)
- `--transition-bounce: 320ms cubic-bezier(0.34, 1.56, 0.64, 1)` (toolbar pop-in, snap guide line flashes)

---

## 3. Component Architecture & Rules

### 1. Projects Home
- **Left Sidebar**: 220px fixed width. Contains Brand Mark ("CaptionLab" with gold waveform spark), "+ New Project" button, and Navigation: Projects (default), Trash, Settings.
- **Main Area**: Top bar with search input and project counter. "Recents" horizontal strip or prominent top section. Responsive card grid (280px minimum card width).
- **Project Cards**: 16:9 thumbnail preview container, duration pill top-right, aspect ratio badge top-left, inline-editable name, last edited timestamp, kebab menu (Duplicate, Delete, Export).
- **Trash Screen**: Clean table/grid of soft-deleted projects with time deleted, "Restore" button, "Empty Trash" button, and auto-purge countdown disclaimer (30 days).
- **Settings Screen**: System diagnostics, glossary export/backup, and "Import old jobs" action button.

### 2. Studio Editor Shell
- **Top Bar**: Fixed 52px height. Left: "← Projects" button and project title with inline edit. Center: Autosave status pill ("Saved" / "Saving..." / "Unsaved changes") and Undo/Redo buttons. Right: Primary Gold "Export" button.
- **Left Tool Rail**: 64px icon + label vertical rail with active gold indicator bar. Expands into 360px collapsible inspector panel:
  - `Subtitles`: Subtitle block list, word chips, keyboard caret, split/merge controls.
  - `Style`: Presets, typography, text color, outline stroke, background box.
  - `Animation`: Motion presets (none, fade, pop, slide-up, karaoke, typewriter), speed sliders.
  - `Language`: Hindi Devanagari vs Casual Hinglish Roman script toggle, English loanwords in Latin script toggle, word grouping settings, personal glossary.
  - `Export`: Burned-in MP4, ProRes 4444 MOV, WebM VP9 overlay render options.
- **Center Canvas**: Video viewport dynamically sized to available room. High-DPI Remotion `<Player>` embedded.
- **Floating Glass Toolbar**:
  - Floats centered horizontally over the top portion of the video canvas.
  - Glass styled (`backdrop-filter: blur(14px)`).
  - Controls: Font family select, Font size stepper (`-` / `+` and slider), Color pickers (Text, Highlight), Alignment (Left, Center, Right), Styles (Bold, Italic, Uppercase), Position quick-presets (Top, Center, Bottom), and Pin toggle.
- **Interactive Caption Dragging**:
  - Active caption in video canvas is directly draggable with mouse/touch.
  - Calculates percentage-based position (`posX`, `posY`: 0-100%).
  - Snaps to center lines (X: 50%, Y: 50%) and safe margin lines (10% margins) with visual snap guide lines appearing during proximity.
  - Directly syncs to `project.captionStyle` with live undo/redo and persistence to disk.
- **Bottom Timeline**:
  - Resizable / collapsible (default height ~190px).
  - Zoom controls (`-` / `+` / Fit), Play/Pause, current timecode display, and "Split at Playhead" button.
  - Time ruler with seconds markings.
  - Audio waveform track (cached FFmpeg audio peaks).
  - Caption block sequence (color-coded blocks with text snippet and lock icon).
  - Red playhead line synced to video time. Click anywhere to seek; click caption block to select.
