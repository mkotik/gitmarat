import { CheckIcon, CopyIcon } from '@primer/octicons-react';
import { useState } from 'react';

interface CopyButtonProps {
  /** What goes on the clipboard. */
  text: string;
  /** What the button does, for its tooltip and for screen readers: "Copy path". */
  label: string;
}

/** An icon button that copies some text, and shows a tick for a moment once it has. */
export function CopyButton({ text, label }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  async function copy(): Promise<void> {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button className="button icon" type="button" title={label} aria-label={label} onClick={() => void copy()}>
      {copied ? <CheckIcon /> : <CopyIcon />}
    </button>
  );
}
