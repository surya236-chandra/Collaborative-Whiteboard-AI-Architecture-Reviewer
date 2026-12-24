import { useViewport } from "@xyflow/react";
import { useCollabStore } from "../../store/useCollabStore.js";

export function LiveCursors() {
  const cursors = useCollabStore((s) => s.cursors);
  const { x: vpX, y: vpY, zoom } = useViewport();

  const list = Object.values(cursors);
  if (!list.length) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
      {list.map((c) => {
        const screenX = c.x * zoom + vpX;
        const screenY = c.y * zoom + vpY;
        return (
          <div
            key={c.socketId}
            className="absolute left-0 top-0 transition-transform duration-75 ease-linear will-change-transform"
            style={{
              transform: `translate3d(${screenX}px, ${screenY}px, 0)`
            }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path
                d="M1 1L6.2 14.2L8.4 8.6L14 6.4L1 1Z"
                fill={c.color || "#4DD2C6"}
                stroke="#041319"
                strokeWidth="1.2"
              />
            </svg>
            <span
              className="ml-3 -mt-1 inline-block whitespace-nowrap rounded-[2px] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#041319] shadow"
              style={{ backgroundColor: c.color || "#4DD2C6" }}
            >
              {c.name}
            </span>
          </div>
        );
      })}
    </div>
  );
}
