/* eslint-disable */
// RESOLUTE CUSTOM COPY of Originkit's Magnetic Dock (magnetic-dock.tsx, kept unchanged beside it).
// Changes, all marked "Resolute:" below:
//   - the palette is Resolute's: warm smoked glass, a gold rim and active bar, cream icons, a gold badge
//   - `active` and `onSelect` let the app drive it, so a tap opens a page and the highlight follows the route
//   - `names` shows a small label under each icon, for touch screens where hover tips never appear
//   - `compact` drops the frame's reserved headroom and width, for a dock fixed to the bottom of the screen
// Delivered by Originkit · stack: vite · styling: css
// Delivered by Originkit · stack: framer
// Paste into a Framer code component. Property controls included.
import * as React from "react"
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react"
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion"
import type { MotionValue } from "framer-motion"

/**
 * Magnetic Dock: a bar of app icons that swell as the pointer nears them,
 * each one growing and lifting by its distance from the cursor on a spring,
 * with a label tip above the one you're on. Icons can carry a badge, and the
 * one you pick gets a bar underneath. Tab through it and the focused icon
 * swells too. Each icon is a built-in glyph, an uploaded image or pasted SVG
 * code.
 *
 * Style → Glass makes the bar a slab of liquid glass: the page behind it is
 * bent at the rim like light through a thick lens (Chromium; elsewhere it
 * frosts instead), a bevelled highlight runs round its edge, and a glint
 * slides along the rim under the pointer. The icon tiles are small glass
 * beads to match. Style → Solid gives an opaque bar and tiles. Transparent
 * drops the bar altogether, so the tiles float on the page.
 *
 * Based on Magnetic Dock from Componentry (componentry.dev) by Harsh Jadhav, MIT licensed.
 *
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight any
 * @framerIntrinsicWidth 1100
 * @framerIntrinsicHeight 600
 */

type Variant = "glass" | "solid"
type Glyph = "home" | "search" | "folder" | "mail" | "music" | "settings" | "trash"

interface DockItem {
    label: string
    icon: Glyph
    // Framer hands a ResponsiveImage as { src }, the originkit inspector as a plain URL.
    image?: { src?: string } | string
    svg?: string
    badge: number
}

interface MagneticDockProps {
    items: DockItem[]
    /** Colour behind the dock, filling the frame. */
    background?: string
    iconSize: number
    /** Bar height in px; icons sit centred in it at rest. Never shorter than the icons. */
    barHeight: number
    /** Space between the bar's edge and the icons on all four sides, in px. */
    padding: number
    /** Space between icons, in px. */
    gap: number
    maxScale: number
    distance: number
    showLabels: boolean
    /** Typeface, weight, size and spacing of the label tips. The badge count takes the face only. */
    font: React.CSSProperties
    /** Label tip text. */
    textColor: string
    /** Size of the whole dock, in % of its designed size. */
    scale: number
    variant: Variant
    transparent: boolean
    defaultActive: number
    style?: React.CSSProperties
    /** Resolute: the picked icon, 0-based, when the app drives it; -1 picks none */
    active?: number
    /** Resolute: called with the icon's index when it is picked */
    onSelect?: (index: number) => void
    /** Resolute: a small name under every icon (for touch screens) */
    names?: boolean
    /** Resolute: no reserved headroom or width, for a dock fixed to the screen edge */
    compact?: boolean
}

const GLYPHS: Record<Glyph, React.ReactNode> = {
    home: (
        <>
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
        </>
    ),
    search: (
        <>
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </>
    ),
    folder: <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />,
    mail: (
        <>
            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
            <polyline points="22,6 12,13 2,6" />
        </>
    ),
    music: (
        <>
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
        </>
    ),
    settings: (
        <>
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </>
    ),
    trash: (
        <>
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        </>
    ),
}
const GLYPH_NAMES = Object.keys(GLYPHS) as Glyph[]

const SAMPLE: DockItem[] = [
    { label: "Home", icon: "home", badge: 0 },
    { label: "Search", icon: "search", badge: 0 },
    { label: "Files", icon: "folder", badge: 0 },
    { label: "Mail", icon: "mail", badge: 3 },
    { label: "Music", icon: "music", badge: 0 },
    { label: "Settings", icon: "settings", badge: 0 },
]

