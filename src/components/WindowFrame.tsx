import { useRef, type PointerEvent, type ReactNode } from 'react';
import type { Rect, ResizeEdge, WindowState } from '../lib/window-manager';

interface WindowFrameProps {
  window: WindowState;
  title?: string;
  children: ReactNode;
  onFocus: (id: string) => void;
  onMove: (id: string, x: number, y: number) => void;
  onResize: (id: string, edge: ResizeEdge, dx: number, dy: number, start: Rect) => void;
  onMinimize: (id: string) => void;
  onToggleMaximize: (id: string) => void;
  onClose: (id: string) => void;
}

interface PointerSession {
  pointerId: number;
  startX: number;
  startY: number;
  rect: Rect;
  edge?: ResizeEdge;
}

const RESIZE_HANDLES: { edge: ResizeEdge; className: string; label: string }[] = [
  { edge: 'n', className: 'top-0 left-2 right-2 h-1.5 cursor-ns-resize', label: 'Resize top' },
  {
    edge: 's',
    className: 'bottom-0 left-2 right-2 h-1.5 cursor-ns-resize',
    label: 'Resize bottom',
  },
  { edge: 'e', className: 'top-2 bottom-2 right-0 w-1.5 cursor-ew-resize', label: 'Resize right' },
  { edge: 'w', className: 'top-2 bottom-2 left-0 w-1.5 cursor-ew-resize', label: 'Resize left' },
  { edge: 'nw', className: 'top-0 left-0 h-3 w-3 cursor-nwse-resize', label: 'Resize top left' },
  { edge: 'ne', className: 'top-0 right-0 h-3 w-3 cursor-nesw-resize', label: 'Resize top right' },
  {
    edge: 'sw',
    className: 'bottom-0 left-0 h-3 w-3 cursor-nesw-resize',
    label: 'Resize bottom left',
  },
  {
    edge: 'se',
    className: 'bottom-0 right-0 h-3 w-3 cursor-nwse-resize',
    label: 'Resize bottom right',
  },
];

export function WindowFrame({
  window: win,
  title,
  children,
  onFocus,
  onMove,
  onResize,
  onMinimize,
  onToggleMaximize,
  onClose,
}: WindowFrameProps) {
  const session = useRef<PointerSession | null>(null);

  function beginPointer(event: PointerEvent<HTMLElement>, edge?: ResizeEdge) {
    if (event.button !== 0) return;
    if (!edge && (event.target as HTMLElement).closest('button')) return;
    event.preventDefault();
    onFocus(win.id);
    session.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      rect: { x: win.x, y: win.y, w: win.w, h: win.h },
      edge,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function updatePointer(event: PointerEvent<HTMLElement>) {
    const active = session.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const dx = event.clientX - active.startX;
    const dy = event.clientY - active.startY;
    if (active.edge) {
      onResize(win.id, active.edge, dx, dy, active.rect);
    } else {
      onMove(win.id, active.rect.x + dx, active.rect.y + dy);
    }
  }

  function endPointer(event: PointerEvent<HTMLElement>) {
    if (session.current?.pointerId !== event.pointerId) return;
    session.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  const label = title ?? win.title;

  return (
    <section
      role="dialog"
      aria-label={label}
      data-focused={win.focused}
      data-maximized={win.maximized}
      className={`window-enter absolute flex flex-col border bg-panel window-shadow ${
        win.focused ? 'border-line-strong' : 'border-line'
      } ${win.maximized ? 'rounded-none' : 'rounded-[3px]'}`}
      style={{
        left: win.x,
        top: win.y,
        width: win.w,
        height: win.h,
        zIndex: win.z,
      }}
      onPointerDown={() => onFocus(win.id)}
    >
      <div
        className="flex h-8 shrink-0 select-none items-center gap-2 border-b border-line bg-elevated px-2 font-mono text-xs"
        style={{ touchAction: 'none', cursor: win.maximized ? 'default' : 'grab' }}
        onPointerDown={(event) => beginPointer(event)}
        onPointerMove={updatePointer}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onDoubleClick={() => onToggleMaximize(win.id)}
      >
        <span
          aria-hidden="true"
          className={`h-2 w-2 shrink-0 rounded-full ${win.focused ? 'bg-accent' : 'bg-muted/60'}`}
        />
        <span className="truncate tracking-wide text-ink">{label}</span>
        <span className="ml-auto text-[10px] uppercase text-muted/70">ws {win.workspace}</span>
        <div className="flex items-center gap-0.5" onPointerDown={(e) => e.stopPropagation()}>
          <button
            type="button"
            aria-label={`Minimize ${label}`}
            title="Minimize"
            className="flex h-6 w-6 items-center justify-center rounded-[2px] text-muted hover:bg-surface hover:text-ink"
            onClick={() => onMinimize(win.id)}
          >
            −
          </button>
          <button
            type="button"
            aria-label={`${win.maximized ? 'Restore' : 'Maximize'} ${label}`}
            title={win.maximized ? 'Restore' : 'Maximize'}
            className="flex h-6 w-6 items-center justify-center rounded-[2px] text-muted hover:bg-surface hover:text-ink"
            onClick={() => onToggleMaximize(win.id)}
          >
            □
          </button>
          <button
            type="button"
            aria-label={`Close ${label}`}
            title="Close"
            className="flex h-6 w-6 items-center justify-center rounded-[2px] text-muted hover:bg-danger hover:text-accent-ink"
            onClick={() => onClose(win.id)}
          >
            ×
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">{children}</div>

      {!win.maximized &&
        RESIZE_HANDLES.map((handle) => (
          <div
            key={handle.edge}
            role="separator"
            aria-label={`${handle.label} of ${label}`}
            className={`absolute ${handle.className}`}
            style={{ touchAction: 'none' }}
            onPointerDown={(event) => beginPointer(event, handle.edge)}
            onPointerMove={updatePointer}
            onPointerUp={endPointer}
            onPointerCancel={endPointer}
          />
        ))}
    </section>
  );
}
