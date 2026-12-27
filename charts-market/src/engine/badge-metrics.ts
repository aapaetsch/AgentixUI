export interface BadgeTextLine {text: string; fontSize: number}
export interface BadgeMetrics {height: number; /** Alphabetic baselines from the rectangle's top. */ baselines: readonly number[]}
type InkMetrics = Pick<TextMetrics, 'actualBoundingBoxAscent' | 'actualBoundingBoxDescent'>;

/** CSS-pixel ink bounds, not bitmap/DPR pixels. Missing metrics use a conservative em box. */
export function compactBadgeMetrics(lines: readonly BadgeTextLine[], measure: (line: BadgeTextLine) => Partial<InkMetrics> | undefined): BadgeMetrics {
  const ink = lines.map(line => {
    const measured = measure(line), ascent = measured?.actualBoundingBoxAscent, descent = measured?.actualBoundingBoxDescent;
    return typeof ascent === 'number' && Number.isFinite(ascent) && typeof descent === 'number' && Number.isFinite(descent) && Math.max(0, ascent) + Math.max(0, descent) > 0
      ? {ascent: Math.max(0, ascent), descent: Math.max(0, descent)}
      : {ascent: line.fontSize * .8, descent: line.fontSize * .2};
  });
  const gap = 2, content = ink.reduce((sum, line) => sum + line.ascent + line.descent, 0) + Math.max(0, ink.length - 1) * gap;
  const height = Math.ceil(Math.max(ink.length > 1 ? 28 : 18, content + 4));
  let offset = (height - content) / 2;
  const baselines = ink.map(line => {const baseline = offset + line.ascent; offset += line.ascent + line.descent + gap; return baseline;});
  return {height, baselines};
}
