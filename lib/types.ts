// Core data types for the tile planner

export interface Point {
    x: number
    y: number
}

export interface Polygon {
    points: Point[]
}

export interface TileDimensions {
    length: number // mm
    width: number // mm
    groutWidth: number // mm
}

export type TilePattern = "stack" | "half-bond" | "diagonal"

export interface Tile {
    id: string
    corners: Point[] // 4 corners of the tile in canvas coordinates
    isFull: boolean // true if fully inside polygon, false if cut
    cutEdges?: CutEdge[] // only for cut tiles
}

export interface CutEdge {
    start: Point
    end: Point
    length: number // mm
    angle: number // degrees
}

export interface AppState {
    // Drawing state
    polygon: Polygon | null
    isDrawing: boolean

    // Tile configuration
    tileDimensions: TileDimensions
    pattern: TilePattern

    // Calculated tiles
    tiles: Tile[]

    // UI state
    selectedTileId: string | null
    scale: number // pixels per mm
}
