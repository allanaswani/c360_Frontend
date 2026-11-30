// The type scale, as numbers.
//
// The scale itself lives in `app/globals.css` as `--t-*` custom properties, and CSS
// should always use those. This mirror exists for the one place that cannot: SVG
// chart primitives. Recharts' `tick={{ fontSize }}` and jsPDF's `setFontSize()` take
// a NUMBER and render it into an SVG/PDF attribute, where a `var(--t-xs)` would be
// silently ignored and the library's own default used instead.
//
// Keep the two in step. If a step changes here it changes in globals.css, and the
// comment there is the authority on what each step is for.

export const TYPE = {
  /** 11 — key-labels, chart threshold captions. */
  micro: 11,
  /** 11.5 — axis ticks, dense table headers. */
  xxxs: 11.5,
  /** 12 — chart legends, captions, sub-values. */
  xxs: 12,
  /** 13 — the workhorse: table cells, secondary body. */
  xs: 13,
  /** 14 — body, form labels, list rows. */
  sm: 14,
  /** 15 — card titles, emphasised body, donut centre labels. */
  md: 15,
  /** 18 — section headings. */
  lg: 18,
  /** 24 — page titles. */
  xl: 24,
  /** 28 — the one headline figure on a screen. */
  xxl: 28,
} as const;
