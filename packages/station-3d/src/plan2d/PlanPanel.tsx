import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from 'react';

interface View {
  x: number;
  y: number;
  zoom: number;
}

export interface ZoomCommand {
  factor: number;
  serial: number;
}

const FIT: View = { x: 0, y: 0, zoom: 1 };

function zoomAt(view: View, factor: number, x: number, y: number): View {
  const zoom = Math.min(10, Math.max(0.65, view.zoom * factor));
  const ratio = zoom / view.zoom;
  return { zoom, x: x - (x - view.x) * ratio, y: y - (y - view.y) * ratio };
}

/** Panels narrower than this (grid px) carry the compass on the canvas, not in the header. */
const NARROW_PANEL = 240;
/** Compass and gap beside a wide panel's title, px. */
const COMPASS_ROOM = 35;

/**
 * Header font: the panel's own 0.79rem, set smaller (to 0.6rem) when two lines of the
 * header's real width (`cqi`) would not hold the title.
 */
function titleSize(title: string, beside: number) {
  const em = [...title].reduce(
    (sum, glyph) => sum + ((glyph.codePointAt(0) ?? 0) > 255 ? 1 : 0.58),
    0,
  );
  return `clamp(0.6rem, calc((100cqi - ${beside}px) * ${(2 / (em * 1.06)).toFixed(4)}), 0.79rem)`;
}

export function PlanPanel({
  title,
  titleWidth,
  label,
  compass,
  width,
  height,
  offset,
  background,
  canvas,
  command,
  children,
  places,
  clear,
}: {
  title: string;
  /** Panel width, grid px: a narrow panel moves its compass onto the canvas. */
  titleWidth?: number;
  label: string;
  compass: ReactNode;
  width: number;
  height: number;
  offset: number;
  background: string;
  canvas: string;
  command: ZoomCommand;
  children: ReactNode;
  places: ReactNode;
  clear: () => void;
}) {
  const narrow = titleWidth !== undefined && titleWidth < NARROW_PANEL;

  const element = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<View>(FIT);
  const lastCommand = useRef(command.serial);
  const press = useRef<{ id: number; x: number; y: number; view: View; moved: boolean } | null>(
    null,
  );
  const dragged = useRef(false);

  useEffect(() => {
    if (command.serial !== lastCommand.current) {
      lastCommand.current = command.serial;
      setView((old) =>
        command.factor === 0 ? FIT : zoomAt(old, command.factor, width / 2, height / 2),
      );
    }
  }, [command, width, height]);

  useEffect(() => {
    const svg = element.current;
    if (!svg) {
      return;
    }
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const bounds = svg.getBoundingClientRect();
      const x = ((event.clientX - bounds.left) * width) / Math.max(bounds.width, 1);
      const y = ((event.clientY - bounds.top) * height) / Math.max(bounds.height, 1);
      setView((old) => zoomAt(old, Math.exp(-event.deltaY * 0.0014), x, y));
    };
    svg.addEventListener('wheel', wheel, { passive: false });
    return () => svg.removeEventListener('wheel', wheel);
  }, [width, height]);

  function move(event: PointerEvent<SVGSVGElement>) {
    const start = press.current;
    if (!start || start.id !== event.pointerId) {
      return;
    }
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!start.moved && Math.hypot(dx, dy) < 5) {
      return;
    }
    if (!start.moved) {
      start.moved = true;
      dragged.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    const bounds = event.currentTarget.getBoundingClientRect();
    setView({
      ...start.view,
      x: start.view.x + (dx * width) / Math.max(bounds.width, 1),
      y: start.view.y + (dy * height) / Math.max(bounds.height, 1),
    });
  }

  return (
    <article
      data-panel={offset}
      style={{
        position: 'relative',
        background,
        overflow: 'hidden',
        borderRadius: 8,
        border: '1px solid var(--station-plan-outline)',
      }}
    >
      <header
        data-plan-panel-header=""
        style={{
          // `cqi` in the title's font size measures this header.
          containerType: 'inline-size',
          display: 'flex',
          justifyContent: 'space-between',
          gap: 12,
          padding: '7px 10px',
          fontSize: '0.79rem',
          borderBlockEnd: '1px solid var(--station-plan-outline)',
        }}
      >
        <div style={{ minWidth: 0 }}>
          {/* At most two lines; the full name stays in the title. */}
          <strong
            title={label}
            data-plan-panel-title=""
            style={{
              display: '-webkit-box',
              WebkitBoxOrient: 'vertical',
              WebkitLineClamp: 2,
              overflow: 'hidden',
              fontSize: titleSize(title, narrow ? 0 : COMPASS_ROOM),
            }}
          >
            {title}
          </strong>
        </div>
        {narrow ? null : compass}
      </header>
      {narrow ? (
        <div
          data-plan-panel-compass=""
          style={{
            position: 'absolute',
            right: 6,
            marginBlockStart: 4,
            padding: '0 4px',
            borderRadius: 4,
            fontSize: '0.72rem',
            background,
            zIndex: 1,
            pointerEvents: 'none',
          }}
        >
          {compass}
        </div>
      ) : null}
      {/* biome-ignore lint/a11y/useSemanticElements: This SVG contains interactive map facilities. */}
      <svg
        role="group"
        aria-label={label}
        ref={element}
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        style={{ display: 'block', touchAction: 'none', cursor: 'grab' }}
        onPointerDown={(event) => {
          if (event.button === 0) {
            dragged.current = false;
            press.current = {
              id: event.pointerId,
              x: event.clientX,
              y: event.clientY,
              view,
              moved: false,
            };
          }
        }}
        onPointerMove={move}
        onPointerUp={() => {
          press.current = null;
        }}
        onPointerCancel={() => {
          press.current = null;
        }}
        onClickCapture={(event) => {
          if (dragged.current) {
            event.stopPropagation();
            dragged.current = false;
          }
        }}
        onClick={clear}
        onDoubleClick={() => setView(FIT)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            clear();
          }
        }}
      >
        <rect x={0} y={0} width={width} height={height} fill={canvas} />
        <g data-plan-transform="" transform={`translate(${view.x} ${view.y}) scale(${view.zoom})`}>
          {children}
        </g>
      </svg>
      {places}
    </article>
  );
}
