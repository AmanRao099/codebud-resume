/*
 * Hive loader (§5.4) — the wait state for a surface with nothing to show yet.
 *
 * The loading system has three tiers and this is the third:
 *   button spinner  → three hex dots (ui/button.tsx)
 *   route change    → 2px brass bar (RouteProgress)
 *   whole surface   → this
 *
 * Reach for it only when the page genuinely has no content and no shape to
 * skeleton. If the layout is known — a list of cards, a table — a <Skeleton>
 * that reserves the real dimensions is the better wait state, because it does
 * not throw the layout away and rebuild it (§D17a).
 *
 * GEOMETRY
 * Flat-top hexagons on the same construction as HoneycombField: circumradius
 * R, flat-to-flat √3·R, neighbours at (±1.5R, ±√3R/2) and (0, ±√3R). Seven
 * cells — one centre, six around it — so it reads as a fragment of the page's
 * own comb rather than a separate mascot. Keep it that way: this and the
 * ambient field should look like the same material.
 *
 * The cell ripple, the bee's orbit and the wingbeat all live in theme.css
 * (.hive-cell / .hive-bee / .hive-wing) alongside the rest of the loading
 * system, which is also where the reduced-motion resting frame is defined.
 */

const R = 13; // hex circumradius, in viewBox units
const H = Math.sqrt(3) * R; // flat-to-flat ≈ 22.5 — vertical pitch
const GAP = 1.1; // brass gutter between neighbouring cells

/** Cell centres: the middle, then the ring clockwise from the top. The order
 *  is the ripple order — .hive-cell:nth-child() delays follow this array. */
const CENTRES: [number, number][] = [
    [0, 0],
    [0, -H],
    [1.5 * R, -H / 2],
    [1.5 * R, H / 2],
    [0, H],
    [-1.5 * R, H / 2],
    [-1.5 * R, -H / 2],
];

function hexPoints(cx: number, cy: number): string {
    const r = R - GAP;
    return Array.from({ length: 6 }, (_, k) => {
        const a = (Math.PI / 180) * (60 * k); // flat-top: vertices at 0,60,…,300
        return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
    }).join(" ");
}

export interface HiveLoaderProps {
    /** Rendered size in px. The viewBox is fixed, so this scales everything. */
    size?: number;
    /** Optional line under the comb. Keep it short — it sits on one line. */
    label?: string;
    className?: string;
}

export function HiveLoader({ size = 96, label, className }: HiveLoaderProps) {
    return (
        <div
            className={className}
            style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}
            // One live region for the whole loader: screen readers get "Loading"
            // (or the caller's label) once, not seven animated polygons.
            role="status"
            aria-live="polite"
            aria-label={label || "Loading"}
        >
            <svg
                width={size}
                height={size}
                viewBox="-64 -64 128 128"
                aria-hidden="true"
                style={{ display: "block", overflow: "visible" }}
            >
                {/* The comb. Cells are siblings with no wrapper so the nth-child
                    ripple delays in theme.css line up with CENTRES. */}
                <g>
                    {CENTRES.map(([cx, cy], i) => (
                        <polygon
                            key={i}
                            className="hive-cell"
                            points={hexPoints(cx, cy)}
                            fill="var(--brass-500, #F2B705)"
                        />
                    ))}
                </g>

                {/* The bee. Drawn nose-right at the origin and moved by the
                    orbit keyframes, so every coordinate here is local to the
                    insect and none of it has to know where the orbit goes. */}
                <g className="hive-bee">
                    {/* Wings first: behind the body, and mirrored about the
                        body's long axis so one keyframe drives both. */}
                    <g fill="var(--carbon-bone, #F7F5F2)" opacity={0.45}>
                        <ellipse className="hive-wing" cx={-1} cy={-3.6} rx={3.4} ry={2.2} />
                        <ellipse className="hive-wing" cx={-1} cy={3.6} rx={3.4} ry={2.2} />
                    </g>
                    {/* Body: brass with two carbon stripes, head at the nose. */}
                    <ellipse rx={5.4} ry={3.6} fill="var(--brass-500, #F2B705)" />
                    <rect x={-1.6} y={-3.4} width={1.5} height={6.8} rx={0.6} fill="var(--carbon-canvas, #0C0A08)" />
                    <rect x={1.1} y={-2.9} width={1.4} height={5.8} rx={0.6} fill="var(--carbon-canvas, #0C0A08)" />
                    <circle cx={5.1} cy={0} r={2.1} fill="var(--carbon-canvas, #0C0A08)" />
                </g>
            </svg>

            {label && (
                <span
                    style={{
                        fontSize: 13,
                        fontWeight: 500,
                        color: "var(--carbon-secondary, #A89E90)",
                        letterSpacing: "0.01em",
                    }}
                >
                    {label}
                </span>
            )}
        </div>
    );
}

/**
 * The loader centred on its own full-height surface — the shape nearly every
 * page's `if (loading)` branch was hand-rolling with a spinner.
 *
 * No background of its own: the honeycomb plate and logo watermark are fixed
 * behind every page, and painting a canvas-coloured sheet here would hide them
 * exactly as the page shells used to.
 */
export function HiveLoaderScreen({ label, size = 104 }: { label?: string; size?: number }) {
    return (
        <div className="min-h-screen flex items-center justify-center">
            <HiveLoader size={size} label={label} />
        </div>
    );
}

export default HiveLoader;