// The dock's one look (the old dark theme): glass tints, tiles, icon and tip colours.
const C = {
              // Resolute: the gold palette
              glassTint: "rgba(20,16,10,0.62)",
              glassFilter: "saturate(1.4) brightness(0.85)",
              glassSheen: "linear-gradient(180deg, rgba(243,215,156,0.12) 0%, rgba(243,215,156,0.03) 42%, rgba(243,215,156,0) 58%, rgba(243,215,156,0.05) 100%)",
              glassBevel: "inset 0 10px 16px -12px rgba(243,215,156,0.22), inset 0 -10px 16px -12px rgba(243,215,156,0.1), inset 0 0 0 1px rgba(243,215,156,0.06)",
              glassRim: "linear-gradient(150deg, rgba(230,199,132,0.75) 0%, rgba(205,174,116,0.2) 28%, rgba(205,174,116,0.06) 55%, rgba(205,174,116,0.16) 80%, rgba(230,199,132,0.5) 100%)",
              glassShadow: "0 24px 48px -16px rgba(0,0,0,0.75), 0 6px 14px -6px rgba(0,0,0,0.5)",
              glint: "rgba(255,226,160,0.95)",
              glintFill: "rgba(243,215,156,0.1)",
              solid: "#14110c",
              solidLine: "#3a3020",
              solidShadow: "0 24px 48px -16px rgba(0,0,0,0.7), 0 6px 14px -6px rgba(0,0,0,0.45), inset 0 1px 0 rgba(243,215,156,0.08)",
              gTileFill: "linear-gradient(180deg, rgba(243,215,156,0.16) 0%, rgba(243,215,156,0.04) 100%)",
              gTileSheen: "radial-gradient(120% 70% at 30% 0%, rgba(255,236,196,0.28) 0%, rgba(255,236,196,0) 62%)",
              gTileRim: "linear-gradient(160deg, rgba(230,199,132,0.6) 0%, rgba(205,174,116,0.14) 38%, rgba(205,174,116,0.05) 65%, rgba(230,199,132,0.34) 100%)",
              gTileRimActive: "linear-gradient(160deg, #f3d79c 0%, rgba(230,199,132,0.55) 38%, rgba(205,174,116,0.3) 65%, rgba(243,215,156,0.85) 100%)",
              sTileFrom: "#2c2418",
              sTileTo: "#17130d",
              sTileLine: "#3e3322",
              sTileSheen: "linear-gradient(180deg, rgba(243,215,156,0.08) 0%, rgba(243,215,156,0) 50%)",
              activeLine: "rgba(230,199,132,0.7)",
              tileShadow: "0 4px 12px -2px rgba(0,0,0,0.4)",
              tileShadowHover: "0 12px 28px -6px rgba(0,0,0,0.6)",
              icon: "#f3e7cf",
              iconActive: "#f3d79c",
              iconShadow: "drop-shadow(0 1px 1.5px rgba(0,0,0,0.45))",
              tip: "rgba(24,20,13,0.88)",
              tipLine: "rgba(230,199,132,0.25)",
              dot: "#e6c784",
              dotGlow: "0 0 8px rgba(230,199,132,0.75)",
              badge: "linear-gradient(180deg, #f3d79c 0%, #c99a4e 100%)",
              badgeInk: "#1a140c",
              badgeRing: "#0b0a08",
              name: "rgba(243,231,207,0.62)",
              nameActive: "#e6c784",
              focus: "rgba(230,199,132,0.7)",
}

type Pal = typeof C

/**
 * A gradient drawn only as a ring `w` px wide just inside a rounded box: the
 * padding is the ring, and the mask cuts the content box out of it.
 */
function ringStyle(w: number, image: string, radius: number, inset = 0): React.CSSProperties {
    return {
        position: "absolute",
        inset,
        borderRadius: radius,
        padding: w,
        boxSizing: "border-box",
        background: image,
        pointerEvents: "none",
        WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
        WebkitMaskComposite: "xor",
        mask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
        maskComposite: "exclude",
    }
}

// Liquid glass lens. The page behind the bar is pushed through a displacement
// map that pulls each rim pixel from further inside, so shapes bend and bunch
// up toward the edge as they would through a thick slab with rounded sides.
const LENS_BAND = 22 // px from the edge over which the bend fades out
const LENS_SCALE = 44 // px of pull at the very edge, before the 0.5 centring
const LENS_BLUR = 5 // px of frost after the bend; enough to soften, not hide, the page
const FROST_BLUR = 16 // px of frost where the lens is unavailable
const TILE_FROST = "blur(10px) saturate(1.6)"

/**
 * One axis of the displacement map as an SVG image: red carries the x pull,
 * green the y pull, 128 is still. The pull eases in quadratically from the
 * band edge, so the bend has no visible crease where it starts.
 */
