/* eslint-disable */
// Delivered by Originkit · stack: vite · styling: css
const RenderTarget = {
  current: () => "preview",
  hasRestrictions: () => false,
  canvas: "canvas",
  export: "export",
  preview: "preview",
  thumbnail: "thumbnail",
};

// Delivered by Originkit · stack: framer
// Paste into a Framer code component. Property controls included.
import * as React from "react"
import { useEffect, useRef, useState, useLayoutEffect } from "react"
/**
 * Holo Card Dispenser
 * A single image card finished in brushed holographic metal. A WebGL shader
 * lays a rainbow foil band, a streak of specular light and glitter facets over
 * the image; all of it follows the pointer as the card tilts, and pressing the
 * card sends a bright pass of foil across it.
 *
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight any
 * @framerIntrinsicWidth 560
 * @framerIntrinsicHeight 400
 */

/** Tuning values. Stripped at publish; the tuned values are baked in here. */
const ADVANCED_DEFAULTS = {
    tiltMax: 10,
    follow: 6,
    glitter: 35,
    glitterSize: 3,
    sweepMs: 900,
    cardLight: "#D8D2CA",
    cardMid: "#B0ACD7",
    cardDark: "#9B97B1",
    cardRadius: 15,
    shadowOpacity: 55,
    grain: 0,
    vignette: 0,
    hover: 100,
}

// ── moved controls (builder) ──
/**
 * Controls moved in the builder: into Advanced, out of it, or into groups of
 * their own. The code reads each one where it was first written, so the props
 * are put back in that shape before anything reads them.
 */
const MOVED_CONTROLS: { into: Record<string, string>; out: Record<string, string> } = {"into":{},"out":{"hover":"advanced"}}
const GROUP_FALLBACKS: Record<string, any> = { advanced: ADVANCED_DEFAULTS }
function withMovedControls(props: any): any {
    const out = { ...props }
    for (const [k, g] of Object.entries(MOVED_CONTROLS.into)) out[k] = props?.[g]?.[k] ?? GROUP_FALLBACKS[g]?.[k]
    for (const [k, g] of Object.entries(MOVED_CONTROLS.out)) {
        if (out[k] !== undefined) out[g] = { ...(out[g] ?? {}), [k]: out[k] }
    }
    return out
}
// ── /moved controls ──


/** The Image control's default, also used when no image prop is passed (outside Framer). */
const DEFAULT_IMAGE = {"src":"https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80","alt":"Abstract waves in violet, orange and cyan"}

// ── Design stage, everything below in design px: the card plus room to tilt and cast its shadow ──
const STAGE_W = 480
const STAGE_H = 340
const CARD_W = 392
const CARD_H = 250
const CARD_X = (STAGE_W - CARD_W) / 2
const CARD_Y = (STAGE_H - CARD_H) / 2

const GRAIN_URI = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")`

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

function hexRgb(hex: string, fallback: [number, number, number]): [number, number, number] {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex ?? "").trim())
    if (!m) return fallback
    const n = parseInt(m[1], 16)
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

