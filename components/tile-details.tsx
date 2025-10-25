"use client"

import { useTilePlanner } from "@/lib/store"
import { Card } from "@/components/ui/card"
import { X, Ruler, Scissors, CheckCircle2, AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

export function TileDetails() {
    const { selectedTileId, tiles, selectTile, tileDimensions, scale } = useTilePlanner()

    const selectedTile = tiles.find((t) => t.id === selectedTileId)

    if (!selectedTile) return null

    // Calculate tile area
    const tileArea = (tileDimensions.length * tileDimensions.width) / 1000000 // Convert to m²

    // Calculate perimeter of tile
    const calculatePerimeter = () => {
        let perimeter = 0
        for (let i = 0; i < selectedTile.corners.length; i++) {
            const start = selectedTile.corners[i]
            const end = selectedTile.corners[(i + 1) % selectedTile.corners.length]
            const distance = Math.sqrt(Math.pow(end.x - start.x, 2) + Math.pow(end.y - start.y, 2))
            perimeter += distance / scale
        }
        return perimeter
    }

    const perimeter = calculatePerimeter()

    return (
        <aside className="absolute right-0 top-0 z-10 h-full w-80 border-l border-border bg-card/95 shadow-xl backdrop-blur-sm">
            <div className="flex h-full flex-col">
                {/* Header */}
                <div className="flex items-start justify-between border-b border-border p-6">
                    <div className="flex-1">
                        <div className="flex items-center gap-2">
                            <h2 className="text-lg font-semibold text-foreground">Tile Details</h2>
                            <Badge variant={selectedTile.isFull ? "default" : "secondary"} className="text-xs">
                                {selectedTile.isFull ? "Full" : "Cut"}
                            </Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">ID: {selectedTile.id}</p>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => selectTile(null)} className="h-8 w-8 shrink-0">
                        <X className="h-4 w-4" />
                    </Button>
                </div>

                {/* Content */}
                <div className="flex-1 space-y-6 overflow-y-auto p-6">
                    {/* Status */}
                    <div>
                        <div className="mb-3 flex items-center gap-2">
                            {selectedTile.isFull ? (
                                <CheckCircle2 className="h-4 w-4 text-primary" />
                            ) : (
                                <AlertTriangle className="h-4 w-4 text-accent" />
                            )}
                            <h3 className="text-sm font-semibold text-foreground">Status</h3>
                        </div>
                        <Card className="bg-muted/50 p-3">
                            <p className="text-sm text-foreground">
                                {selectedTile.isFull
                                    ? "This tile fits completely within the work area and requires no cutting."
                                    : "This tile extends beyond the work area and requires cutting to fit."}
                            </p>
                        </Card>
                    </div>

                    {/* Dimensions */}
                    <div>
                        <div className="mb-3 flex items-center gap-2">
                            <Ruler className="h-4 w-4 text-muted-foreground" />
                            <h3 className="text-sm font-semibold text-foreground">Dimensions</h3>
                        </div>
                        <div className="space-y-2">
                            <Card className="p-3">
                                <div className="flex items-baseline justify-between">
                                    <span className="text-xs text-muted-foreground">Length</span>
                                    <div className="flex items-baseline gap-1">
                                        <span className="text-lg font-semibold text-foreground">{tileDimensions.length}</span>
                                        <span className="text-xs text-muted-foreground">mm</span>
                                    </div>
                                </div>
                            </Card>
                            <Card className="p-3">
                                <div className="flex items-baseline justify-between">
                                    <span className="text-xs text-muted-foreground">Width</span>
                                    <div className="flex items-baseline gap-1">
                                        <span className="text-lg font-semibold text-foreground">{tileDimensions.width}</span>
                                        <span className="text-xs text-muted-foreground">mm</span>
                                    </div>
                                </div>
                            </Card>
                            <Card className="p-3">
                                <div className="flex items-baseline justify-between">
                                    <span className="text-xs text-muted-foreground">Area</span>
                                    <div className="flex items-baseline gap-1">
                                        <span className="text-lg font-semibold text-foreground">{tileArea.toFixed(4)}</span>
                                        <span className="text-xs text-muted-foreground">m²</span>
                                    </div>
                                </div>
                            </Card>
                            <Card className="p-3">
                                <div className="flex items-baseline justify-between">
                                    <span className="text-xs text-muted-foreground">Perimeter</span>
                                    <div className="flex items-baseline gap-1">
                                        <span className="text-lg font-semibold text-foreground">{perimeter.toFixed(1)}</span>
                                        <span className="text-xs text-muted-foreground">mm</span>
                                    </div>
                                </div>
                            </Card>
                        </div>
                    </div>

                    {/* Cut Edges */}
                    {!selectedTile.isFull && selectedTile.cutEdges && selectedTile.cutEdges.length > 0 && (
                        <div>
                            <div className="mb-3 flex items-center gap-2">
                                <Scissors className="h-4 w-4 text-accent" />
                                <h3 className="text-sm font-semibold text-foreground">Cut Instructions</h3>
                            </div>
                            <div className="space-y-2">
                                {selectedTile.cutEdges.map((edge, i) => {
                                    const edgeLengthMm = edge.length / scale

                                    return (
                                        <Card key={i} className="border-accent/20 bg-accent/5 p-3">
                                            <div className="mb-2 flex items-center justify-between">
                                                <span className="text-xs font-medium text-foreground">Cut {i + 1}</span>
                                                <Badge variant="outline" className="text-xs">
                                                    Required
                                                </Badge>
                                            </div>
                                            <div className="space-y-1.5">
                                                <div className="flex items-baseline justify-between">
                                                    <span className="text-xs text-muted-foreground">Length</span>
                                                    <div className="flex items-baseline gap-1">
                                                        <span className="text-base font-semibold text-foreground">{edgeLengthMm.toFixed(1)}</span>
                                                        <span className="text-xs text-muted-foreground">mm</span>
                                                    </div>
                                                </div>
                                                <div className="flex items-baseline justify-between">
                                                    <span className="text-xs text-muted-foreground">Angle</span>
                                                    <div className="flex items-baseline gap-1">
                                                        <span className="text-base font-semibold text-foreground">{edge.angle.toFixed(1)}</span>
                                                        <span className="text-xs text-muted-foreground">degrees</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </Card>
                                    )
                                })}
                            </div>
                        </div>
                    )}

                    {/* Corner Coordinates */}
                    <div>
                        <h3 className="mb-3 text-sm font-semibold text-foreground">Corner Positions</h3>
                        <div className="space-y-2">
                            {selectedTile.corners.map((corner, i) => (
                                <Card key={i} className="bg-muted/30 p-2.5">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs text-muted-foreground">Corner {i + 1}</span>
                                        <span className="font-mono text-xs text-foreground">
                      ({corner.x.toFixed(0)}, {corner.y.toFixed(0)})
                    </span>
                                    </div>
                                </Card>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </aside>
    )
}
