import type { Point, Polygon, Tile, TileDimensions, TilePattern } from "./types"
import * as martinez from "martinez-polygon-clipping"

// Internal types for calculation
interface InternalTileDimensions {
    tileW: number
    tileH: number
    grout: number
}

interface InternalTile {
    id: string
    i: number
    j: number
    full: boolean
    polygon: Polygon
}

// ------------------------- Public API -------------------------

export function calculateTileLayout(
    polygon: Polygon,
    dims: TileDimensions,
    pattern: TilePattern,
    scalePxPerMm: number,
): Tile[] {
    const internalDims: InternalTileDimensions = {
        tileW: dims.length,
        tileH: dims.width,
        grout: dims.groutWidth,
    }

    const internalPattern = pattern === "half-bond" ? "half" : pattern === "diagonal" ? "diag45" : "stack"

    // Normalize input
    const cleanPoly = normalizePolygon(polygon)
    if (cleanPoly.points.length < 3) return []

    // Choose rotation: for diag45, we rotate WORK AREA by -45°, lay out, then rotate tiles back
    const thetaDeg = internalPattern === "diag45" ? 45 : 0
    const thetaRad = deg2rad(thetaDeg)

    const centroid = getCentroid(cleanPoly)
    const invRot = internalPattern === "diag45" ? -thetaRad : 0
    const areaRot = invRot !== 0 ? rotatePolygon(cleanPoly, centroid, invRot) : cleanPoly

    // Optimize offsets for symmetry & beauty
    const { px, py } = getPitch(internalDims)
    const best = optimizeOffsets(areaRot, internalDims, internalPattern, {
        samplesX: 36,
        samplesY: 24,
        minEdgeFrac: 0.2,
        symmetryWeight: 1.0,
        sliverWeight: 4.0,
        centerWeight: 0.6,
    })

    // Generate tiles at the chosen offsets
    const tilesRot = placeAndClip(areaRot, internalDims, internalPattern, best.ox, best.oy)

    // Rotate tiles back to world coords if needed
    const tilesWorld =
        thetaDeg !== 0 ? tilesRot.map((t) => ({ ...t, polygon: rotatePolygon(t.polygon, centroid, +thetaRad) })) : tilesRot

    return tilesWorld.map((t, idx) => ({
        id: t.id ?? `tile_${idx}`,
        corners: t.polygon.points,
        isFull: t.full,
        cutEdges: t.full ? undefined : calculateCutEdges(t.polygon, polygon),
    }))
}

function calculateCutEdges(tilePolygon: Polygon, workAreaPolygon: Polygon) {
    const edges: Array<{ start: Point; end: Point; length: number; angle: number }> = []
    const points = tilePolygon.points

    for (let i = 0; i < points.length; i++) {
        const start = points[i]
        const end = points[(i + 1) % points.length]

        // Check if this edge is a cut edge (not aligned with tile rectangle)
        const dx = end.x - start.x
        const dy = end.y - start.y
        const length = Math.sqrt(dx * dx + dy * dy)
        const angle = (Math.atan2(dy, dx) * 180) / Math.PI

        edges.push({ start, end, length, angle })
    }

    return edges
}

// --------------------- Symmetry-aware optimization ---------------------

type BeautyParams = {
    samplesX: number
    samplesY: number
    minEdgeFrac: number
    symmetryWeight: number
    sliverWeight: number
    centerWeight: number
}

function optimizeOffsets(area: Polygon, dims: InternalTileDimensions, pattern: string, params: BeautyParams) {
    const { px, py } = getPitch(dims)

    let bestScore = Number.POSITIVE_INFINITY
    let best = { ox: 0, oy: 0 }

    const env = getBoundingBox(area)
    const cx = (env.minX + env.maxX) / 2
    const cy = (env.minY + env.maxY) / 2

    for (let sx = 0; sx < params.samplesX; sx++) {
        const ox = (sx / params.samplesX) * px
        for (let sy = 0; sy < params.samplesY; sy++) {
            const oy = (sy / params.samplesY) * py

            const layout = placeAndClip(area, dims, pattern, ox, oy)

            const sliver = sliverPenalty(layout, dims, params.minEdgeFrac)
            const sym = symmetryPenalty(env, ox, oy, px, py)
            const center = centerPenalty(env, ox, oy, px, py, cx, cy)

            const score = params.sliverWeight * sliver + params.symmetryWeight * sym + params.centerWeight * center

            if (score < bestScore) {
                bestScore = score
                best = { ox, oy }
            }
        }
    }
    return best
}

function sliverPenalty(tiles: InternalTile[], dims: InternalTileDimensions, minEdgeFrac: number): number {
    const { tileW: W, tileH: H } = dims
    let penalty = 0
    for (const t of tiles) {
        if (t.full) continue
        const { minX, maxX, minY, maxY } = getBoundingBox(t.polygon)
        const fracX = clamp((maxX - minX) / W, 0, 1)
        const fracY = clamp((maxY - minY) / H, 0, 1)
        const minFrac = Math.min(fracX, fracY)
        if (minFrac < minEdgeFrac) {
            const d = minEdgeFrac - minFrac
            penalty += d * d
        }
    }
    return penalty / Math.max(1, tiles.length)
}

