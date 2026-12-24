import type { CSSProperties } from 'react';
import type { Label } from '@/github/types';

/** Black or white, whichever reads on the colour. The weights are how bright the eye finds red, green and blue. */
function inkOn(color: string): string {
  const red = parseInt(color.slice(0, 2), 16);
  const green = parseInt(color.slice(2, 4), 16);
  const blue = parseInt(color.slice(4, 6), 16);
  return red * 0.299 + green * 0.587 + blue * 0.114 > 150 ? '#000000' : '#ffffff';
}

interface LabelPillProps {
  label: Label;
}

/** A label in its own colour, as its owners picked it on GitHub. */
export function LabelPill({ label }: LabelPillProps) {
  const colors = { '--label': `#${label.color}`, '--label-ink': inkOn(label.color) } as CSSProperties;
  return (
    <span className="label-pill" style={colors}>
      {label.name}
    </span>
  );
}
