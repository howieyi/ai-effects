// Each lab module exports default { slug: { title,summary,concept,question,answer,experiment,control:[label,min,max,step,initial,unit],draw(value,time){return [readout,svgMarkup]} } }.
// title is short concept name, summary a beginner question, concept 1-2 sentence key takeaway, experiment a concrete instruction.
// time is elapsed seconds. SVG viewBox 0 0 640 340, dark navy grid supplied, no external deps.
export const blue = "#6fdcff",
  orange = "#ff9156",
  white = "#ebf4ff",
  muted = "#94aac6",
  mint = "#63e6bc";
export const text = (x, y, t, color = white, size = 18, anchor = "middle") =>
  `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" text-anchor="${anchor}">${t}</text>`;
export const line = (x, y, u, v, color = blue, width = 2, dash = "") =>
  `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash}"/>`;
export const dot = (x, y, r = 5, color = orange) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
export const path = (d, color = blue, width = 2, fill = "none") =>
  `<path d="${d}" stroke="${color}" stroke-width="${width}" fill="${fill}"/>`;
