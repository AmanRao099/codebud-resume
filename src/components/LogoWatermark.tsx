/*
 * Centred logo watermark — L0.5, between the honeycomb plate and content.
 *
 * PLACEMENT
 * Mounted once in app/layout.tsx beside HoneycombField, so the mark and the
 * comb are one ambient layer that every route inherits — authed platform,
 * /auth, marketing, error pages alike. It used to live in
 * app/(platform)/layout.tsx to keep it off /auth, which already paints its own
 * HoneycombBand; at 3% the two stack without reading as doubled up, and one
 * background everywhere is the point.
 *
 * Page shells must not paint their own opaque full-viewport background or they
 * cover both this and the comb. html carries --carbon-canvas already, so a
 * `min-h-screen` wrapper needs no bg class at all.
 *
 * LAYERING — why z-index -1 and not 0
 * A *fixed* element at z-index 0 paints ABOVE static in-flow content, which
 * would put the mark over the cards. -1 puts it above the propagated body
 * canvas and below flow content, exactly where HoneycombField sits.
 *
 * Both this and HoneycombField are z-index -1, so paint order decides which is
 * on top: HoneycombField is the body's first child, this mounts later inside
 * the platform tree, so the mark paints OVER the comb. That is deliberate —
 * the comb reads through a mark this faint, and stacking the mark underneath
 * would mean the comb's own fill sits on top of it and mutes it further.
 *
 * This relies on no ancestor creating a stacking context between here and
 * <body>. If a wrapper ever gains `transform`, `filter`, `opacity < 1`,
 * `isolation` or `will-change`, the -1 is trapped in that context and the mark
 * vanishes behind the wrapper's own background. Nothing does today.
 *
 * GREYSCALE, NOT A YELLOW GHOST
 * logo.png is the brass mascot mark and there is no SVG, so the colour cannot
 * be swapped for a token via `fill`. grayscale(1) turns it into tonal relief —
 * machined, like the comb — instead of a washed-out yellow logo. Without it a
 * 4% brass mark still reads as *colour* against the near-neutral canvas and
 * pulls the eye, which is the one thing a watermark must not do.
 *
 * CALIBRATION
 * `opacity` is the only dial. Same rule as the honeycomb (§A4): if a reviewer
 * notices the mark before the content, lower it and change nothing else. Size
 * and greyscale are not levers — enlarging past ~70vmin starts to fight the
 * card grid, and softening the greyscale reintroduces the colour problem.
 *
 * No animation, ever, so prefers-reduced-motion needs no branch — there is no
 * motion to reduce. Decorative: aria-hidden, and pointer-events none so it
 * never eats a click.
 */

// Chosen by eye against the real honeycomb at production size, the same way
// the comb itself was calibrated. 0.04 was the starting point and read a step
// too present; 0.03 is where the mark stops announcing itself.
export const WATERMARK_OPACITY = 0.03;

export function LogoWatermark({ opacity = WATERMARK_OPACITY }: { opacity?: number }) {
    return (
        <div
            aria-hidden="true"
            style={{
                position: "fixed",
                inset: 0,
                zIndex: -1,
                pointerEvents: "none",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                // Nothing here reserves layout or shifts: the element is fixed and
                // out of flow, and the image box is sized in viewport units before
                // the file loads, so there is no reflow when it arrives (zero CLS).
                overflow: "hidden",
                // Own compositor layer, same reasoning as HoneycombField: the
                // mark never changes, but grayscale(1) over a ~780px image is
                // not something to re-run on unrelated repaints.
                willChange: "transform",
            }}
        >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
                src="/logo/logo.png"
                alt=""
                aria-hidden="true"
                draggable={false}
                style={{
                    // vmin so the mark keeps its relationship to the shorter axis
                    // and never overflows a short viewport; capped so it does not
                    // balloon on ultrawide displays.
                    width: "min(70vmin, 780px)",
                    height: "min(70vmin, 780px)",
                    objectFit: "contain",
                    filter: "grayscale(1)",
                    opacity,
                    userSelect: "none",
                }}
            />
        </div>
    );
}