function lensMap(len: number, axis: "x" | "y") {
    const b = Math.min(0.5, LENS_BAND / Math.max(1, len))
    const col = (v: number) => {
        const k = Math.round(v * 255)
        return axis === "x" ? `rgb(${k},0,0)` : `rgb(0,${k},0)`
    }
    const steps = [0, 0.2, 0.4, 0.6, 0.8, 1]
    const lo = steps.map((t) => `<stop offset="${(t * b).toFixed(4)}" stop-color="${col(0.5 + 0.5 * (1 - t) ** 2)}"/>`)
    const hi = steps
        .slice()
        .reverse()
        .map((t) => `<stop offset="${(1 - t * b).toFixed(4)}" stop-color="${col(0.5 - 0.5 * (1 - t) ** 2)}"/>`)
    const dir = axis === "x" ? 'x2="1" y2="0"' : 'x2="0" y2="1"'
    // Rasterised at twice its length along the axis it moves: a small image stretched over the
    // bar steps the pull in blocks, and the page shows those steps as a staircase on every edge.
    const along = Math.ceil(Math.max(1, len) * 2)
    const [w, h] = axis === "x" ? [along, 4] : [4, along]
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 1 1" preserveAspectRatio="none"><linearGradient id="g" ${dir}>${lo.join("")}${hi.join("")}</linearGradient><rect width="1" height="1" fill="url(#g)"/></svg>`
    return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

// Pasted SVG is untrusted markup: these never render, and links may only point inside the icon.
const SVG_DROP = new Set(["script", "style", "foreignobject", "iframe", "object", "embed", "audio", "video", "set", "animate"])
const EXTERNAL_URL = /url\(\s*['"]?\s*(?!#)/i

/**
 * Pasted SVG code made safe to inline: parsed as XML (so nothing runs while parsing), scripts,
 * styles, event handlers and any href or url() that leaves the icon stripped, then sized to fill
 * its box. Null when it isn't an SVG.
 */
function cleanSvg(markup: string): string | null {
    if (typeof DOMParser === "undefined" || typeof XMLSerializer === "undefined") return null
    const doc = new DOMParser().parseFromString(markup.trim(), "image/svg+xml")
    const root = doc.documentElement
    if (!root || root.nodeName.toLowerCase() !== "svg" || doc.getElementsByTagName("parsererror").length) return null
    for (const el of Array.from(root.querySelectorAll("*"))) {
        if (SVG_DROP.has(el.nodeName.toLowerCase())) el.remove()
    }
    for (const el of [root, ...Array.from(root.querySelectorAll("*"))]) {
        for (const { name, value } of Array.from(el.attributes)) {
            const n = name.toLowerCase()
            const v = value.trim()
            const href = n === "href" || n.endsWith(":href")
            if (n.startsWith("on") || (href && !v.startsWith("#")) || /javascript:|data:/i.test(v) || EXTERNAL_URL.test(v)) el.removeAttribute(name)
        }
    }
    // Keep the drawing's own proportions, but let the box size it.
    const w = parseFloat(root.getAttribute("width") || "")
    const h = parseFloat(root.getAttribute("height") || "")
    if (!root.getAttribute("viewBox") && w > 0 && h > 0) root.setAttribute("viewBox", `0 0 ${w} ${h}`)
    root.setAttribute("width", "100%")
    root.setAttribute("height", "100%")
    root.setAttribute("aria-hidden", "true")
    root.setAttribute("focusable", "false")
    return new XMLSerializer().serializeToString(root)
}

/** Sanitised once in the browser, after mount, so server and client render the same first frame. */
function useCleanSvg(markup: string | undefined) {
    const [svg, setSvg] = useState<string | null>(null)
    useEffect(() => {
        setSvg(markup && markup.trim() ? cleanSvg(markup) : null)
    }, [markup])
    return svg
}

const SPRING = { damping: 20, stiffness: 300, mass: 0.5 }
const GAP = 8
const PAD = 12
const BAR_H = 52 + PAD * 2 + 2 // the original bar: 52px icons, 12px padding, 1px border
const LIFT = 10 // px of lift at full scale
const TIP_GAP = 10 // between the lifted icon and its label tip
const TIP_H = 32 // at the default 13px; a larger font grows the tip with it

// The original 13px / 500 tip text. Declared in full so the builder, which seeds
// every Font control with Inter, opens on the same face and weight.
const DEFAULT_FONT: React.CSSProperties = {
    fontFamily: "Inter",
    fontWeight: 500,
    fontSize: 13,
    letterSpacing: "0em",
    lineHeight: 1.2,
}
const DARK_TEXT = "#FFFFFF"

function tipHeight(font: React.CSSProperties) {
    const px = parseFloat(String(font.fontSize)) || 13
    return Math.max(TIP_H, Math.round(px * 1.2) + 16)
}
const BAR_R = 24
const TILE_R = 16

const css = `
.mdock-btn { outline: none; }
.mdock-btn:focus-visible .mdock-tile { box-shadow: 0 0 0 2px var(--mdock-focus) !important; }
`

/**
 * The widest the bar gets. Sweeps the pointer across the bar and settles the layout for each
 * position (icons grow by distance, the centred bar re-lays out, distances change), keeping the max.
 */
function widestBar(n: number, icon: number, maxScale: number, reach: number, gap: number, pad: number) {
    const frame = pad * 2 + 2
    const restW = n * icon + (n - 1) * gap + frame
    let widest = restW
    for (let px = -restW / 2; px <= restW / 2; px += 4) {
        let sizes = new Array(n).fill(icon)
        for (let pass = 0; pass < 24; pass++) {
            const w = sizes.reduce((a, b) => a + b, 0) + (n - 1) * gap
            let x = -w / 2
            sizes = sizes.map((s) => {
                const c = x + s / 2
                x += s + gap
                return icon * (1 + (maxScale - 1) * Math.max(0, 1 - Math.abs(px - c) / reach))
            })
        }
        widest = Math.max(widest, sizes.reduce((a, b) => a + b, 0) + (n - 1) * gap + frame)
    }
    // A little slack for spring settle and integer layout rounding, which can run a few % past the model.
    return Math.ceil(widest * 1.04) + 4
}

const TIP_R = 10 // tip corner radius
const ARROW = 6 // how far the pointer reaches below the tip
const ARROW_W = 6 // half the pointer's width where it leaves the tip

/**
 * The label tip and its pointer as one outline, so no seam runs between them. As two shapes
 * (a box and a turned square) the box's bottom edge crossed the pointer's root as a line, and
 * any overlap showed as a darker patch through the see-through glass.
 */
function tipPath(w: number, h: number) {
    const s = 0.5 // half the stroke, so the 1px edge sits inside the box
    const r = TIP_R
    const a = r - s
    const cx = w / 2
    return [
        `M ${r} ${s} H ${w - r} A ${a} ${a} 0 0 1 ${w - s} ${r} V ${h - r}`,
        `A ${a} ${a} 0 0 1 ${w - r} ${h - s} H ${cx + ARROW_W}`,
        // A slightly rounded point, so it reads as soft as the corners.
        `L ${cx + 1.2} ${h + ARROW - 1.4} Q ${cx} ${h + ARROW} ${cx - 1.2} ${h + ARROW - 1.4}`,
        `L ${cx - ARROW_W} ${h - s} H ${r} A ${a} ${a} 0 0 1 ${s} ${h - r} V ${r} A ${a} ${a} 0 0 1 ${r} ${s} Z`,
    ].join(" ")
}

interface TipProps {
    label: string
    reduce: boolean
    c: Pal
    type: React.CSSProperties
    textColor: string
}

function Tip({ label, reduce, c, type, textColor }: TipProps) {
    const ref = useRef<HTMLDivElement>(null)
    const [w, setW] = useState(0)
    const h = tipHeight(type)
    // Measured before paint, so the first frame already has the outline. offsetWidth is the
    // tip in its own px, which is what the path is drawn in, at any Scale.
    useLayoutEffect(() => {
        if (ref.current) setW(ref.current.offsetWidth)
    }, [label, h, type.fontFamily, type.fontWeight, type.fontSize, type.letterSpacing])
    const d = w ? tipPath(w, h) : ""
    return (
        <motion.div
            ref={ref}
            aria-hidden
            initial={reduce ? false : { opacity: 0, y: 8, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.9 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            style={{
                position: "absolute",
                // The box takes in the pointer, so the frost reaches its point too.
                bottom: `calc(100% + ${TIP_GAP - ARROW}px)`,
                left: "50%",
                x: "-50%",
                originY: 1,
                height: h + ARROW,
                padding: `0 13px ${ARROW}px`,
                boxSizing: "border-box",
                display: "flex",
                alignItems: "center",
                ...type,
                color: textColor,
                whiteSpace: "nowrap",
                clipPath: d ? `path("${d}")` : undefined,
                visibility: d ? "visible" : "hidden",
                backdropFilter: "blur(12px) saturate(1.8)",
                WebkitBackdropFilter: "blur(12px) saturate(1.8)",
                pointerEvents: "none",
                zIndex: 50,
            }}
        >
            {d && (
                <svg width={w} height={h + ARROW} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }} aria-hidden>
                    <path d={d} fill={c.tip} stroke={c.tipLine} strokeWidth={1} />
                </svg>
            )}
            <span style={{ position: "relative" }}>{label}</span>
        </motion.div>
    )
}

interface ItemProps {
    item: DockItem
    pointer: MotionValue<number>
    iconSize: number
    maxScale: number
    distance: number
    showLabels: boolean
    active: boolean
    reduce: boolean
    glass: boolean
    c: Pal
    type: React.CSSProperties
    textColor: string
    onSelect: () => void
    names?: boolean
}

function Item({ item, pointer, iconSize, maxScale, distance, showLabels, active, reduce, glass, c, type, textColor, onSelect, names = false }: ItemProps) {
    const ref = useRef<HTMLButtonElement>(null)
    const [hovered, setHovered] = useState(false)
    // Only keyboard focus shows the tip: a mouse click focuses the button too, and that focus
    // outlives the pointer, which left the tip stuck up after a click.
    const [focused, setFocused] = useState(false)
    // A click puts the tip away until the pointer leaves and comes back.
    const [dismissed, setDismissed] = useState(false)
    const customSvg = useCleanSvg(item.svg)
    const imageSrc = typeof item.image === "string" ? item.image : item.image?.src

    const offset = useTransform(pointer, (x) => {
        const el = ref.current
        if (!el || !Number.isFinite(x)) return distance + 1
        const r = el.getBoundingClientRect()
        // Measure in the dock's own px, so Reach means the same however the block is scaled.
        const k = el.offsetWidth ? r.width / el.offsetWidth : 1
        return (x - (r.left + r.width / 2)) / k
    })
    const scale = useSpring(useTransform(offset, [-distance, 0, distance], [1, maxScale, 1]), SPRING)
    const size = useTransform(scale, (s) => s * iconSize)
    const y = useSpring(useTransform(scale, (s) => (s - 1) * -LIFT), SPRING)

    const showTip = showLabels && ((hovered && !dismissed) || focused)
    const badge = item.badge > 99 ? "99+" : item.badge

    return (
        <motion.button
            ref={ref}
            type="button"
            className="mdock-btn"
            aria-label={item.badge > 0 ? `${item.label}, ${item.badge} new` : item.label}
            aria-current={active ? "page" : undefined}
            onClick={(e) => {
                // detail is 0 for Enter / Space, which keep the keyboard tip up.
                if (e.detail > 0) {
                    setDismissed(true)
                    setFocused(false)
                }
                onSelect()
            }}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => {
                setHovered(false)
                setDismissed(false)
            }}
            onFocus={(e) => {
                let keyboard = true
                try {
                    keyboard = e.currentTarget.matches(":focus-visible")
                } catch {}
                setFocused(keyboard)
                const el = ref.current
                if (el && !reduce) {
                    const r = el.getBoundingClientRect()
                    pointer.set(r.left + r.width / 2)
                }
            }}
            onBlur={() => setFocused(false)}
            whileTap={reduce ? undefined : { scale: 0.9 }}
            style={{
                position: "relative",
                flexShrink: 0,
                width: reduce ? iconSize : size,
                height: reduce ? iconSize : size,
                y: reduce ? 0 : y,
                padding: 0,
                border: 0,
                borderRadius: TILE_R,
                background: "transparent",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
            }}
        >
            <div
                className="mdock-tile"
                style={{
                    position: "relative",
                    width: "100%",
                    height: "100%",
                    boxSizing: "border-box",
                    borderRadius: TILE_R,
                    overflow: "hidden",
                    // Solid: the active tile's edge steps up a shade, so it reads even when the
                    // pointer is elsewhere. Glass draws its edge as a lit rim instead (below).
                    border: glass ? undefined : `1px solid ${active ? c.activeLine : c.sTileLine}`,
                    background: glass ? c.gTileFill : `linear-gradient(to bottom, ${c.sTileFrom}, ${c.sTileTo})`,
                    // Glass tiles frost what is behind them too, so the icon reads over a busy page
                    // when the bar is off and while a tile is lifted clear of the bar.
                    backdropFilter: glass ? TILE_FROST : undefined,
                    WebkitBackdropFilter: glass ? TILE_FROST : undefined,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: active ? c.iconActive : c.icon, // Resolute: the open page's icon is gold
                    boxShadow: hovered ? c.tileShadowHover : c.tileShadow,
                    transition: "box-shadow .2s, border-color .2s",
                }}
            >
                {/* Crown light first, so the icon sits on top of it. */}
                <div
                    style={{
                        position: "absolute",
                        inset: 0,
                        pointerEvents: "none",
                        background: glass ? c.gTileSheen : c.sTileSheen,
                        opacity: hovered ? 1 : 0.75,
                        transition: "opacity .2s",
                    }}
                />
                {/* 24-unit icons at 50% read optically even with the tile's 1px border. Custom icons
                    take the same box; pasted SVG drawn in currentColor takes the icon colour. */}
                {customSvg ? (
                    <span
                        aria-hidden
                        style={{ position: "relative", width: "50%", height: "50%", display: "flex", pointerEvents: "none", filter: c.iconShadow }}
                        dangerouslySetInnerHTML={{ __html: customSvg }}
                    />
                ) : imageSrc ? (
                    <img
                        src={imageSrc}
                        alt=""
                        draggable={false}
                        style={{ position: "relative", width: "50%", height: "50%", objectFit: "contain", display: "block", pointerEvents: "none" }}
                    />
                ) : (
                    <svg
                        viewBox="0 0 24 24"
                        width="50%"
                        height="50%"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden
                        style={{ position: "relative", filter: c.iconShadow }}
                    >
                        {GLYPHS[item.icon] ?? GLYPHS.home}
                    </svg>
                )}
                {glass && <div style={ringStyle(1, active ? c.gTileRimActive : c.gTileRim, TILE_R)} />}
            </div>

            <AnimatePresence initial={false}>
                {item.badge > 0 && (
                    <motion.div
                        key="badge"
                        initial={reduce ? false : { scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={reduce ? { opacity: 0 } : { scale: 0, opacity: 0 }}
                        style={{
                            position: "absolute",
                            top: -4,
                            right: -4,
                            minWidth: 20,
                            height: 20,
                            padding: "0 5px",
                            boxSizing: "border-box",
                            borderRadius: 10,
                            border: `2px solid ${c.badgeRing}`,
                            background: c.badge, // Resolute: gold badge
                            color: c.badgeInk,
                            fontFamily: type.fontFamily,
                            fontSize: 11,
                            fontWeight: 600,
                            lineHeight: 1,
                            fontVariantNumeric: "tabular-nums",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            pointerEvents: "none",
                        }}
                    >
                        {badge}
                    </motion.div>
                )}
            </AnimatePresence>

            <AnimatePresence initial={false}>
                {/* A short bar under the active icon, sized to the icon so it holds up on big docks. */}
                {active && !names && (
                    <motion.div
                        key="dot"
                        initial={reduce ? false : { scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={reduce ? { opacity: 0 } : { scale: 0, opacity: 0 }}
                        style={{
                            position: "absolute",
                            bottom: -8,
                            left: "50%",
                            x: "-50%",
                            width: Math.round(iconSize * 0.3),
                            height: 4,
                            borderRadius: 2,
                            background: c.dot,
                            boxShadow: c.dotGlow,
                            pointerEvents: "none",
                        }}
                    />
                )}
            </AnimatePresence>

            {/* Resolute: a small name under the icon, for touch screens where tips never show */}
            {names && (
                <span
                    aria-hidden
                    style={{
                        position: "absolute",
                        top: "calc(100% + 5px)",
                        left: "50%",
                        transform: "translateX(-50%)",
                        fontFamily: type.fontFamily,
                        fontSize: 10.5,
                        fontWeight: active ? 700 : 600,
                        letterSpacing: "0.01em",
                        lineHeight: 1,
                        whiteSpace: "nowrap",
                        color: active ? c.nameActive : c.name,
                        pointerEvents: "none",
                        transition: "color .2s",
                    }}
                >
                    {item.label}
                </span>
            )}

            <AnimatePresence initial={false}>
                {showTip && !names && <Tip key="tip" label={item.label} reduce={reduce} c={c} type={type} textColor={textColor} />}
            </AnimatePresence>

            <motion.div
                animate={{ boxShadow: hovered ? "0 0 30px rgba(230,199,132,0.18)" : "0 0 0px rgba(230,199,132,0)" }}
                transition={{ duration: 0.3 }}
                style={{ position: "absolute", inset: 0, borderRadius: TILE_R, pointerEvents: "none" }}
            />
        </motion.button>
    )
}

export default function ResoluteDock(props: MagneticDockProps) {
    const { items, background = "transparent", iconSize, barHeight = BAR_H, padding = PAD, gap = GAP, maxScale, distance, showLabels, font, textColor, scale = 100, variant, transparent, defaultActive, style } = props
    const list = items && items.length ? items : SAMPLE
    const c = C
    const type: React.CSSProperties = { ...DEFAULT_FONT, ...font }
    type.fontFamily = `${type.fontFamily || "Inter"}, system-ui, sans-serif`
    const ink = textColor || DARK_TEXT
    const zoom = Math.max(0.1, (scale || 100) / 100)
    const reduce = useReducedMotion() ?? false
    const pointer = useMotionValue(Infinity)
    const n = list.length
    // "Active" counts from 1; 0 starts with nothing picked, and anything past the end picks the last icon.
    const initial = Math.min(Math.max(0, Math.round(defaultActive || 0)), n) - 1
    const [ownActive, setActive] = useState(initial)
    // Resolute: the app's `active` wins when given
    const active = typeof props.active === "number" ? props.active : ownActive
    const names = !!props.names
    const compact = !!props.compact

    // Follow "Active" when it (or the item count) changes, so an edit shows up straight away.
    useEffect(() => setActive(initial), [initial, n])

    // Room above the bar for a fully grown, lifted icon and its label tip, so nothing clips.
    // Kept whether Labels is on or off, so switching it never moves the bar in its frame.
    const headroom = Math.ceil(iconSize * (maxScale - 1) + LIFT * (maxScale - 1) + TIP_GAP + tipHeight(type)) + 8

    // Reserve the widest the bar gets (pointer on any icon, neighbours swelling by distance), so
    // the block's footprint never changes while you use it and nothing around it reflows.
    const reserveW = useMemo(() => widestBar(list.length, iconSize, maxScale, distance, gap, padding), [list.length, iconSize, maxScale, distance, gap, padding])

    // Style used to hold "transparent" as a third option; a saved instance still gets glass tiles
    // with no bar, which is what it showed before.
    const legacyClear = (variant as string) === "transparent"
    const bar = !(transparent || legacyClear)
    const glass = variant !== "solid"
    const glassBar = bar && glass

    // The lens needs an SVG filter in backdrop-filter, which only Chromium draws (Safari and
    // Firefox drop the whole declaration). Decided after mount, so the first paint matches the server.
    const [lens, setLens] = useState(false)
    useEffect(() => {
        setLens(/Chrome\/\d/.test(navigator.userAgent))
    }, [])

    const fid = "mdock-lens-" + useId().replace(/[^a-zA-Z0-9_-]/g, "")
    const restW = n * iconSize + (n - 1) * gap + padding * 2 + 2
    // Padding is kept on all four sides, so the bar is never shorter than icons + padding + 1px
    // border; any extra Bar Height is split evenly above and below the icons.
    const barH = Math.max(barHeight, iconSize + padding * 2 + 2)
    const padY = (barH - 2 - iconSize) / 2
    const mapX = useMemo(() => lensMap(restW, "x"), [restW])
    const mapY = useMemo(() => lensMap(barH, "y"), [barH])
    const barRef = useRef<HTMLDivElement>(null)
    const mapXRef = useRef<SVGFEImageElement>(null)
    const mapYRef = useRef<SVGFEImageElement>(null)

    // The bar widens as icons swell; stretch the maps to it so the bend stays on the rim.
    // Written straight to the filter, so a swell never re-renders the dock.
    useEffect(() => {
        const el = barRef.current
        if (!glassBar || !lens || !el || typeof ResizeObserver === "undefined") return
        const ro = new ResizeObserver(() => {
            const w = String(el.offsetWidth)
            const h = String(el.offsetHeight)
            for (const m of [mapXRef.current, mapYRef.current]) {
                if (!m) continue
                m.setAttribute("width", w)
                m.setAttribute("height", h)
            }
        })
        ro.observe(el)
        return () => ro.disconnect()
    }, [glassBar, lens])

    const backdrop = lens ? `url(#${fid}) blur(${LENS_BLUR}px) ${c.glassFilter}` : `blur(${FROST_BLUR}px) ${c.glassFilter}`
    const fill = (z: React.CSSProperties): React.CSSProperties => ({ position: "absolute", inset: -1, borderRadius: BAR_R, pointerEvents: "none", ...z })

    return (
        // The frame: fills it edge to edge with the Background and centres the dock in it.
        <div style={{ width: "100%", height: compact ? "auto" : "100%", ...style, display: "flex", alignItems: "center", justifyContent: "center", background }}>
        <div
            style={{
                width: "100%",
                minWidth: reduce || compact ? undefined : reserveW, // Resolute: compact reserves nothing
                display: "flex",
                justifyContent: "center",
                // The bar sits dead centre: the room kept above it for swelling icons and their
                // tips is matched below, and a frame taller than that centres it too.
                alignItems: "center",
                boxSizing: "border-box",
                padding: compact ? 0 : `${headroom}px 0`,
                // zoom, not transform: the layout box (headroom and reserved width included)
                // grows with it, so an auto-sized frame fits the scaled dock.
                zoom,
                ["--mdock-focus" as string]: c.focus,
            }}
        >
            <style>{css}</style>
            {glassBar && lens && (
                <svg aria-hidden width="0" height="0" style={{ position: "absolute", width: 0, height: 0, overflow: "hidden" }}>
                    <filter id={fid} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
                        <feImage ref={mapXRef} href={mapX} x="0" y="0" width={restW} height={barH} preserveAspectRatio="none" result="mx" />
                        <feImage ref={mapYRef} href={mapY} x="0" y="0" width={restW} height={barH} preserveAspectRatio="none" result="my" />
                        <feComposite in="mx" in2="my" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="map" />
                        <feDisplacementMap in="SourceGraphic" in2="map" scale={LENS_SCALE} xChannelSelector="R" yChannelSelector="G" />
                    </filter>
                </svg>
            )}
            <div
                ref={barRef}
                role="toolbar"
                aria-label="Dock"
                onPointerMove={
                    reduce
                        ? undefined
                        : (e) => {
                              pointer.set(e.clientX)
                              // Where the glint sits along the rim, as a share of the bar as drawn.
                              const el = e.currentTarget
                              const r = el.getBoundingClientRect()
                              el.style.setProperty("--mdock-gx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(2)}%`)
                              el.style.setProperty("--mdock-glint", "1")
                          }
                }
                onPointerLeave={(e) => {
                    pointer.set(Infinity)
                    e.currentTarget.style.setProperty("--mdock-glint", "0")
                }}
                onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && pointer.set(Infinity)}
                onKeyDown={(e) => {
                    const dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0
                    if (!dir) return
                    const btns = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("button"))
                    const i = btns.indexOf(document.activeElement as HTMLButtonElement)
                    btns[(i + dir + btns.length) % btns.length]?.focus()
                    e.preventDefault()
                }}
                style={{
                    position: "relative",
                    display: "inline-flex",
                    alignItems: "flex-end",
                    gap,
                    padding: `${padY}px ${padding}px ${padY + (names ? 14 : 0)}px`, // Resolute: room for the names
                    // Fixed bar height: icons swell up out of the bar instead of stretching it,
                    // so the block never changes size under the pointer.
                    height: barH + (names ? 14 : 0),
                    boxSizing: "border-box",
                    borderRadius: BAR_R,
                    background: bar && !glass ? c.solid : "transparent",
                    border: `1px solid ${bar && !glass ? c.solidLine : "transparent"}`,
                    boxShadow: !bar ? "none" : glass ? c.glassShadow : c.solidShadow,
                    touchAction: "pan-y",
                }}
            >
                {glassBar && (
                    <>
                        {/* The slab: bent, frosted page under a tint. Its own layer, so the bar is not
                            a backdrop root and the label tips above it still see the page. */}
                        <div
                            style={fill({
                                background: c.glassTint,
                                backdropFilter: backdrop,
                                WebkitBackdropFilter: `blur(${FROST_BLUR}px) ${c.glassFilter}`,
                            })}
                        />
                        {/* Thickness: light caught along the inside of the top and bottom faces. */}
                        <div style={fill({ background: c.glassSheen, boxShadow: c.glassBevel })} />
                        {/* The bevel: brightest at the top left, picked up again at the lower right. */}
                        <div style={ringStyle(1.5, c.glassRim, BAR_R, -1)} />
                        {/* A glint that runs along the rim under the pointer, and a faint pool of it inside. */}
                        <div
                            style={{
                                ...fill({
                                    background: `radial-gradient(180px 120% at var(--mdock-gx, 50%) 0%, ${c.glintFill}, transparent 70%)`,
                                }),
                                opacity: "var(--mdock-glint, 0)" as unknown as number,
                                transition: "opacity .35s",
                            }}
                        />
                        <div
                            style={{
                                ...ringStyle(1.5, `radial-gradient(110px 140% at var(--mdock-gx, 50%) 50%, ${c.glint}, transparent 70%)`, BAR_R, -1),
                                opacity: "var(--mdock-glint, 0)" as unknown as number,
                                transition: "opacity .35s",
                            }}
                        />
                    </>
                )}
                {list.map((item, i) => (
                    <Item
                        key={i}
                        item={item}
                        pointer={pointer}
                        iconSize={iconSize}
                        maxScale={maxScale}
                        distance={distance}
                        showLabels={showLabels}
                        type={type}
                        textColor={ink}
                        active={active === i}
                        reduce={reduce}
                        glass={glass}
                        c={c}
                        names={names}
                        onSelect={() => {
                            setActive(i)
                            props.onSelect?.(i)
                        }}
                    />
                ))}
            </div>
        </div>
        </div>
    )
}

ResoluteDock.defaultProps = {
    items: SAMPLE,
    background: "transparent",
    iconSize: 52,
    barHeight: BAR_H,
    padding: PAD,
    gap: GAP,
    maxScale: 1.5,
    distance: 150,
    showLabels: true,
    font: DEFAULT_FONT,
    textColor: DARK_TEXT,
    scale: 100,
    variant: "glass",
    transparent: false,
    defaultActive: 1,
}

// Control order arranged in the builder.

