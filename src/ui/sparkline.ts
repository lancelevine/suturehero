/** Small inline SVG line chart (2026-12-01), e.g. for endurance drift. No axes: the label carries
 * the first and last values. */
export const SPARKLINE_WIDTH = 120;
export const SPARKLINE_HEIGHT = 28;

/** SVG path for `values`, scaled to the box (min at the bottom, max at the top). */
export function sparklinePath(values: readonly number[], width = SPARKLINE_WIDTH, height = SPARKLINE_HEIGHT) {
  if (values.length < 2) return '';
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  return values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * width;
      const y = height - ((v - min) / span) * height;
      return `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export function renderSparkline(host: HTMLElement, label: string, values: readonly number[], format: (v: number) => string) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${SPARKLINE_WIDTH} ${SPARKLINE_HEIGHT}`);
  svg.setAttribute('width', String(SPARKLINE_WIDTH));
  svg.setAttribute('height', String(SPARKLINE_HEIGHT));
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', sparklinePath(values));
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.5');
  svg.append(path);
  const caption = document.createElement('span');
  caption.textContent = values.length ? `${label} ${format(values[0])} → ${format(values[values.length - 1])}` : `${label} –`;
  const row = document.createElement('div');
  row.className = 'sparkline-row';
  row.append(svg, caption);
  host.append(row);
}
