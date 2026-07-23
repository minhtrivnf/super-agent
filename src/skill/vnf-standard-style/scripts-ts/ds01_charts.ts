/**
 * DS01 chart styling constants — TypeScript port of ds01_charts.py.
 *
 * NOTE: matplotlib-specific functionality (apply_rcparams, add_source, label_bubble)
 * cannot be ported to Node.js directly. This module exports the DS01 brand palette
 * so TypeScript chart generators (e.g. using Chart.js, D3, or Recharts) can use
 * identical colours.
 *
 * For server-side chart rendering to PNG, use a canvas-based library such as
 * `chartjs-node-canvas` or `@napi-rs/canvas` and apply the palette below.
 */
export const NAVY = "#21439A";
export const GOLD = "#C5940A";
export const DARK = "#1B2A4A";
export const BODY = "#2C2C2C";
export const LIGHT = "#4A6FA5";
export const GREY = "#888888";
export const RED = "#CC0000";
export const BG = "#F5F5FF";
export const GREEN = "#3C8A4E";
export const AMBER = "#D9932A";
export const WHITE = "#FFFFFF";

/** DS01 matplotlib rcParams equivalent for Chart.js / other libraries. */
export const DS01_CHART_DEFAULTS = {
  fontFamily: "DejaVu Sans, Calibri, sans-serif",
  fontSize: 10,
  titleSize: 13,
  titleWeight: "bold" as const,
  titleColor: DARK,
  labelSize: 10,
  labelColor: BODY,
  edgeColor: GREY,
  gridColor: "#DDDDDD",
  gridLineWidth: 0.5,
  legendFontSize: 9,
  legendFrame: false,
  dpi: 200,
};

/**
 * Returns a source-line annotation config for a chart footer.
 * Equivalent to add_source(ax, text) — apply this to your charting library's
 * annotation/subtitle API.
 */
export function sourceAnnotation(text: string) {
  return {
    text,
    position: { x: 0, y: -0.16 },
    fontSize: 8,
    color: GREY,
    italic: true,
    align: "left" as const,
    verticalAlign: "top" as const,
  };
}

/**
 * Computes a bubble label offset when the text is wider than the bubble.
 * Returns null if the text fits inside; otherwise returns a y-offset in data units.
 *
 * Equivalent to the auto-offset logic inside label_bubble().
 * Apply the result via your charting library's annotation API.
 */
export function bubbleLabelOffset(
  text: string,
  bubbleSizePts: number,
  fontSize = 9,
): number | null {
  const radiusPt = Math.sqrt(bubbleSizePts / Math.PI);
  if (0.55 * fontSize * text.length > 1.8 * radiusPt) {
    return (radiusPt + 6) / 72.0;
  }
  return null;
}
