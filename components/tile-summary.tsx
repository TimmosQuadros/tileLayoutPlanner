"use client"

import type React from "react"

import { useTilePlanner } from "@/lib/store"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Package, Scissors, Grid3x3, Percent, X, GripVertical } from "lucide-react"
import { useState, useRef, useEffect } from "react"

export function TileSummary() {
    const { tiles, tileDimensions } = useTilePlanner()
    const [isVisible, setIsVisible] = useState(true)
    const [position, setPosition] = useState({ x: 24, y: 24 })
    const [isDragging, setIsDragging] = useState(false)
    const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })
    const cardRef = useRef<HTMLDivElement>(null)

    const fullTiles = tiles.filter((t) => t.isFull).length
    const cutTiles = tiles.filter((t) => !t.isFull).length
    const totalTiles = tiles.length
    const wastePercentage = totalTiles > 0 ? ((cutTiles / totalTiles) * 100).toFixed(1) : "0"

    const handleMouseDown = (e: React.MouseEvent) => {
        if (cardRef.current) {
            const rect = cardRef.current.getBoundingClientRect()
            setDragOffset({
                x: e.clientX - rect.left,
                y: e.clientY - rect.top,
            })
            setIsDragging(true)
        }
    }

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (isDragging) {
                setPosition({
                    x: e.clientX - dragOffset.x,
                    y: e.clientY - dragOffset.y,
                })
            }
        }

        const handleMouseUp = () => {
            setIsDragging(false)
        }

        document.addEventListener("mousemove", handleMouseMove)
        document.addEventListener("mouseup", handleMouseUp)

        return () => {
            document.removeEventListener("mousemove", handleMouseMove)
            document.removeEventListener("mouseup", handleMouseUp)
        }
    }, [isDragging, dragOffset])

    if (!isVisible) {
        return (
            <Button size="sm" variant="secondary" className="absolute left-6 top-6 z-10" onClick={() => setIsVisible(true)}>
                <Grid3x3 className="mr-2 h-4 w-4" />
                Show Summary
            </Button>
        )
    }

    if (tiles.length === 0) return null

    return (
        <div
            ref={cardRef}
            className="absolute z-10 w-72"
            style={{
                left: `${position.x}px`,
                top: `${position.y}px`,
                cursor: isDragging ? "grabbing" : "default",
            }}
        >
            <Card className="border-border/50 bg-card/95 p-4 shadow-lg backdrop-blur-sm">
                <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <GripVertical
                            className="h-4 w-4 cursor-grab text-muted-foreground active:cursor-grabbing"
                            onMouseDown={handleMouseDown}
                        />
                        <Grid3x3 className="h-4 w-4 text-primary" />
                        <h3 className="text-sm font-semibold text-foreground">Tile Summary</h3>
                    </div>
                    <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => setIsVisible(false)}>
                        <X className="h-3 w-3" />
                    </Button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5">
                            <Package className="h-3.5 w-3.5 text-muted-foreground" />
                            <p className="text-xs text-muted-foreground">Total Tiles</p>
                        </div>
                        <p className="text-xl font-semibold text-foreground">{totalTiles}</p>
                    </div>

                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5">
                            <Scissors className="h-3.5 w-3.5 text-muted-foreground" />
                            <p className="text-xs text-muted-foreground">Cut Tiles</p>
                        </div>
                        <p className="text-xl font-semibold text-accent">{cutTiles}</p>
                    </div>

                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5">
                            <Package className="h-3.5 w-3.5 text-muted-foreground" />
                            <p className="text-xs text-muted-foreground">Full Tiles</p>
                        </div>
                        <p className="text-xl font-semibold text-primary">{fullTiles}</p>
                    </div>

                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5">
                            <Percent className="h-3.5 w-3.5 text-muted-foreground" />
                            <p className="text-xs text-muted-foreground">Waste</p>
                        </div>
                        <p className="text-xl font-semibold text-foreground">{wastePercentage}%</p>
                    </div>
                </div>

                <div className="mt-3 border-t border-border pt-3">
                    <p className="text-xs text-muted-foreground">
                        Tile size: {tileDimensions.length} × {tileDimensions.width} mm
                    </p>
                </div>
            </Card>
        </div>
    )
}