function symmetryPenalty(env: BBox, ox: number, oy: number, px: number, py: number): number {
    const leftRema = mod(env.minX - ox, px)
    const rightRema = mod(env.maxX - ox, px)
    const topRema = mod(env.minY - oy, py)
    const bottomRema = mod(env.maxY - oy, py)

    const leftRightDiff = Math.abs(leftRema - (px - rightRema))
    const topBottomDiff = Math.abs(topRema - (py - bottomRema))
    return (leftRightDiff * leftRightDiff + topBottomDiff * topBottomDiff) / (px * px + py * py)
}

function centerPenalty(env: BBox, ox: number, oy: number, px: number, py: number, cx: number, cy: number): number {
    const midX = mod(cx - ox, px)
    const midY = mod(cy - oy, py)
    const dx = Math.min(midX, px - midX)
    const dy = Math.min(midY, py - midY)
    return (dx * dx + dy * dy) / (px * px + py * py)
}

// --------------------- Placement & clipping ---------------------

function placeAndClip(
    area: Polygon,
    dims: InternalTileDimensions,
    pattern: string,
    ox: number,
    oy: number,
): InternalTile[] {
    const { px, py } = getPitch(dims)
    const env = getBoundingBox(area)
    const iMin = Math.floor((env.minX - 2 * px) / px)
    const iMax = Math.ceil((env.maxX + 2 * px) / px)
    const jMin = Math.floor((env.minY - 2 * py) / py)
    const jMax = Math.ceil((env.maxY + 2 * py) / py)

    const out: InternalTile[] = []
    let idx = 0
    for (let j = jMin; j <= jMax; j++) {
        const rowOff = pattern === "half" ? (j & 1 ? 0.5 * px : 0) : 0
        for (let i = iMin; i <= iMax; i++) {
            const tileX = ox + i * px + rowOff
            const tileY = oy + j * py
            const rect = rectPolygon(tileX, tileY, dims.tileW, dims.tileH)

            const clipped = martinezClip(rect, area)
            if (!clipped || clipped.points.length < 3) continue

            const full = approxEqual(area2(rect), area2(clipped), 1e-6) || polygonWithin(rect, area)
            out.push({
                id: `i${i}_j${j}_${idx++}`,
                i,
                j,
                full,
                polygon: clipped,
            })
        }
    }
    return out
}

// ------------------------- Geometry utils -------------------------

function deg2rad(d: number) {
    return (d * Math.PI) / 180
}
function clamp(v: number, lo: number, hi: number) {
    return Math.max(lo, Math.min(hi, v))
}
function mod(a: number, n: number) {
    const m = a % n
    return m < 0 ? m + n : m
}

type BBox = { minX: number; minY: number; maxX: number; maxY: number }

function getPitch(d: InternalTileDimensions) {
    return { px: d.tileW + d.grout, py: d.tileH + d.grout }
}

function getBoundingBox(poly: Polygon): BBox {
    let minX = Number.POSITIVE_INFINITY,
        minY = Number.POSITIVE_INFINITY,
        maxX = Number.NEGATIVE_INFINITY,
        maxY = Number.NEGATIVE_INFINITY
    for (const p of poly.points) {
        if (p.x < minX) minX = p.x
        if (p.y < minY) minY = p.y
        if (p.x > maxX) maxX = p.x
        if (p.y > maxY) maxY = p.y
    }
    return { minX, minY, maxX, maxY }
}

function getCentroid(poly: Polygon): Point {
    const pts = poly.points
    let a = 0,
        cx = 0,
        cy = 0
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const p = pts[i],
            q = pts[j]
        const f = p.x * q.y - q.x * p.y
        a += f
        cx += (p.x + q.x) * f
        cy += (p.y + q.y) * f
    }
    a *= 0.5
    if (Math.abs(a) < 1e-9) {
        const b = getBoundingBox(poly)
        return { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 }
    }
    return { x: cx / (6 * a), y: cy / (6 * a) }
}

function normalizePolygon(poly: Polygon): Polygon {
    const pts = [...poly.points]
    if (pts.length > 1) {
        const a = pts[0],
            b = pts[pts.length - 1]
        if (a.x === b.x && a.y === b.y) pts.pop()
    }
    return { points: pts }
}

function rectPolygon(rectX: number, rectY: number, w: number, h: number): Polygon {
    return {
        points: [
            { x: rectX, y: rectY },
            { x: rectX + w, y: rectY },
            { x: rectX + w, y: rectY + h },
            { x: rectX, y: rectY + h },
        ],
    }
}

