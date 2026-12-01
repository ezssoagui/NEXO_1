import { cn } from "@/lib/utils";

/**
 * Recipiente preenchido por líquido (10.1): nível = % de habilidades CONSOLIDADAS.
 * Valor numérico sempre visível (não depende só da cor); animação contida e desativada
 * com prefers-reduced-motion. Não representa o índice D individual de uma habilidade.
 */
export function LiquidContainer({ value, size = 120, label, className }: { value: number; size?: number; label?: string; className?: string }) {
  const v = Math.max(0, Math.min(100, value));
  const h = size * 1.15;
  const inner = { x: size * 0.14, y: h * 0.12, w: size * 0.72, h: h * 0.8 };
  const level = inner.y + inner.h * (1 - v / 100);
  const id = `liq-${Math.round(v * 10)}-${size}`;
  return (
    <figure className={cn("flex flex-col items-center", className)} aria-label={`${label ?? "Domínio curricular"}: ${Math.round(v)}% das habilidades consolidadas`}>
      <svg width={size} height={h} viewBox={`0 0 ${size} ${h}`} role="img">
        <defs>
          <clipPath id={`${id}-clip`}>
            <rect x={inner.x} y={inner.y} width={inner.w} height={inner.h} rx={size * 0.16} />
          </clipPath>
        </defs>
        <rect x={inner.x} y={inner.y} width={inner.w} height={inner.h} rx={size * 0.16} fill="var(--surface-2)" />
        <g clipPath={`url(#${id}-clip)`}>
          {v > 0 && (
            <>
              <rect x={inner.x} y={level + 4} width={inner.w} height={inner.h} fill="var(--liquid)" />
              <g className="liquid-wave">
                <path d={wave(inner.x, level, inner.w * 2, size * 0.05)} fill="var(--liquid)" />
              </g>
              <g className="liquid-wave" style={{ animationDuration: "9s", opacity: 0.45 }}>
                <path d={wave(inner.x, level - 2, inner.w * 2, size * 0.04)} fill="var(--liquid-2)" />
              </g>
            </>
          )}
        </g>
        <rect x={inner.x} y={inner.y} width={inner.w} height={inner.h} rx={size * 0.16} fill="none" stroke="var(--border-strong)" strokeWidth={2} />
        <rect x={inner.x + inner.w * 0.3} y={inner.y - h * 0.06} width={inner.w * 0.4} height={h * 0.07} rx={4} fill="var(--border-strong)" />
        <text x={size / 2} y={inner.y + inner.h / 2 + 6} textAnchor="middle" fontSize={size * 0.17} fontWeight={800} fill={v > 55 ? "#ffffff" : "var(--text)"} fontFamily="var(--font-display)">
          {Math.round(v)}%
        </text>
      </svg>
      {label && <figcaption className="mt-1 text-center text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</figcaption>}
    </figure>
  );
}

function wave(x0: number, y: number, width: number, amp: number) {
  const seg = width / 4;
  let d = `M ${x0} ${y}`;
  for (let i = 0; i < 4; i++) d += ` q ${seg / 2} ${i % 2 ? amp : -amp} ${seg} 0`;
  return `${d} V ${y + 400} H ${x0} Z`;
}
