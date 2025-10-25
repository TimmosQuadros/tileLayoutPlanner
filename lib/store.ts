import { create } from "zustand"
import type { AppState, Point, TilePattern } from "./types"
import { calculateTileLayout } from "./tile-calculator"

interface TilePlannerStore extends AppState {
    zoom: number
    panOffset: { x: number; y: number }
    firstPointCoords: { x: number; y: number } | null
    // Actions
    addPoint: (point: Point) => void
    closePolygon: () => void
    clearPolygon: () => void
    setTileDimensions: (length: number, width: number, groutWidth: number) => void
    setPattern: (pattern: TilePattern) => void
    calculateTiles: () => void
    selectTile: (tileId: string | null) => void
    setScale: (scale: number) => void
    setZoom: (zoom: number) => void
    setPanOffset: (offset: { x: number; y: number }) => void
    resetView: () => void
    setFirstPointCoords: (coords: { x: number; y: number } | null) => void
}

export const useTilePlanner = create<TilePlannerStore>((set, get) => ({
    // Initial state
    polygon: null,
    isDrawing: false,
    tileDimensions: {
        length: 600,
        width: 300,
        groutWidth: 3,
    },
    pattern: "stack",
    tiles: [],
    selectedTileId: null,
    scale: 0.5, // 0.5 pixels per mm (1mm = 0.5px)
    zoom: 1,
    panOffset: { x: 0, y: 0 },
    firstPointCoords: null,

    // Actions
    addPoint: (point) => {
        const { polygon, isDrawing, firstPointCoords } = get()

        if (!isDrawing) {
            const firstPoint = firstPointCoords || point
            set({
                polygon: { points: [firstPoint] },
                isDrawing: true,
                firstPointCoords: null,
            })
        } else if (polygon) {
            set({
                polygon: { points: [...polygon.points, point] },
            })
        }
    },

    closePolygon: () => {
        const { polygon } = get()
        if (polygon && polygon.points.length >= 3) {
            set({ isDrawing: false })
            get().calculateTiles()
        }
    },

    clearPolygon: () => {
        set({
            polygon: null,
            isDrawing: false,
            tiles: [],
            selectedTileId: null,
            firstPointCoords: null,
        })
    },

    setTileDimensions: (length, width, groutWidth) => {
        set({
            tileDimensions: { length, width, groutWidth },
        })
        const { polygon } = get()
        if (polygon && !get().isDrawing) {
            get().calculateTiles()
        }
    },

    setPattern: (pattern) => {
        set({ pattern })
        const { polygon } = get()
        if (polygon && !get().isDrawing) {
            get().calculateTiles()
        }
    },

    calculateTiles: () => {
        const { polygon, tileDimensions, pattern, scale } = get()

        if (!polygon || polygon.points.length < 3) {
            console.log("[v0] Cannot calculate tiles: invalid polygon")
            set({ tiles: [] })
            return
        }

        console.log("[v0] Calculating tiles with pattern:", pattern)
        const tiles = calculateTileLayout(polygon, tileDimensions, pattern, scale)
        console.log("[v0] Generated", tiles.length, "tiles")

        set({ tiles })
    },

    selectTile: (tileId) => {
        set({ selectedTileId: tileId })
    },

    setScale: (scale) => {
        set({ scale })
    },

    setZoom: (zoom) => {
        set({ zoom: Math.max(0.1, Math.min(10, zoom)) })
    },

    setPanOffset: (offset) => {
        set({ panOffset: offset })
    },

    resetView: () => {
        set({ zoom: 1, panOffset: { x: 0, y: 0 } })
    },

    setFirstPointCoords: (coords) => {
        set({ firstPointCoords: coords })
    },
}))