/* ---- Foil shader -------------------------------------------------------- */
const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
    vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
    gl_Position = vec4(aPos, 0.0, 1.0);
}`

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uTex;
uniform float uHasTex;
uniform vec2 uCover;
uniform vec2 uShift;
uniform vec2 uRes;
uniform vec2 uBuf;
uniform vec2 uOrigin;
uniform vec2 uPx;
uniform mat3 uRot;
uniform float uDip;
uniform float uRadius;
uniform vec2 uLight;
uniform vec2 uTilt;
uniform float uTime;
uniform float uFoil;
uniform float uMetal;
uniform float uGlitter;
uniform float uGlitterSize;
uniform float uSweep;
uniform vec3 uBaseA;
uniform vec3 uBaseB;
uniform vec3 uBaseC;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec3 spectrum(float t) { return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); }

// Stage point (design px) -> point on the tilted card, design px from its centre. This is
// CSS perspective(1000px) rotateX rotateY scale() about the card's centre, run backwards:
// tilting in the shader samples the image once, at screen resolution, instead of having
// the browser resample a flat canvas through a 3D transform (which blurred it).
vec2 toCard(vec2 sp) {
    vec2 q = sp - vec2(${STAGE_W / 2}.0, ${STAGE_H / 2}.0);
    vec3 n = uRot[2];
    float t = n.z * 1000.0 / (n.z * 1000.0 - n.x * q.x - n.y * q.y);
    return (vec3(q * t, 1000.0 - 1000.0 * t) * uRot).xy / uDip;
}
float cardDist(vec2 lp) {
    vec2 b = abs(lp) - vec2(${CARD_W / 2}.0, ${CARD_H / 2}.0) + uRadius;
    return length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - uRadius;
}

void main() {
    vec2 sp = uOrigin + vec2(gl_FragCoord.x, uBuf.y - gl_FragCoord.y) * uPx;
    vec2 lp = toCard(sp);
    // Edge distance in screen px, so the rounded edge gets one even pixel of anti-aliasing
    // all the way round, at any tilt and any scale
    float cd = cardDist(lp);
    float ddx = cardDist(toCard(sp + vec2(uPx.x, 0.0))) - cd;
    float ddy = cardDist(toCard(sp + vec2(0.0, uPx.y))) - cd;
    float ds = cd / max(1e-5, length(vec2(ddx, ddy)));
    float cover = clamp(0.5 - ds, 0.0, 1.0);

    vec2 uv = lp / vec2(${CARD_W}.0, ${CARD_H}.0) + 0.5;
    vec2 p = uv * uRes;

    // The print: the image, or a plain metal gradient while it loads or when there is none
    vec3 img;
    float g = uv.x * 0.7 + uv.y * 0.3;
    // slight negative LOD bias keeps the mipmapped photo crisp when the card is drawn small
    if (uHasTex > 0.5) img = texture2D(uTex, (uv - 0.5) * uCover + 0.5 + uShift, -0.5).rgb;
    else img = g < 0.5 ? mix(uBaseA, uBaseB, g * 2.0) : mix(uBaseB, uBaseC, g * 2.0 - 1.0);
    float lum = dot(img, vec3(0.299, 0.587, 0.114));

    // Brushed grain: fine streaks running the length of the card
    float brush = noise(vec2(p.x * 0.012, p.y * 0.9)) * 0.65 + noise(vec2(p.x * 0.05, p.y * 2.3)) * 0.35;

    // Metal: pull the print toward a cool chrome and let the grain show through
    vec3 chrome = vec3(lum) * vec3(0.93, 0.96, 1.02);
    vec3 col = mix(img, chrome * 1.08, uMetal * 0.45);
    col *= 1.0 + (brush - 0.5) * 0.22 * uMetal;

    // Holographic band: a rainbow that slides across as the light moves
    vec2 dir = normalize(vec2(0.82, 0.57));
    float along = dot(uv - 0.5, dir) - (uLight.x - 0.5) * 0.9 - (uLight.y - 0.5) * 0.45;
    float band = exp(-along * along * 9.0);
    float hue = along * 2.2 + lum * 0.45 + (noise(uv * vec2(4.0, 9.0)) - 0.5) * 0.3 + uTime * 0.02;
    // fine diffraction grating ripples the hue, the way pressed foil splits light
    hue += sin(dot(p, vec2(0.11, 0.07)) + uLight.x * 6.0) * 0.08 * band;
    vec3 rainbow = spectrum(hue);
    float holo = uFoil * (0.18 + 0.82 * band) * (0.45 + 0.55 * lum);
    col = 1.0 - (1.0 - col) * (1.0 - rainbow * holo * 0.75);
    col = mix(col, col * (0.6 + rainbow * 0.8), holo * 0.35);

    // Specular: a horizontal streak of light under the pointer, broken up by the grain
    vec2 d = (uv - uLight) * vec2(uRes.x / uRes.y, 1.0);
    float spec = exp(-(d.x * d.x * 1.6 + d.y * d.y * 26.0));
    col = 1.0 - (1.0 - col) * (1.0 - spec * (0.65 + 0.7 * brush) * uMetal * 0.5);

    // Glitter: tiny facets, each catching the light at its own angle
    vec2 gp = p / max(1.0, uGlitterSize);
    vec2 cell = floor(gp);
    float r = hash(cell);
    float facet = hash(cell + 17.31) * 6.28318;
    float catchLight = cos(facet - (uTilt.x * 2.6 + uTilt.y * 1.9 + uTime * 0.15));
    float dot2 = smoothstep(0.5, 0.1, length(fract(gp) - 0.5));
    float sparkle = pow(max(0.0, catchLight), 80.0) * step(0.86, r) * dot2;
    col += sparkle * uGlitter * (0.25 + band) * mix(vec3(1.0), spectrum(r * 3.0), 0.5);

    // Press: one bright pass of foil across the card
    if (uSweep > 0.0 && uSweep < 1.0) {
        float sp = (uv.x + uv.y * 0.35) - mix(-0.4, 1.75, uSweep);
        col += exp(-sp * sp * 90.0) * (0.2 + 0.45 * spectrum(uv.x * 1.5 + uSweep));
    }

    // Slight falloff toward the edges
    vec2 e = abs(uv - 0.5) * 2.0;
    col *= 1.0 - 0.12 * pow(max(e.x, e.y), 6.0);

    // Rim: one even hairline all the way round (1 design px, never thinner than a pixel)
    float rimPx = max(1.0, 1.0 / uPx.x);
    col = mix(col, vec3(1.0), 0.35 * clamp(ds + rimPx + 0.5, 0.0, 1.0));

    gl_FragColor = vec4(clamp(col, 0.0, 1.0) * cover, cover);
}`

