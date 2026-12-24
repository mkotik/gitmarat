import { create } from 'zustand';

export interface Toast {
  text: string;
  /** Somewhere to go from here. */
  link?: { label: string; href: string };
}

/** The line shown for a moment at the bottom of the window. */
export const useToast = create<{ toast: Toast | null }>(() => ({ toast: null }));

const SHOWN_FOR = 4000;
let timer: ReturnType<typeof setTimeout> | undefined;

export function showToast(toast: Toast): void {
  clearTimeout(timer);
  useToast.setState({ toast });
  timer = setTimeout(() => useToast.setState({ toast: null }), SHOWN_FOR);
}
