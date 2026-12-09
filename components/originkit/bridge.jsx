// The bridge between the plain-JavaScript app and Originkit's React components. Every component
// file is used as Originkit delivered it (or as a clearly named "-resolute" copy); this only mounts it.
import { createElement } from "react"
import { createRoot } from "react-dom/client"

/** Render `Comp` into `el`; returns { update(props), unmount() }. */
export function mountWith(Comp, el, props = {}) {
    const root = createRoot(el)
    let cur = props
    root.render(createElement(Comp, cur))
    return {
        update(next) { cur = { ...cur, ...next }; root.render(createElement(Comp, cur)) },
        unmount() { root.unmount() },
    }
}