type FoilUniforms = {
    w: number
    h: number
    bw: number
    bh: number
    origin: [number, number]
    px: [number, number]
    rot: Float32Array
    dip: number
    radius: number
    hasTex: boolean
    cover: [number, number]
    shift: [number, number]
    light: [number, number]
    tilt: [number, number]
    time: number
    foil: number
    metal: number
    glitter: number
    glitterSize: number
    sweep: number
    base: [number, number, number][]
}

function createFoil(canvas: HTMLCanvasElement) {
    const opts = { antialias: false, premultipliedAlpha: true, powerPreference: "low-power" as const }
    // WebGL2 where it exists: it mipmaps any image size, so a large photo drawn small stays clean
    const gl = (canvas.getContext("webgl2", opts) || canvas.getContext("webgl", opts)) as WebGLRenderingContext | null
    if (!gl) return null
    const mips = typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext
    const compile = (type: number, src: string) => {
        const sh = gl.createShader(type)
        if (!sh) return null
        gl.shaderSource(sh, src)
        gl.compileShader(sh)
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
            gl.deleteShader(sh)
            return null
        }
        return sh
    }
    const vs = compile(gl.VERTEX_SHADER, VERT)
    const fs = compile(gl.FRAGMENT_SHADER, FRAG)
    const prog = gl.createProgram()
    if (!vs || !fs || !prog) return null
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null
    gl.useProgram(prog)

    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const aPos = gl.getAttribLocation(prog, "aPos")
    gl.enableVertexAttribArray(aPos)
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)

    const tex = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0]))

    const locs: Record<string, WebGLUniformLocation | null> = {}
    const loc = (n: string) => (n in locs ? locs[n] : (locs[n] = gl.getUniformLocation(prog, n)))
    gl.uniform1i(loc("uTex"), 0)

    return {
        lost: () => gl.isContextLost(),
        // False when the browser refuses the pixels (an image served without CORS)
        setImage(img: HTMLImageElement) {
            try {
                gl.bindTexture(gl.TEXTURE_2D, tex)
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img)
                if (mips) {
                    gl.generateMipmap(gl.TEXTURE_2D)
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
                }
                return gl.getError() === gl.NO_ERROR
            } catch {
                return false
            }
        },
        draw(U: FoilUniforms) {
            gl.viewport(0, 0, U.bw, U.bh)
            gl.uniform2f(loc("uBuf"), U.bw, U.bh)
            gl.uniform2f(loc("uOrigin"), U.origin[0], U.origin[1])
            gl.uniform2f(loc("uPx"), U.px[0], U.px[1])
            gl.uniformMatrix3fv(loc("uRot"), false, U.rot)
            gl.uniform1f(loc("uDip"), U.dip)
            gl.uniform1f(loc("uRadius"), U.radius)
            gl.uniform1f(loc("uHasTex"), U.hasTex ? 1 : 0)
            gl.uniform2f(loc("uCover"), U.cover[0], U.cover[1])
            gl.uniform2f(loc("uShift"), U.shift[0], U.shift[1])
            gl.uniform2f(loc("uRes"), U.w, U.h)
            gl.uniform2f(loc("uLight"), U.light[0], U.light[1])
            gl.uniform2f(loc("uTilt"), U.tilt[0], U.tilt[1])
            gl.uniform1f(loc("uTime"), U.time)
            gl.uniform1f(loc("uFoil"), U.foil)
            gl.uniform1f(loc("uMetal"), U.metal)
            gl.uniform1f(loc("uGlitter"), U.glitter)
            gl.uniform1f(loc("uGlitterSize"), U.glitterSize)
            gl.uniform1f(loc("uSweep"), U.sweep)
            gl.uniform3fv(loc("uBaseA"), U.base[0])
            gl.uniform3fv(loc("uBaseB"), U.base[1])
            gl.uniform3fv(loc("uBaseC"), U.base[2])
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
        },
        dispose() {
            gl.deleteTexture(tex)
            gl.deleteBuffer(buf)
            gl.deleteProgram(prog)
            gl.deleteShader(vs)
            gl.deleteShader(fs)
        },
    }
}
/* ---- end Foil shader ---------------------------------------------------- */

