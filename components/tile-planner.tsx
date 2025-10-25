"use client"

import { DrawingCanvas } from "./drawing-canvas"
import { ControlPanel } from "./control-panel"
import { TileDetails } from "./tile-details"
import { TileSummary } from "./tile-summary"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { PanelLeftClose, PanelLeftOpen } from "lucide-react"

export function TilePlanner() {
    const [isControlPanelOpen, setIsControlPanelOpen] = useState(true)

    return (
        <div className="flex h-full w-full flex-col lg:flex-row">
            {/* Left sidebar - Controls */}
            {isControlPanelOpen && (
                <aside className="w-full border-b border-border bg-card lg:w-80 lg:border-b-0 lg:border-r">
                    <ControlPanel />
                </aside>
            )}

            <Button
                size="icon"
                variant="secondary"
                className="absolute left-4 top-4 z-20"
                onClick={() => setIsControlPanelOpen(!isControlPanelOpen)}
                title={isControlPanelOpen ? "Hide Control Panel" : "Show Control Panel"}
            >
                {isControlPanelOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
            </Button>

            {/* Main canvas area */}
            <div className="relative flex-1">
                <TileSummary />
                <DrawingCanvas />
            </div>

            {/* Right sidebar - Tile details (conditional) */}
            <TileDetails />
        </div>
    )
}
