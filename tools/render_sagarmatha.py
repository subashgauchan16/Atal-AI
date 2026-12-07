"""Render the Himal card plates: Sagarmatha at four hours of the day.

Each plate is a flat, front-on picture of a Himalayan peak with nothing on it but the scene: no card
shape, chip, logo, text or border. The card's own layers (ui/cardart.js) add those.

The peak is not a photograph and not taken from any image. It is a fractal terrain, ray-traced here
with a low sun, self-shadowing, a snow line, haze and a cloud sea, so the project owns it outright
and it can be re-rendered at any size or time of day:

    python tools/render_himal.py            # writes assets/cards/himal-*.webp  (needs numpy, scipy, Pillow)

To use real photography instead, drop 1600 x 1008 files over the same names. Nothing else changes.
"""
import os, sys
import numpy as np
from scipy.ndimage import zoom, map_coordinates, gaussian_filter
from PIL import Image

W, H = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (1280, 806)
N = int(os.environ.get('HIMAL_N', 1536))  # terrain grid
OUT = os.environ.get("HIMAL_OUT", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "cards"))
f32 = np.float32


def noise(res, seed):
    """Smooth value noise in 0..1 on an N x N grid with `res` cells across."""
    g = np.random.default_rng(seed).random((res + 4, res + 4)).astype(f32)
    z = zoom(g, N / res, order=3, mode='reflect', grid_mode=False)
    o = int(1.5 * N / res)
    return np.clip(z[o:o + N, o:o + N], 0, 1)


def noise_p(res, seed, M=1024):
    """Value noise that tiles, so the cloud deck can run to the horizon."""
    g = np.pad(np.random.default_rng(seed).random((res, res)).astype(f32), 2, mode='wrap')
    z = zoom(g, M / res, order=3, mode='reflect', grid_mode=False)
    o = int(2 * M / res)
    return np.clip(z[o:o + M, o:o + M], 0, 1)


def ridged(octaves, seed, base=3, gain=0.58):
    """Ridged multifractal: sharp crests, with detail gathering on the ridges."""
    total, amp, weight, norm = np.zeros((N, N), f32), 1.0, np.ones((N, N), f32), 0.0
    for o in range(octaves):
        r = 1 - np.abs(2 * noise(base * 2 ** o, seed + o * 17) - 1)
        r = r * r * weight
        weight = np.clip(r * 2.2, 0, 1)
        total += r * amp; norm += amp; amp *= gain
    return total / norm


def terrain():
    """A massif in the manner of Sagarmatha seen from the south-west: the summit pyramid, the long Nuptse
    wall in front of it to the left, and Lhotse to the right across a saddle. The shapes are built from
    simple solids and fractal ridges; nothing is traced from a photograph or a map."""
    yy, xx = np.mgrid[0:N, 0:N].astype(f32) / N
    wx, wy = noise(3, 5) - .5, noise(3, 6) - .5
    x, y = xx + wx * .05, yy + wy * .05
    def pyramid(cx, cy, rad, hgt, p=1.25, rot=45):
        a = np.radians(rot); dx, dy = x - cx, y - cy
        u, v = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a)
        q = 3.2; return hgt * np.clip(1 - (np.abs(u) ** q + (np.abs(v) * 1.15) ** q) ** (1 / q) / rad, 0, 1) ** p
    def ridge(x0, y0, x1, y1, w, h0, h1, p=1.4):
        vx, vy = x1 - x0, y1 - y0; L2 = vx * vx + vy * vy
        t = np.clip(((x - x0) * vx + (y - y0) * vy) / L2, 0, 1)
        d = np.hypot(x - (x0 + t * vx), y - (y0 + t * vy))
        return (h0 + (h1 - h0) * t) * np.clip(1 - d / w, 0, 1) ** p
    everest = pyramid(.55, .68, .34, 1.08, 1.15, 38)
    lhotse = pyramid(.75, .62, .22, .80, 1.25, 52)
    saddle = ridge(.55, .68, .75, .62, .09, .72, .64)
    nuptse = ridge(.26, .52, .56, .50, .11, .36, .48, 1.15) * (.70 + .60 * noise(18, 7))
    shoulders = pyramid(.28, .74, .22, .46, 1.4, 30) + pyramid(.92, .72, .20, .40, 1.4, 60) + ridge(.05, .30, .95, .28, .10, .14, .12, 1.6) * (.6 + .8 * noise(20, 9))
    massif = np.maximum.reduce([everest, lhotse, saddle, nuptse, shoulders])
    rg, mid, fine = ridged(9, 11), ridged(7, 51, base=9, gain=.62), ridged(6, 71, base=40, gain=.66)
    h = massif * (.52 + .78 * rg) + .07 * rg * (.2 + massif) + .085 * mid * (.25 + massif) + .045 * fine * (.3 + massif)
    h += .04 * ridged(5, 41, base=5) * np.clip(1 - massif * 2, 0, 1)
    return (h * .30).astype(f32)


