// Demo page for Originkit's Magnetic Dock, used exactly as delivered, with props only.
import { createElement as h } from "react"
import { createRoot } from "react-dom/client"
import MagneticDock from "./magnetic-dock.tsx"

const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`
const RESOLUTE = [
    { label: "Home", icon: "home", badge: 0, svg: svg('<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/>') },
    { label: "Invest", icon: "home", badge: 0, svg: svg('<path d="M4 20V11M9.5 20V5M15 20v-6M20.5 20V9"/>') },
    { label: "Payments", icon: "home", badge: 1, svg: svg('<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>') },
    { label: "Rewards", icon: "home", badge: 0, svg: svg('<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9-4.3-4.1 5.9-.8z"/>') },
    { label: "Ask", icon: "home", badge: 0, svg: svg('<text x="12" y="17" text-anchor="middle" font-size="14" font-weight="800" fill="currentColor" stroke="none" font-family="system-ui">R</text>') },
]
const base = { iconSize: 52, barHeight: 78, padding: 12, gap: 8, maxScale: 1.5, distance: 150, showLabels: true, font: { fontFamily: "Inter", fontWeight: 500, fontSize: 13 }, textColor: "#FFFFFF", scale: 100, variant: "glass", transparent: false, defaultActive: 1 }

createRoot(document.getElementById("a")).render(h(MagneticDock, { ...base }))
createRoot(document.getElementById("b")).render(h(MagneticDock, { ...base, items: RESOLUTE, iconSize: 44, maxScale: 1.45, distance: 120, defaultActive: 1 }))
createRoot(document.getElementById("c")).render(h(MagneticDock, { ...base, items: RESOLUTE, iconSize: 44, maxScale: 1.45, distance: 120, variant: "solid", defaultActive: 3 }))