type View = { w: number; h: number; vx: number; vy: number; vw: number; vh: number }

// The part of the root that is actually visible: when the root is held at its
// stage-size floor inside a smaller parent, fit the stage to the parent's box.
function measureView(el: HTMLElement): View {
    const w = el.offsetWidth || STAGE_W
    const h = el.offsetHeight || STAGE_H
    const view = { w, h, vx: 0, vy: 0, vw: w, vh: h }
    const par = el.parentElement
    if (par && par.offsetWidth > 0 && par.offsetHeight > 0 && (par.offsetWidth < w - 1 || par.offsetHeight < h - 1)) {
        let ox = el.offsetLeft
        let oy = el.offsetTop
        if (el.offsetParent !== par) {
            ox = el.offsetLeft - par.offsetLeft
            oy = el.offsetTop - par.offsetTop
        }
        const x0 = Math.max(0, -ox)
        const y0 = Math.max(0, -oy)
        const x1 = Math.min(w, par.offsetWidth - ox)
        const y1 = Math.min(h, par.offsetHeight - oy)
        if (x1 - x0 > 10 && y1 - y0 > 10) {
            view.vx = x0
            view.vy = y0
            view.vw = x1 - x0
            view.vh = y1 - y0
        }
    }
    return view
}

// 100% is the largest the stage (card plus its tilt and shadow room) fits the visible frame
const fitScale = (v: View, sc: number) => Math.min(v.vw / STAGE_W, v.vh / STAGE_H) * (clamp(sc, 10, 100) / 100)

// The foil canvas covers the stage on whole CSS pixels of the root, not inside the scaled
// stage, so the browser never resamples it at a fractional offset. ox/oy: design px
// between the stage's exact corner and the snapped one.
function canvasBox(v: View, s: number) {
    const L = v.vx + v.vw / 2 - (STAGE_W * s) / 2
    const T = v.vy + v.vh / 2 - (STAGE_H * s) / 2
    const left = Math.round(L)
    const top = Math.round(T)
    return { left, top, w: Math.max(1, Math.round(STAGE_W * s)), h: Math.max(1, Math.round(STAGE_H * s)), ox: (left - L) / s, oy: (top - T) / s }
}

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect

export default function HoloCardDispenser(props: any) {
    props = withMovedControls(props)
    const {
        background = "#000000",
        image = {"alt":"Abstract waves in violet, orange and cyan","src":"https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80"},
        offsetX = 0,
        offsetY = 0,
        scale = 85,
        style,
    } = props
    const adv = { ...ADVANCED_DEFAULTS, ...(props.advanced ?? {}) }

    const propsRef = useRef(props)
    propsRef.current = props

    const rootRef = useRef<HTMLDivElement>(null)
    const overlayRef = useRef<HTMLDivElement>(null)
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const cardRef = useRef<HTMLDivElement>(null)
    const shadowRef = useRef<HTMLDivElement>(null)
    const fbFoilRef = useRef<HTMLDivElement>(null)
    const fbGlareRef = useRef<HTMLDivElement>(null)

    const initialView: View = { w: STAGE_W, h: STAGE_H, vx: 0, vy: 0, vw: STAGE_W, vh: STAGE_H }
    const viewRef = useRef<View>(initialView)
    const [view, setView] = useState<View>(initialView)
    const ptrRef = useRef({ x: 0, y: 0, inside: false })
    const pressRef = useRef(false)

    // Without WebGL, or with an image the shader may not read, the card falls back to CSS foil
    const [cssFallback, setCssFallback] = useState(false)
    const fallbackRef = useRef(false)
    fallbackRef.current = cssFallback

    const imgSrc: string | undefined =
        typeof image === "string" ? image || undefined : image?.src || undefined
    const texRef = useRef<{ el: HTMLImageElement | null; version: number }>({ el: null, version: 0 })

    // size: measured before the first paint, so a fresh mount never draws at the default frame's scale
    useIsoLayoutEffect(() => {
        const el = rootRef.current
        if (!el) return
        const measure = () => {
            const v = measureView(el)
            viewRef.current = v
            setView((o) =>
                o.w === v.w && o.h === v.h && o.vx === v.vx && o.vy === v.vy && o.vw === v.vw && o.vh === v.vh ? o : v
            )
        }
        measure()
        const ro = new ResizeObserver(measure)
        ro.observe(el)
        if (el.parentElement) ro.observe(el.parentElement)
        return () => ro.disconnect()
    }, [])

    // image, loaded with CORS so the shader can sample it
    useEffect(() => {
        const T = texRef.current
        T.el = null
        T.version++
        if (!imgSrc) return
        let alive = true
        const img = new Image()
        img.crossOrigin = "anonymous"
        img.decoding = "async"
        img.onload = () => {
            if (!alive) return
            T.el = img
            T.version++
        }
        img.onerror = () => {
            if (alive) setCssFallback(true)
        }
        img.src = imgSrc
        return () => {
            alive = false
        }
    }, [imgSrc])

    // pointer
    useEffect(() => {
        const el = overlayRef.current
        if (!el) return
        const toDesign = (e: PointerEvent) => {
            const v = viewRef.current
            const s = fitScale(v, propsRef.current.scale ?? 100)
            const cx = v.vx + v.vw / 2
            const cy = v.vy + v.vh / 2
            return { x: (e.offsetX - cx) / s + STAGE_W / 2, y: (e.offsetY - cy) / s + STAGE_H / 2 }
        }
        const hits = (x: number, y: number) => x >= CARD_X && x <= CARD_X + CARD_W && y >= CARD_Y && y <= CARD_Y + CARD_H
        const move = (e: PointerEvent) => {
            const p = toDesign(e)
            ptrRef.current.x = p.x
            ptrRef.current.y = p.y
            ptrRef.current.inside = true
            el.style.cursor = hits(p.x, p.y) ? "pointer" : "default"
        }
        const leave = () => {
            ptrRef.current.inside = false
        }
        const down = (e: PointerEvent) => {
            const p = toDesign(e)
            if (!hits(p.x, p.y)) return
            pressRef.current = true
        }
        el.addEventListener("pointermove", move)
        el.addEventListener("pointerenter", move)
        el.addEventListener("pointerleave", leave)
        el.addEventListener("pointerdown", down)
        return () => {
            el.removeEventListener("pointermove", move)
            el.removeEventListener("pointerenter", move)
            el.removeEventListener("pointerleave", leave)
            el.removeEventListener("pointerdown", down)
        }
    }, [])

    // frame loop
    useEffect(() => {
        const rt = RenderTarget.current()
        const isStatic = rt === RenderTarget.thumbnail || rt === RenderTarget.export
        const reduced =
            typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
        const canvas = canvasRef.current
        const foil = canvas ? createFoil(canvas) : null
        if (!foil) setCssFallback(true)
        const st = { t: 0, over: 0, lx: 0.62, ly: 0.38, tiltX: 0, tiltY: 0, sweep: -1, press: -1, version: -1, hasTex: false, iw: 1, ih: 1 }
        const rot = new Float32Array(9)
        let raf = 0
        let last = -1
        // Pause the loop while offscreen; resume when it scrolls back in.
        let visible = true

        const frame = (now: number) => {
            if (!visible) {
                raf = 0
                return
            }
            raf = requestAnimationFrame(frame)
            const dt = last < 0 ? 0 : Math.min(1 / 20, (now - last) / 1000)
            last = now
            const p = propsRef.current
            const adv = { ...ADVANCED_DEFAULTS, ...(p.advanced ?? {}) }
            const frozen = isStatic || reduced
            const hoverAmt = Math.max(0, adv.hover / 50)
            const follow = dt === 0 ? 1 : 1 - Math.exp(-Math.max(1, adv.follow) * dt)

            if (!frozen) st.t += dt * (Math.max(0, p.speed ?? 50) / 50)

            // press: a dip and one pass of foil
            if (pressRef.current) {
                pressRef.current = false
                if (!frozen) {
                    st.sweep = 0
                    st.press = 0
                }
            }
            if (st.sweep >= 0) {
                st.sweep += dt / Math.max(0.1, adv.sweepMs / 1000)
                if (st.sweep >= 1) st.sweep = -1
            }
            let dip = 0
            if (st.press >= 0) {
                st.press += dt
                dip = Math.sin(Math.PI * Math.min(1, st.press / 0.35))
                if (st.press >= 0.35) st.press = -1
            }

            // light: drifts on its own, and the pointer takes it over
            const ptr = ptrRef.current
            st.over += ((ptr.inside && !frozen ? 1 : 0) - st.over) * follow
            const pull = st.over * Math.min(1, hoverAmt)
            const idleX = frozen ? 0.62 : 0.5 + 0.36 * Math.sin(st.t * 0.55)
            const idleY = frozen ? 0.38 : 0.5 + 0.26 * Math.sin(st.t * 0.83 + 1.2)
            const px = clamp((ptr.x - CARD_X) / CARD_W, -0.3, 1.3)
            const py = clamp((ptr.y - CARD_Y) / CARD_H, -0.3, 1.3)
            st.lx += (lerp(idleX, px, pull) - st.lx) * follow
            st.ly += (lerp(idleY, py, pull) - st.ly) * follow
            const nx = clamp((st.lx - 0.5) * 2, -1, 1)
            const ny = clamp((st.ly - 0.5) * 2, -1, 1)
            // The light already follows fully at Hover 50, so 50–100 leans the card further
            // instead (up to 1.55× Tilt at 100); below 50 this is unchanged.
            const tiltAmt = frozen ? 0 : adv.tiltMax * (0.45 + 0.55 * pull * hoverAmt)
            st.tiltY = nx * tiltAmt
            st.tiltX = -ny * tiltAmt

            const card = cardRef.current
            if (card)
                card.style.transform = `perspective(1000px) rotateX(${st.tiltX.toFixed(3)}deg) rotateY(${st.tiltY.toFixed(3)}deg) scale(${(1 - 0.035 * dip).toFixed(4)})`
            if (shadowRef.current)
                shadowRef.current.style.transform = `translate(${(-st.tiltY * 1.4).toFixed(2)}px, ${(st.tiltX * 0.8 + 18 - dip * 6).toFixed(2)}px)`

            const foilAmt = clamp01((p.foilStrength ?? 70) / 100)
            const metalAmt = clamp01((p.metal ?? 60) / 100)

            if (fallbackRef.current || !foil || foil.lost()) {
                if (fbFoilRef.current) {
                    fbFoilRef.current.style.opacity = String((foilAmt * 0.6).toFixed(3))
                    fbFoilRef.current.style.backgroundPosition = `${(st.lx * 100).toFixed(1)}% ${(st.ly * 100).toFixed(1)}%`
                }
                if (fbGlareRef.current) {
                    fbGlareRef.current.style.opacity = String((0.25 + 0.5 * metalAmt).toFixed(3))
                    fbGlareRef.current.style.background = `radial-gradient(ellipse 45% 18% at ${(st.lx * 100).toFixed(1)}% ${(st.ly * 100).toFixed(1)}%, rgba(255,255,255,0.75), rgba(255,255,255,0))`
                }
                return
            }

            // card foil, drawn at the size it is shown (a zoomed canvas or preview: 1–2× the layout)
            const v = viewRef.current
            const s = fitScale(v, p.scale ?? 100)
            const box = canvasBox(v, s)
            const shown = rootRef.current ? clamp(rootRef.current.getBoundingClientRect().width / v.w, 1, 2) : 1
            const kb = Math.min(2, window.devicePixelRatio || 1) * shown
            const Bw = Math.max(1, Math.round(box.w * kb))
            const Bh = Math.max(1, Math.round(box.h * kb))
            if (canvas!.width !== Bw || canvas!.height !== Bh) {
                canvas!.width = Bw
                canvas!.height = Bh
            }
            const pxX = box.w / s / Bw
            const pxY = box.h / s / Bh
            const k = 1 / pxX
            const ax = (st.tiltX * Math.PI) / 180
            const ay = (st.tiltY * Math.PI) / 180
            const ca = Math.cos(ax), sa = Math.sin(ax), cb = Math.cos(ay), sb = Math.sin(ay)
            // rotateX · rotateY, column-major
            rot[0] = cb; rot[1] = sa * sb; rot[2] = -ca * sb
            rot[3] = 0; rot[4] = ca; rot[5] = sa
            rot[6] = sb; rot[7] = -sa * cb; rot[8] = ca * cb
            const T = texRef.current
            if (T.version !== st.version) {
                st.version = T.version
                st.hasTex = false
                if (T.el) {
                    if (foil.setImage(T.el)) {
                        st.hasTex = true
                        st.iw = T.el.naturalWidth || 1
                        st.ih = T.el.naturalHeight || 1
                    } else setCssFallback(true)
                }
            }
            // cover fit, with the offsets moving the crop inside the slack the fit leaves
            const ia = st.iw / st.ih
            const cardA = CARD_W / CARD_H
            const cover: [number, number] = ia > cardA ? [cardA / ia, 1] : [1, ia / cardA]
            const ox = clamp(Number(p.offsetX) || 0, -50, 50) / 100
            const oy = clamp(Number(p.offsetY) || 0, -50, 50) / 100
            foil.draw({
                w: CARD_W * k,
                h: CARD_H * k,
                bw: Bw,
                bh: Bh,
                origin: [box.ox, box.oy],
                px: [pxX, pxY],
                rot,
                dip: 1 - 0.035 * dip,
                radius: clamp(adv.cardRadius, 0, CARD_H / 2),
                hasTex: st.hasTex,
                cover,
                shift: [ox * (1 - cover[0]), oy * (1 - cover[1])],
                light: [st.lx, st.ly],
                tilt: [nx, ny],
                time: st.t,
                foil: foilAmt,
                metal: metalAmt,
                glitter: clamp01(adv.glitter / 100) * 1.4,
                glitterSize: Math.max(1, adv.glitterSize * k),
                sweep: st.sweep,
                base: [
                    hexRgb(adv.cardLight, [0.85, 0.82, 0.79]),
                    hexRgb(adv.cardMid, [0.69, 0.67, 0.84]),
                    hexRgb(adv.cardDark, [0.61, 0.59, 0.69]),
                ],
            })
        }
        const io = new IntersectionObserver(([e]) => {
            visible = e.isIntersecting
            if (visible && !raf) {
                last = -1
                raf = requestAnimationFrame(frame)
            }
        })
        const root = rootRef.current
        if (root) io.observe(root)
        // Paint before the first browser frame, so a fresh mount never shows an empty card.
        frame(performance.now())
        return () => {
            cancelAnimationFrame(raf)
            io.disconnect()
            foil?.dispose()
        }
    }, [])

    const s = fitScale(view, scale)
    const box = canvasBox(view, s)
    const stageCx = view.vx + view.vw / 2
    const stageCy = view.vy + view.vh / 2

    return (
        <div
            ref={rootRef}
            style={{
                minWidth: STAGE_W,
                minHeight: STAGE_H,
                position: "relative",
                width: "100%",
                height: "100%",
                ...style,
                overflow: "hidden",
                background,
                isolation: "isolate",
                userSelect: "none",
            }}
        >
            <div
                style={{
                    position: "absolute",
                    left: stageCx,
                    top: stageCy,
                    width: STAGE_W,
                    height: STAGE_H,
                    transform: `translate(-50%, -50%) scale(${s})`,
                    transformOrigin: "50% 50%",
                }}
            >
                {/* shadow, sliding opposite the tilt */}
                <div
                    ref={shadowRef}
                    style={{
                        position: "absolute",
                        left: CARD_X + 24,
                        top: CARD_Y + 20,
                        width: CARD_W - 48,
                        height: CARD_H - 30,
                        borderRadius: adv.cardRadius * 2,
                        background: `rgba(0,0,0,${clamp01(adv.shadowOpacity / 100)})`,
                        filter: "blur(22px)",
                        transform: "translate(0, 18px)",
                    }}
                />
                <div
                    ref={cardRef}
                    style={{
                        position: "absolute",
                        left: CARD_X,
                        top: CARD_Y,
                        width: CARD_W,
                        height: CARD_H,
                        borderRadius: adv.cardRadius,
                        overflow: "hidden",
                        background: adv.cardMid,
                        // The WebGL card draws itself (tilt, edge and rim) on the canvas below;
                        // this one is only the CSS fallback
                        display: cssFallback ? "block" : "none",
                    }}
                >
                    {cssFallback && (
                        <>
                            {imgSrc && (
                                <img
                                    src={imgSrc}
                                    alt={typeof image === "object" ? image?.alt ?? "" : ""}
                                    draggable={false}
                                    style={{
                                        position: "absolute",
                                        inset: 0,
                                        width: "100%",
                                        height: "100%",
                                        objectFit: "cover",
                                        objectPosition: `${50 + clamp(offsetX, -50, 50)}% ${50 + clamp(offsetY, -50, 50)}%`,
                                        filter: "saturate(0.75) contrast(1.05)",
                                        display: "block",
                                    }}
                                />
                            )}
                            <div
                                ref={fbFoilRef}
                                style={{
                                    position: "absolute",
                                    inset: 0,
                                    background:
                                        "linear-gradient(125deg, #FA96E1 0%, #B48CFF 18%, #82AFFF 32%, #82E8F0 46%, #AAF0AA 60%, #F8ECA0 74%, #FFC8D7 88%, #FA96E1 100%)",
                                    backgroundSize: "300% 300%",
                                    mixBlendMode: "screen",
                                    pointerEvents: "none",
                                }}
                            />
                            <div ref={fbGlareRef} style={{ position: "absolute", inset: 0, pointerEvents: "none" }} />
                        </>
                    )}
                    <div
                        style={{
                            position: "absolute",
                            inset: 0,
                            borderRadius: adv.cardRadius,
                            boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.35)",
                            pointerEvents: "none",
                        }}
                    />
                </div>
            </div>
            <canvas
                ref={canvasRef}
                style={{
                    position: "absolute",
                    left: box.left,
                    top: box.top,
                    width: box.w,
                    height: box.h,
                    display: cssFallback ? "none" : "block",
                    pointerEvents: "none",
                }}
            />

            {adv.grain > 0 && (
                <div
                    style={{
                        position: "absolute",
                        inset: 0,
                        backgroundImage: GRAIN_URI,
                        opacity: (adv.grain / 100) * 0.5,
                        mixBlendMode: "overlay",
                        pointerEvents: "none",
                    }}
                />
            )}
            {adv.vignette > 0 && (
                <div
                    style={{
                        position: "absolute",
                        inset: 0,
                        background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 50%, rgba(0,0,0,${adv.vignette / 100}) 100%)`,
                        pointerEvents: "none",
                    }}
                />
            )}
            <div ref={overlayRef} style={{ position: "absolute", inset: 0, zIndex: 10 }} />
        </div>
    )
}



// Defaults from your tweaks in the Originkit inspector.
HoloCardDispenser.defaultProps = {
    ...HoloCardDispenser.defaultProps,
    ...{
    "scale": 70
},
}
