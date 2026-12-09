// A small bridge so the plain-JavaScript app can show Originkit's React components without moving
// the whole app to React. The component file itself is used exactly as Originkit delivered it.
// Built into assets/js/vendor/originkit.js by tools/build_originkit.sh.
import { createElement } from "react"
import { createRoot } from "react-dom/client"
import CobaltSprite from "./cobalt-sprite.tsx"

/** Render Cobalt Sprite into `el` with the given props; returns a function that removes it. */
export function mountCobaltSprite(el, props = {}) {
    const root = createRoot(el)
    root.render(createElement(CobaltSprite, props))
    return () => root.unmount()
}

// Resolute's themed copy (cobalt-sprite-resolute.tsx): warm glass, optional visor, optional no-bubble.
import ResoluteSprite from "./cobalt-sprite-resolute.tsx"
export function mountResoluteSprite(el, props = {}) {
    const root = createRoot(el)
    root.render(createElement(ResoluteSprite, props))
    return () => root.unmount()
}

// Resolute's dock (magnetic-dock-resolute.tsx): returns { update(props), unmount() } so the app can
// move the highlight and the badge on every route change without rebuilding it.
import ResoluteDock from "./magnetic-dock-resolute.tsx"
export function mountResoluteDock(el, props = {}) {
    const root = createRoot(el)
    let cur = props
    root.render(createElement(ResoluteDock, cur))
    return {
        update(next) { cur = { ...cur, ...next }; root.render(createElement(ResoluteDock, cur)) },
        unmount() { root.unmount() },
    }
}
