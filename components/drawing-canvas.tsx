"use client"

import type React from "react"

import { useRef, useEffect, useState } from "react"
import { useTilePlanner } from "@/lib/store"
import { ZoomIn, ZoomOut, Maximize2 } from "lucide-react"
import { Button } from "@/components/ui/button"

export function DrawingCanvas() {
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const [hoveredTileId, setHoveredTileId] = useState<string | null>(null)
    const [isPanning, setIsPanning] = useState(false)
    const [panStart, setPanStart] = useState<{ x: number; y: number } | null>(null)
    const [hoverCoords, setHoverCoords] = useState<{ x: number; y: number } | null>(null)
    const {
        polygon,
        isDrawing,
        tiles,
        selectedTileId,
        scale,
        zoom,
        panOffset,
        addPoint,
        selectTile,
        setZoom,
        setPanOffset,
        resetView,
    } = useTilePlanner()

    const screenToCanvas = (screenX: number, screenY: number) => {
        return {
            x: (screenX - panOffset.x) / zoom,
            y: (screenY - panOffset.y) / zoom,
        }
    }

    const snapToGrid = (point: { x: number; y: number }, gridSize: number) => {
        return {
            x: Math.round(point.x / gridSize) * gridSize,
            y: Math.round(point.y / gridSize) * gridSize,
        }
    }

    const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
        e.preventDefault()
        const canvas = canvasRef.current
        if (!canvas) return

        const rect = canvas.getBoundingClientRect()
        const mouseX = e.clientX - rect.left
        const mouseY = e.clientY - rect.top

        // Zoom in or out
        const zoomDelta = e.deltaY > 0 ? 0.9 : 1.1
        const newZoom = zoom * zoomDelta

        // Adjust pan to zoom towards mouse position
        const newPanX = mouseX - (mouseX - panOffset.x) * zoomDelta
        const newPanY = mouseY - (mouseY - panOffset.y) * zoomDelta

        setZoom(newZoom)
        setPanOffset({ x: newPanX, y: newPanY })
    }

    const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
        // Middle mouse button or Shift+left click for panning
        if (e.button === 1 || (e.button === 0 && e.shiftKey)) {
            e.preventDefault()
            setIsPanning(true)
            setPanStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y })
            return
        }

        // Right-click for panning
        if (e.button === 2) {
            e.preventDefault()
            setIsPanning(true)
            setPanStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y })
            return
        }

        // Left-click for panning when polygon is closed (not drawing)
        if (e.button === 0 && !isDrawing && polygon) {
            const canvas = canvasRef.current
            if (!canvas) return

            const rect = canvas.getBoundingClientRect()
            const screenX = e.clientX - rect.left
            const screenY = e.clientY - rect.top
            const { x, y } = screenToCanvas(screenX, screenY)

            // Check if clicking on a tile
            let clickedTile = false
            for (const tile of tiles) {
                if (isPointInTile({ x, y }, tile.corners)) {
                    clickedTile = true
                    break
                }
            }

            // If not clicking on a tile, enable panning
            if (!clickedTile) {
                setIsPanning(true)
                setPanStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y })
            }
        }
    }

    const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current
        if (!canvas) return

        const rect = canvas.getBoundingClientRect()
        const screenX = e.clientX - rect.left
        const screenY = e.clientY - rect.top
        const { x, y } = screenToCanvas(screenX, screenY)

        const baseGridSize = 50
        const snapped = snapToGrid({ x, y }, baseGridSize)
        setHoverCoords(snapped)

        if (isPanning && panStart) {
            setPanOffset({
                x: e.clientX - panStart.x,
                y: e.clientY - panStart.y,
            })
            return
        }

        if (!polygon || tiles.length === 0) return

        // Check if hovering over a tile
        for (const tile of tiles) {
            if (isPointInTile({ x, y }, tile.corners)) {
                setHoveredTileId(tile.id)
                return
            }
        }

        setHoveredTileId(null)
    }

    const handleMouseUp = () => {
        setIsPanning(false)
        setPanStart(null)
    }

    // Handle canvas click
    const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (isPanning) return

        const canvas = canvasRef.current
        if (!canvas) return

        const rect = canvas.getBoundingClientRect()
        const screenX = e.clientX - rect.left
        const screenY = e.clientY - rect.top
        const { x, y } = screenToCanvas(screenX, screenY)

        if (!isDrawing && polygon && tiles.length > 0) {
            // Check if click is on a tile
            for (const tile of tiles) {
                if (isPointInTile({ x, y }, tile.corners)) {
                    selectTile(tile.id)
                    return
                }
            }

            // Click outside tiles, deselect
            selectTile(null)
            return
        }

        if (!isDrawing && polygon) return // Polygon already closed

        const baseGridSize = 50
        const snappedPoint = snapToGrid({ x, y }, baseGridSize)
        addPoint(snappedPoint)
    }

    const isPointInTile = (point: { x: number; y: number }, corners: { x: number; y: number }[]): boolean => {
        let inside = false
        for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
            const xi = corners[i].x
            const yi = corners[i].y
            const xj = corners[j].x
            const yj = corners[j].y

            const intersect = yi > point.y !== yj > point.y && point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi

            if (intersect) inside = !inside
        }
        return inside
    }

    // Draw on canvas
    useEffect(() => {
        const canvas = canvasRef.current
        if (!canvas) return

        const ctx = canvas.getContext("2d")
        if (!ctx) return

        // Set canvas size
        canvas.width = canvas.offsetWidth
        canvas.height = canvas.offsetHeight

        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height)

        ctx.save()
        ctx.translate(panOffset.x, panOffset.y)
        ctx.scale(zoom, zoom)

        const baseGridSize = 50
        const gridSize = baseGridSize

        ctx.strokeStyle = "oklch(0.65 0.20 195 / 0.5)"
        ctx.lineWidth = 2 / zoom

        // X-axis
        ctx.beginPath()
        ctx.moveTo(-panOffset.x / zoom, 0)
        ctx.lineTo((canvas.width - panOffset.x) / zoom, 0)
        ctx.stroke()

        // Y-axis
        ctx.beginPath()
        ctx.moveTo(0, -panOffset.y / zoom)
        ctx.lineTo(0, (canvas.height - panOffset.y) / zoom)
        ctx.stroke()

        ctx.fillStyle = "oklch(0.65 0.20 195)"
        ctx.font = `600 ${14 / zoom}px monospace`
        ctx.fillText("X", (canvas.width - panOffset.x) / zoom - 30 / zoom, -10 / zoom)
        ctx.fillText("Y", 10 / zoom, -panOffset.y / zoom + 20 / zoom)

        // Draw grid
        ctx.strokeStyle = "rgba(255, 255, 255, 0.05)"
        ctx.lineWidth = 1 / zoom

        const startX = Math.floor(-panOffset.x / zoom / gridSize) * gridSize
        const startY = Math.floor(-panOffset.y / zoom / gridSize) * gridSize
        const endX = Math.ceil((canvas.width - panOffset.x) / zoom / gridSize) * gridSize
        const endY = Math.ceil((canvas.height - panOffset.y) / zoom / gridSize) * gridSize

        for (let x = startX; x <= endX; x += gridSize) {
            ctx.beginPath()
            ctx.moveTo(x, startY)
            ctx.lineTo(x, endY)
            ctx.stroke()
        }
        for (let y = startY; y <= endY; y += gridSize) {
            ctx.beginPath()
            ctx.moveTo(startX, y)
            ctx.lineTo(endX, y)
            ctx.stroke()
        }

        if (tiles.length > 0) {
            tiles.forEach((tile) => {
                const isSelected = tile.id === selectedTileId
                const isHovered = tile.id === hoveredTileId

                // Fill color based on tile type
                if (isSelected) {
                    ctx.fillStyle = tile.isFull ? "oklch(0.70 0.18 150 / 0.5)" : "oklch(0.75 0.20 60 / 0.5)"
                } else if (isHovered) {
                    ctx.fillStyle = tile.isFull ? "oklch(0.70 0.18 150 / 0.4)" : "oklch(0.75 0.20 60 / 0.4)"
                } else {
                    ctx.fillStyle = tile.isFull ? "oklch(0.70 0.18 150 / 0.25)" : "oklch(0.75 0.20 60 / 0.25)"
                }

                // Stroke color and width
                if (isSelected) {
                    ctx.strokeStyle = "oklch(0.65 0.20 195)"
                    ctx.lineWidth = 3 / zoom
                } else if (isHovered) {
                    ctx.strokeStyle = "oklch(0.95 0 0 / 0.5)"
                    ctx.lineWidth = 2 / zoom
                } else {
                    ctx.strokeStyle = "oklch(0.95 0 0 / 0.15)"
                    ctx.lineWidth = 1 / zoom
                }

                ctx.beginPath()
                ctx.moveTo(tile.corners[0].x, tile.corners[0].y)
                for (let i = 1; i < tile.corners.length; i++) {
                    ctx.lineTo(tile.corners[i].x, tile.corners[i].y)
                }
                ctx.closePath()
                ctx.fill()
                ctx.stroke()

                if (!tile.isFull && tile.cutEdges && tile.cutEdges.length > 0) {
                    ctx.strokeStyle = "oklch(0.75 0.20 60)"
                    ctx.lineWidth = 2 / zoom
                    ctx.setLineDash([5 / zoom, 5 / zoom])

                    tile.cutEdges.forEach((edge) => {
                        ctx.beginPath()
                        ctx.moveTo(edge.start.x, edge.start.y)
                        ctx.lineTo(edge.end.x, edge.end.y)
                        ctx.stroke()
                    })

                    ctx.setLineDash([])
                }
            })
        }

        // Draw polygon
        if (polygon && polygon.points.length > 0) {
            ctx.strokeStyle = "oklch(0.65 0.20 195)"
            ctx.fillStyle = tiles.length > 0 ? "transparent" : "oklch(0.65 0.20 195 / 0.1)"
            ctx.lineWidth = 3 / zoom

            ctx.beginPath()
            ctx.moveTo(polygon.points[0].x, polygon.points[0].y)
            for (let i = 1; i < polygon.points.length; i++) {
                ctx.lineTo(polygon.points[i].x, polygon.points[i].y)
            }
            if (!isDrawing) {
                ctx.closePath()
                if (tiles.length === 0) {
                    ctx.fill()
                }
            }
            ctx.stroke()

            // Draw points
            polygon.points.forEach((point, i) => {
                ctx.fillStyle = "oklch(0.65 0.20 195)"
                ctx.beginPath()
                ctx.arc(point.x, point.y, 6 / zoom, 0, Math.PI * 2)
                ctx.fill()

                // Draw point labels with coordinates
                ctx.fillStyle = "oklch(0.95 0 0)"
                ctx.font = `600 ${12 / zoom}px monospace`
                ctx.fillText(`${i + 1} (${point.x}, ${point.y})`, point.x + 12 / zoom, point.y - 10 / zoom)
            })
        }

        if (isDrawing && hoverCoords) {
            ctx.fillStyle = "oklch(0.65 0.20 195 / 0.5)"
            ctx.beginPath()
            ctx.arc(hoverCoords.x, hoverCoords.y, 8 / zoom, 0, Math.PI * 2)
            ctx.fill()

            // Draw crosshair at hover position
            ctx.strokeStyle = "oklch(0.65 0.20 195 / 0.5)"
            ctx.lineWidth = 1 / zoom
            ctx.setLineDash([5 / zoom, 5 / zoom])

            ctx.beginPath()
            ctx.moveTo(hoverCoords.x - 15 / zoom, hoverCoords.y)
            ctx.lineTo(hoverCoords.x + 15 / zoom, hoverCoords.y)
            ctx.stroke()

            ctx.beginPath()
            ctx.moveTo(hoverCoords.x, hoverCoords.y - 15 / zoom)
            ctx.lineTo(hoverCoords.x, hoverCoords.y + 15 / zoom)
            ctx.stroke()

            ctx.setLineDash([])
        }

        ctx.restore()

        ctx.save()
        ctx.fillStyle = "oklch(0.95 0 0 / 0.9)"
        ctx.font = "600 14px monospace"
        const scaleText = `Scale: ${(scale * zoom).toFixed(3)} px/mm | Zoom: ${(zoom * 100).toFixed(0)}%`
        const gridScaleText = `Grid: ${gridSize}px (${(gridSize / scale).toFixed(0)}mm)`
        ctx.fillText(scaleText, 16, canvas.height - 60)
        ctx.fillText(gridScaleText, 16, canvas.height - 40)

        // Show hover coordinates
        if (hoverCoords) {
            const coordText = `Cursor: (${hoverCoords.x}, ${hoverCoords.y})`
            ctx.fillText(coordText, 16, canvas.height - 20)
        }
        ctx.restore()
    }, [polygon, isDrawing, tiles, selectedTileId, hoveredTileId, zoom, panOffset, scale, hoverCoords])

    return (
        <div className="relative h-full w-full">
            <canvas
                ref={canvasRef}
                onClick={handleCanvasClick}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={() => {
                    setHoveredTileId(null)
                    setHoverCoords(null)
                    handleMouseUp()
                }}
                onWheel={handleWheel}
                onContextMenu={(e) => e.preventDefault()}
                className={`h-full w-full bg-background ${isPanning ? "cursor-grabbing" : isDrawing ? "cursor-crosshair" : "cursor-default"}`}
            />
            <div className="absolute bottom-4 right-4 flex flex-col gap-2">
                <Button size="icon" variant="secondary" onClick={() => setZoom(zoom * 1.2)} title="Zoom In">
                    <ZoomIn className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="secondary" onClick={() => setZoom(zoom * 0.8)} title="Zoom Out">
                    <ZoomOut className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="secondary" onClick={resetView} title="Reset View">
                    <Maximize2 className="h-4 w-4" />
                </Button>
            </div>
        </div>
    )
}
