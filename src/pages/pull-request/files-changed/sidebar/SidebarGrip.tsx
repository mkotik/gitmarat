import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { DEFAULT_SIDEBAR_WIDTH, useFilesLayout } from '../filesLayoutStore';

const NARROWEST = 200;
const KEY_STEP = 16;

function resize(width: number): void {
  useFilesLayout.setState({ sidebarWidth: Math.round(Math.max(NARROWEST, Math.min(width, innerWidth * 0.6))) });
}

/**
 * The sidebar's right edge. It drags to resize the sidebar, the arrow keys nudge it, and a double
 * click gives the sidebar back its own width.
 */
export function SidebarGrip() {
  /** The width of the sidebar less the place of the pointer, when the drag started. */
  const offset = useRef(0);

  function onPointerDown(event: PointerEvent<HTMLDivElement>): void {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    offset.current = useFilesLayout.getState().sidebarWidth - event.clientX;
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>): void {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) resize(event.clientX + offset.current);
  }

  function onKeyDown(event: KeyboardEvent): void {
    const step = event.key === 'ArrowLeft' ? -KEY_STEP : event.key === 'ArrowRight' ? KEY_STEP : 0;
    if (step === 0) return;
    event.preventDefault();
    resize(useFilesLayout.getState().sidebarWidth + step);
  }

  return (
    <div
      className="sidebar-grip"
      role="separator"
      aria-orientation="vertical"
      aria-label="Sidebar width"
      tabIndex={0}
      title="Drag to resize. Double click to reset."
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onDoubleClick={() => resize(DEFAULT_SIDEBAR_WIDTH)}
      onKeyDown={onKeyDown}
    />
  );
}