function area2(poly: Polygon): number {
    const pts = poly.points
    let a = 0
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        a += pts[j].x * pts[i].y - pts[i].x * pts[j].y
    }
    return Math.abs(a) * 0.5
}

function approxEqual(a: number, b: number, eps: number): boolean {
    return Math.abs(a - b) < eps
}

function rotatePolygon(poly: Polygon, center: Point, theta: number): Polygon {
    const cos = Math.cos(theta),
        sin = Math.sin(theta)
    const pts = poly.points.map((p) => {
        const dx = p.x - center.x,
            dy = p.y - center.y
        return { x: center.x + dx * cos - dy * sin, y: center.y + dx * sin + dy * cos }
    })
    return { points: pts }
}

function polygonWithin(inner: Polygon, outer: Polygon): boolean {
    return inner.points.every((p) => pointInPolygon(p, outer))
}

function pointInPolygon(pt: Point, poly: Polygon): boolean {
    let inside = false
    const pts = poly.points
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const xi = pts[i].x,
            yi = pts[i].y
        const xj = pts[j].x,
            yj = pts[j].y
        const intersect = yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi
        if (intersect) inside = !inside
    }
    return inside
}

// ------------------- Martinez polygon clipping -------------------

function martinezClip(subject: Polygon, clip: Polygon): Polygon | null {
    try {
        // Convert our polygon format to martinez format
        const subjectCoords = polygonToMartinez(subject)
        const clipCoords = polygonToMartinez(clip)

        // Perform intersection using martinez
        const result = martinez.intersection(subjectCoords, clipCoords)

        // Martinez returns an array of polygons (multipolygon)
        // We take the largest one by area
        if (!result || result.length === 0) return null

        let largestPoly: Polygon | null = null
        let largestArea = 0

        for (const multiPoly of result) {
            // Each multiPoly is an array of rings (first is outer, rest are holes)
            // For simplicity, we only use the outer ring
            if (multiPoly.length === 0) continue
            const outerRing = multiPoly[0]
            const poly = martinezToPolygon(outerRing)
            const a = area2(poly)
            if (a > largestArea) {
                largestArea = a
                largestPoly = poly
            }
        }

        return largestPoly
    } catch (error) {
        console.error("[v0] Martinez clipping error:", error)
        return null
    }
}

function polygonToMartinez(poly: Polygon): number[][][] {
    // Martinez format: [[[x1, y1], [x2, y2], ...]]
    // Close the ring by adding the first point at the end if not already closed
    const points = [...poly.points]
    const first = points[0]
    const last = points[points.length - 1]
    if (first.x !== last.x || first.y !== last.y) {
        points.push(first)
    }
    return [points.map((p) => [p.x, p.y])]
}

function martinezToPolygon(ring: number[][]): Polygon {
    // Convert martinez ring back to our polygon format
    // Remove the last point if it's a duplicate of the first (closing point)
    const points = ring.map(([x, y]) => ({ x, y }))
    if (points.length > 1) {
        const first = points[0]
        const last = points[points.length - 1]
        if (first.x === last.x && first.y === last.y) {
            points.pop()
        }
    }
    return { points }
}

// Keep the old Sutherland-Hodgman implementation as fallback (commented out)
/*
function suthHodgClip(subject: Polygon, clip: Polygon): Polygon | null {
  let output = subject.points
  const clipPts = clip.points
  for (let i = 0, j = clipPts.length - 1; i < clipPts.length; j = i++) {
    const A = clipPts[j],
      B = clipPts[i]
    const input = output
    if (input.length === 0) return null
    output = []
    for (let k = 0, l = input.length - 1; k < input.length; l = k++) {
      const P = input[l],
        Q = input[k]
      const insideQ = isInside(Q, A, B)
      const insideP = isInside(P, A, B)
      if (insideQ) {
        if (!insideP) output.push(intersection(P, Q, A, B))
        output.push(Q)
      } else if (insideP) {
        output.push(intersection(P, Q, A, B))
      }
    }
  }
  if (output.length < 3) return null
  return { points: output }
}

function isInside(P: Point, A: Point, B: Point): boolean {
  return cross(sub(B, A), sub(P, A)) >= -1e-9
}

function sub(a: Point, b: Point): Point {
  return { x: a.x - b.x, y: a.y - b.y }
}
function cross(a: Point, b: Point): number {
  return a.x * b.y - a.y * b.x
}

function intersection(P: Point, Q: Point, A: Point, B: Point): Point {
  const r = sub(Q, P)
  const s = sub(B, A)
  const rxs = cross(r, s)
  const AP = sub(P, A)
  if (Math.abs(rxs) < 1e-12) {
    return { x: (P.x + Q.x) / 2, y: (P.y + Q.y) / 2 }
  }
  const t = cross(s, AP) / rxs
  return { x: P.x + t * r.x, y: P.y + t * r.y }
}
*/
