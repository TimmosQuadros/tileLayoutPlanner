"use client"

import { useTilePlanner } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card } from "@/components/ui/card"
import { Ruler, Grid3x3, Trash2, MapPin } from "lucide-react"
import { useState } from "react"

export function ControlPanel() {
    const {
        tileDimensions,
        pattern,
        isDrawing,
        polygon,
        firstPointCoords,
        setTileDimensions,
        setPattern,
        clearPolygon,
        closePolygon,
        setFirstPointCoords,
    } = useTilePlanner()

    const [firstX, setFirstX] = useState("")
    const [firstY, setFirstY] = useState("")

    const handleSetFirstPoint = () => {
        const x = Number(firstX)
        const y = Number(firstY)
        if (!isNaN(x) && !isNaN(y)) {
            setFirstPointCoords({ x, y })
        }
    }

    const handleClearFirstPoint = () => {
        setFirstX("")
        setFirstY("")
        setFirstPointCoords(null)
    }

    return (
        <div className="flex h-full max-h-screen flex-col gap-6 overflow-y-auto p-6">
            {/* Header */}
            <div>
                <h1 className="text-balance text-2xl font-semibold tracking-tight text-foreground">Tile Layout Planner</h1>
                <p className="mt-1 text-pretty text-sm text-muted-foreground">Draw your work area and configure tile layout</p>
            </div>

            {/* Drawing Instructions */}
            <Card className="border-primary/20 bg-primary/5 p-4">
                <div className="flex items-start gap-3">
                    <Grid3x3 className="mt-0.5 h-5 w-5 text-primary" />
                    <div className="flex-1">
                        <p className="text-sm font-medium text-card-foreground">{isDrawing ? "Drawing Mode" : "Ready to Draw"}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                            {isDrawing
                                ? "Click to add points. Points snap to grid corners."
                                : "Click on the canvas to start drawing your work area."}
                        </p>
                    </div>
                </div>
            </Card>

            {!isDrawing && !polygon && (
                <div className="space-y-3">
                    <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        <h2 className="text-sm font-semibold text-foreground">First Point (Optional)</h2>
                    </div>
                    <p className="text-xs text-muted-foreground">Set exact coordinates for the first point</p>
                    <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="firstX" className="text-xs text-muted-foreground">
                                X (px)
                            </Label>
                            <Input
                                id="firstX"
                                type="number"
                                value={firstX}
                                onChange={(e) => setFirstX(e.target.value)}
                                placeholder="0"
                                className="h-9"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="firstY" className="text-xs text-muted-foreground">
                                Y (px)
                            </Label>
                            <Input
                                id="firstY"
                                type="number"
                                value={firstY}
                                onChange={(e) => setFirstY(e.target.value)}
                                placeholder="0"
                                className="h-9"
                            />
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <Button onClick={handleSetFirstPoint} size="sm" className="flex-1" disabled={!firstX || !firstY}>
                            Set First Point
                        </Button>
                        {firstPointCoords && (
                            <Button onClick={handleClearFirstPoint} size="sm" variant="outline">
                                Clear
                            </Button>
                        )}
                    </div>
                    {firstPointCoords && (
                        <p className="text-xs text-primary">
                            First point set to ({firstPointCoords.x}, {firstPointCoords.y})
                        </p>
                    )}
                </div>
            )}

            {/* Tile Dimensions */}
            <div className="space-y-4">
                <div className="flex items-center gap-2">
                    <Ruler className="h-4 w-4 text-muted-foreground" />
                    <h2 className="text-sm font-semibold text-foreground">Tile Dimensions</h2>
                </div>

                <div className="space-y-3">
                    <div className="space-y-1.5">
                        <Label htmlFor="length" className="text-xs text-muted-foreground">
                            Length (mm)
                        </Label>
                        <Input
                            id="length"
                            type="number"
                            value={tileDimensions.length}
                            onChange={(e) =>
                                setTileDimensions(Number(e.target.value), tileDimensions.width, tileDimensions.groutWidth)
                            }
                            className="h-9"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="width" className="text-xs text-muted-foreground">
                            Width (mm)
                        </Label>
                        <Input
                            id="width"
                            type="number"
                            value={tileDimensions.width}
                            onChange={(e) =>
                                setTileDimensions(tileDimensions.length, Number(e.target.value), tileDimensions.groutWidth)
                            }
                            className="h-9"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="grout" className="text-xs text-muted-foreground">
                            Grout Width (mm)
                        </Label>
                        <Input
                            id="grout"
                            type="number"
                            value={tileDimensions.groutWidth}
                            onChange={(e) => setTileDimensions(tileDimensions.length, tileDimensions.width, Number(e.target.value))}
                            className="h-9"
                        />
                    </div>
                </div>
            </div>

            {/* Tile Pattern */}
            <div className="space-y-3">
                <h2 className="text-sm font-semibold text-foreground">Tile Pattern</h2>
                <div className="grid grid-cols-1 gap-2">
                    <Button
                        variant={pattern === "stack" ? "default" : "outline"}
                        onClick={() => setPattern("stack")}
                        className="justify-start"
                    >
                        Stack Bond
                    </Button>
                    <Button
                        variant={pattern === "half-bond" ? "default" : "outline"}
                        onClick={() => setPattern("half-bond")}
                        className="justify-start"
                    >
                        Half Bond (Offset)
                    </Button>
                    <Button
                        variant={pattern === "diagonal" ? "default" : "outline"}
                        onClick={() => setPattern("diagonal")}
                        className="justify-start"
                    >
                        Diagonal 45°
                    </Button>
                </div>
            </div>

            {/* Actions */}
            <div className="mt-auto space-y-2">
                {isDrawing && polygon && polygon.points.length >= 3 && (
                    <Button onClick={closePolygon} className="w-full">
                        Close Polygon
                    </Button>
                )}
                {polygon && (
                    <Button variant="outline" onClick={clearPolygon} className="w-full bg-transparent">
                        <Trash2 className="mr-2 h-4 w-4" />
                        Clear & Restart
                    </Button>
                )}
            </div>
        </div>
    )
}