def sample(a, px, py, order=1):
    return map_coordinates(a, [np.clip(py * N, 0, N - 1), np.clip(px * N, 0, N - 1)], order=order, mode='nearest')


def shadows(h, sun):
    """Soft self-shadowing: how far each point sits below the terrain's shadow line toward the sun."""
    yy, xx = np.mgrid[0:N, 0:N].astype(f32)
    lit = np.ones((N, N), f32)
    sxy = np.array(sun[:2]) / np.hypot(sun[0], sun[1])
    rise = sun[2] / np.hypot(sun[0], sun[1])
    for k in range(2, 520, 3):
        hk = map_coordinates(h, [yy + sxy[1] * k, xx + sxy[0] * k], order=1, mode='nearest')
        clear = (h + rise * k / N) - hk                 # > 0: this sample does not block the sun
        lit = np.minimum(lit, np.clip(clear * 900 / k + .5, 0, 1))
    return gaussian_filter(lit, 1.0)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def render(name, sun, sun_col, sky_top, sky_hor, amb, haze_col, cloud_col, stars=False, snowline=.105, exposure=1.0,
           lake=.60, water=(.02, .03, .05), plume=.8, look=(.43, .56, .12), cam=(.30, -.62, .100), mist=1.0):
    h = HMAP
    sun = np.array(sun, f32); sun /= np.linalg.norm(sun)
    sun_col, amb, haze_col, cloud_col = (np.array(v, f32) for v in (sun_col, amb, haze_col, cloud_col))

    # the cloud sea: a second, softer height field that tiles to the horizon
    M = 1024
    puff = lambda res, seed: np.abs(2 * noise_p(res, seed, M) - 1)        # rounded tops, creased valleys
    low = smooth(.25, .8, noise_p(4, 301, M) * .6 + noise_p(9, 302, M) * .4)
    cl = mist * (.042 + .026 * low + (.5 * puff(9, 303) + .3 * puff(22, 304) + .2 * puff(54, 305)) * (.014 + .018 * low)).astype(f32)
    cgy, cgx = np.gradient(cl, 1 / M)
    CS = (1.25, .85)                                     # cloud coordinates per world unit
    def cloud(a, px, py):
        return map_coordinates(a, [(py * CS[1] % 1) * M, (px * CS[0] % 1) * M], order=1, mode='wrap')

    yy, xx = np.mgrid[0:N, 0:N].astype(f32) / N
    both = np.maximum(h, cloud(cl, xx.ravel(), yy.ravel()).reshape(N, N))   # what the sun actually sees
    gy, gx = np.gradient(h, 1 / N)
    lit = shadows(both, sun)
    detail = noise(96, 201) * .6 + noise(256, 202) * .4
    strata = noise(12, 203)

    # camera: a long lens from above the cloud, the summit right of centre
    cam = np.array(cam, f32)
    look = np.array(look, f32)
    fwd = look - cam; fwd /= np.linalg.norm(fwd)
    right = np.cross(fwd, [0, 0, 1]); right /= np.linalg.norm(right)
    up = np.cross(right, fwd)
    fov = np.tan(np.radians(15.5))
    u = (np.arange(W, dtype=f32) + .5) / W * 2 - 1
    v = 1 - (np.arange(H, dtype=f32) + .5) / H * 2
    U, V = np.meshgrid(u * fov, v * fov * H / W)
    D = fwd[None, None, :] + U[..., None] * right + V[..., None] * up
    D /= np.linalg.norm(D, axis=-1, keepdims=True)
    D = D.reshape(-1, 3)

    # march every ray until it drops below rock or cloud, then refine the crossing
    n = D.shape[0]
    t_hit = np.full(n, np.inf, f32)
    is_cloud = np.zeros(n, bool)
    alive = np.arange(n)
    t, hmax = .02, float(h.max())
    prev = np.full(n, 1.0, f32)
    while t < 5.0 and alive.size:
        dt = .0013 * max(1.0, t / .5)
        d = D[alive]
        p = cam + d * t
        inside = (p[:, 0] > 0) & (p[:, 0] < 1) & (p[:, 1] > 0) & (p[:, 1] < 1)
        ht = np.where(inside, sample(h, p[:, 0], p[:, 1]), 0)
        hc = cloud(cl, p[:, 0], p[:, 1])
        gap = p[:, 2] - np.maximum(ht, hc)
        hit = gap < 0
        if hit.any():
            idx = alive[hit]
            t_hit[idx] = t - dt * (-gap[hit]) / np.maximum(prev[idx] - gap[hit], 1e-6)
            is_cloud[idx] = hc[hit] >= ht[hit]
        prev[alive] = gap
        alive = alive[~(hit | ((p[:, 2] > hmax) & (d[:, 2] > 0)))]
        t += dt

    ground = np.isfinite(t_hit)
    col = np.zeros((n, 3), f32)

    # sky
    z = np.clip(D[:, 2] * 3.4 + .16, 0, 1)[:, None]
    k = (1 - z) ** 2.4
    sky = np.array(sky_hor, f32) * k + np.array(sky_top, f32) * (1 - k)
    sky = sky + sun_col * (np.clip(D @ sun, 0, 1)[:, None] ** 5 * .08)
    if stars:
        rng = np.random.default_rng(9)
        s = np.zeros((H, W), f32); kk = 620
        s[rng.integers(0, int(H * .7), kk), rng.integers(0, W, kk)] = rng.random(kk) ** 2.4 * 2.6
        sky = sky + (gaussian_filter(s, .8 * W / 1280) * 3.4).reshape(-1, 1) * np.array([.85, .9, 1.0], f32) * (z ** .6)
    col[:] = sky

    # rock and snow
    gi = np.where(ground & ~is_cloud)[0]
    p = cam + D[gi] * t_hit[gi, None]
    px, py, pz = p[:, 0], p[:, 1], p[:, 2]
    nrm = np.stack([-sample(gx, px, py), -sample(gy, px, py), np.ones_like(px)], 1); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True)
    dt_, st_ = sample(detail, px, py), sample(strata, px + pz * 1.5, py * .3 + pz * 6)
    slope = 1 - nrm[:, 2]
    snow = smooth(snowline - .02, snowline + .03, pz + (dt_ - .5) * .04) * (1 - smooth(.36, .56, slope + (dt_ - .5) * .24))
    snow = np.clip(snow, 0, 1)[:, None]
    rock = np.array([.115, .100, .094], f32) * (.5 + 1.0 * st_[:, None]) * (.65 + .7 * dt_[:, None])
    # a pale band of limestone across the summit pyramid, high up, as on the real mountain
    yb = smooth(.0, .006, pz - (HMAP.max() * .80 + (st_ - .5) * .01)) * (1 - smooth(.0, .006, pz - (HMAP.max() * .86 + (st_ - .5) * .01)))
    rock = rock * (1 - yb[:, None]) + np.array([.30, .24, .15], f32) * (.6 + .6 * dt_[:, None]) * yb[:, None]
    alb = rock * (1 - snow) + np.array([.90, .92, .96], f32) * (.84 + .16 * dt_[:, None]) * snow
    shade = sample(lit, px, py)
    ndl = np.clip(nrm @ sun, 0, 1) * shade
    c = alb * (sun_col * ndl[:, None] * 2.9 + amb * (.30 + .70 * nrm[:, 2:3]))
    hv = sun - D[gi]; hv /= np.linalg.norm(hv, axis=1, keepdims=True)
    c += (np.clip((nrm * hv).sum(1), 0, 1) ** 40 * ndl)[:, None] * snow * sun_col * .5        # sun raking fresh snow
    dist = t_hit[gi]
    fog = 1 - np.exp(-np.clip(dist - .55, 0, None) * .9 * np.exp(-pz * 7))
    c = c * (1 - fog[:, None]) + haze_col * fog[:, None]
    # mist where the mountain meets the cloud
    mist = np.exp(-np.clip(pz - cloud(cl, px, py), 0, None) * 85)[:, None] * .85
    cm = cloud_col * 1.0 + sun_col * shade[:, None] * .10
    col[gi] = c * (1 - mist) + cm * mist

    # cloud tops
    ci = np.where(ground & is_cloud)[0]
    p = cam + D[ci] * t_hit[ci, None]
    px, py = p[:, 0], p[:, 1]
    cn = np.stack([-cloud(cgx, px, py) * CS[0] * .9, -cloud(cgy, px, py) * CS[1] * .9, np.ones_like(px)], 1); cn /= np.linalg.norm(cn, axis=1, keepdims=True)
    inmap = (px > 0) & (px < 1) & (py > 0) & (py < 1)
    shade = np.where(inmap, sample(lit, px, py), 1.0)
    wrap = np.clip(cn @ sun * .7 + .3, 0, 1) ** 2.2
    billow = smooth(.046, .092, p[:, 2])[:, None]
    c = cloud_col * (.30 + .95 * billow) + sun_col * (wrap * shade)[:, None] * (.03 + .40 * billow ** 1.5)
    dist = t_hit[ci]
    fog = (1 - np.exp(-np.clip(dist - .45, 0, None) * 1.15))[:, None]
    col[ci] = c * (1 - fog) + (haze_col * .6 + np.array(sky_hor, f32) * .4) * fog

    img = col.reshape(H, W, 3) * exposure

    # the snow plume: wind tearing spindrift off the summit and away to the east
    if plume:
        iy, ix = np.unravel_index(np.argmax(h), h.shape)
        sp = np.array([ix / N, iy / N, h[iy, ix]], f32) - cam
        zf = sp @ fwd
        sx = ((sp @ right) / zf / fov + 1) / 2 * W
        sy = (1 - (sp @ up) / zf / (fov * H / W)) / 2 * H
        X, Y = np.meshgrid(np.arange(W, dtype=f32), np.arange(H, dtype=f32))
        dx = (X - sx) / W
        grow = np.clip(dx, 0, None)
        sig = H * (.006 + .11 * grow)
        cy = sy - H * (.02 * np.sqrt(grow * 8) - .03 * grow)
        tex = gaussian_filter(np.random.default_rng(7).random((H, W)).astype(f32), (2.5 * W / 1280, 14 * W / 1280))
        tex = smooth(.35, .75, (tex - tex.mean()) / (tex.std() + 1e-6) * .18 + .5)
        a = np.exp(-((Y - cy) / sig) ** 2) * smooth(-.004, .02, dx) * np.exp(-grow / .16) * (.35 + .65 * tex)
        a = (a * plume)[..., None]
        pc = sun_col * .55 + np.array(cloud_col, f32) * 1.6 + amb * 2
        img = img * (1 - a * .8) + pc * a

    # the lake: everything below the waterline is the scene above it, mirrored, rippled and darkened
    if lake:
        yl = int(H * lake)
        rng = np.random.default_rng(23)
        rows = np.arange(yl, H)
        depth = (rows - yl) / max(1, H - yl)                           # 0 at the shore, 1 at the bottom edge
        rip = gaussian_filter(rng.standard_normal((H - yl, W)).astype(f32), (.6, 18 * W / 1280))
        rip = rip / (rip.std() + 1e-6)
        src_y = np.clip(2 * yl - rows[:, None] - 1 + rip * (.3 + 2.2 * depth[:, None]), 0, yl - 1)
        src_x = np.clip(np.arange(W)[None, :] + rip * W * (.0015 + .006 * depth[:, None]), 0, W - 1)
        refl = np.stack([map_coordinates(img[..., c], [src_y, src_x], order=1, mode='nearest') for c in range(3)], -1)
        refl = gaussian_filter(refl, (1.0 + 2.5 * W / 1280, .6 * W / 1280, 0))
        fres = (.62 - .30 * depth)[:, None, None]                     # the water reflects most near the far shore
        streak = (1 + .10 * np.tanh(rip[..., None] * 1.5))
        img[yl:] = refl * fres * streak + np.array(water, f32) * (1 - fres)
        # mist lying on the far shore, so the mountain rises out of it
        Yf = np.arange(yl, dtype=f32)[:, None, None]
        mz = np.exp(-(yl - Yf) / (H * .05)) * .55
        img[:yl] = img[:yl] * (1 - mz) + (np.array(haze_col, f32) * 1.6 + sun_col * .04) * mz
        # the far shore: low, dark moraine hills where water meets land
        e1 = gaussian_filter(rng.random(W).astype(f32), 26 * W / 1280); e2 = gaussian_filter(rng.random(W).astype(f32), 5 * W / 1280)
        edge = .75 * (e1 - e1.min()) / (np.ptp(e1) + 1e-6) + .25 * (e2 - e2.min()) / (np.ptp(e2) + 1e-6)
        top = yl - (2 + 26 * edge ** 1.6) * H / 806
        Y = np.arange(H, dtype=f32)[:, None]
        band = smooth(-1.5, 1.0, Y - top[None, :]) * (1 - smooth(yl + 1, yl + 3.5 * H / 806, Y))
        img = img * (1 - .9 * band[..., None]) + np.array(water, f32) * .6 * band[..., None]
        # the hills' reflection: the dark band mirrored just under the shoreline
        rb = smooth(-1.5, 1.0, (2 * yl - Y) - top[None, :]) * smooth(yl - 1, yl + 1, Y)
        img = img * (1 - .75 * rb[..., None]) + np.array(water, f32) * .4 * rb[..., None]
    img = gaussian_filter(img, (.6 * W / 1280, .6 * W / 1280, 0))          # a lens, not a compiler
    # the card's furniture sits on the left: let that side fall quiet
    xg = np.linspace(0, 1, W, dtype=f32)[None, :, None]
    yg = np.linspace(0, 1, H, dtype=f32)[:, None, None]
    img *= (.40 + .60 * smooth(.02, .58, xg)) * (1 - .45 * smooth(.70, 1.0, yg) * (1 - smooth(.25, .95, xg)))
    img = img / (1 + img)                                   # soft highlight roll-off
    img = np.clip(img * 1.9, 0, 1) ** (1 / 2.2)
    img += (np.random.default_rng(1).random((H, W, 1)).astype(f32) - .5) * .014    # break up banding
    out = Image.fromarray((np.clip(img, 0, 1) * 255 + .5).astype(np.uint8))
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, f'himal-{name}.webp')
    out.save(path, 'WEBP', quality=86, method=6)
    print(name, out.size, os.path.getsize(path) // 1024, 'KB')
    return out


HMAP = terrain()
SCENES = {
    # Sagarmatha: last light. Alpenglow on the summit pyramid, a warm sky at the horizon, a still lake
    'sagarmatha': dict(sun=(.82, -.46, .16), sun_col=(1.0, .56, .24), sky_top=(.012, .016, .045), sky_hor=(.22, .095, .055), exposure=1.12, amb=(.030, .040, .085), haze_col=(.07, .050, .065), cloud_col=(.07, .055, .07), water=(.012, .016, .030), lake=.66, mist=.55),
    # Bihani: first light, pink and cool, mist on the water
    'dawn': dict(sun=(.70, -.60, .26), sun_col=(1.0, .72, .62), sky_top=(.022, .034, .075), sky_hor=(.15, .12, .15), amb=(.045, .060, .11), haze_col=(.10, .095, .13), cloud_col=(.10, .10, .13), water=(.02, .028, .05), lake=.66, mist=.55, exposure=.9),
    # Raat: a high moon, silver snow and stars, doubled in the lake
    'night': dict(sun=(.86, -.34, .38), sun_col=(.30, .40, .66), sky_top=(.005, .009, .028), sky_hor=(.026, .040, .09), amb=(.012, .020, .050), haze_col=(.018, .028, .06), cloud_col=(.016, .024, .050), water=(.004, .007, .018), stars=True, lake=.66, mist=.55, plume=.45),
    # Hiun: a cold, clear morning above a sea of cloud, hard white ice
    'glacier': dict(sun=(.84, -.40, .40), sun_col=(.74, .86, 1.0), sky_top=(.030, .052, .085), sky_hor=(.15, .19, .24), amb=(.06, .085, .13), haze_col=(.09, .12, .16), cloud_col=(.10, .125, .16), snowline=.085, exposure=.70, lake=0, look=(.43, .56, .165)),
}
if __name__ == '__main__':
    which = [a for a in sys.argv[1:2] if a in SCENES] or list(SCENES)
    for k in which: render(k, **SCENES[k])
