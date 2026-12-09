import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { colors, getAnimationGradient, getHexagonStroke, hexToRgba } from "../../utils/colorConfig";
import { getSiteLook } from "../../utils/siteLook";

/**
 * HexagonPattern component - SVG hexagon pattern overlay
 */
const HexagonPattern = React.memo(() => {
    return (
        <div className="absolute inset-0 z-0 opacity-5 overflow-hidden pointer-events-none">
            <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
                <defs>
                    <pattern id="hexagons" width="50" height="43.4" patternUnits="userSpaceOnUse" patternTransform="scale(5)">
                        <path d="M25,3.4 L45,17 L45,43.4 L25,56.7 L5,43.4 L5,17 L25,3.4 z" stroke={getHexagonStroke()} strokeWidth="0.6" fill="none" />
                    </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#hexagons)" />
            </svg>
        </div>
    );
});

/**
 * AnimatedBackground component - Provides the Block52 blue animated background
 * with mouse tracking, hexagon pattern overlay, and gradient animations
 */
/** The Flagship look's page backdrop: violet-black with two slow aurora glows. */
const FlagshipBackdrop: React.FC = () => (
    <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden" style={{ background: "#07060d" }} aria-hidden="true" data-part="animated-background">
        <div className="absolute rounded-full" style={{ width: 640, height: 640, left: "8%", top: -200, background: "#6d28d9", filter: "blur(110px)", opacity: 0.4 }} />
        <div className="absolute rounded-full" style={{ width: 520, height: 520, right: -140, top: "35%", background: "#1d4ed8", filter: "blur(110px)", opacity: 0.28 }} />
    </div>
);

/** The page backdrop: the flagship one in the Flagship look, else the classic animated one. */
export const AnimatedBackground: React.FC = () => (getSiteLook() === "flagship" ? <FlagshipBackdrop /> : <ClassicAnimatedBackground />);

const ClassicAnimatedBackground: React.FC = () => {
    // Add state for mouse position
    const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
    
    // Add a ref for the animation frame ID
    const animationFrameRef = useRef<number | undefined>(undefined);

    // Add effect to track mouse movement - throttled to reduce re-renders
    const handleMouseMove = useCallback((e: MouseEvent) => {
        if (!animationFrameRef.current) {
            animationFrameRef.current = requestAnimationFrame(() => {
                const x = Math.round((e.clientX / window.innerWidth) * 100);
                const y = Math.round((e.clientY / window.innerHeight) * 100);
                // Only update if position changed significantly (2% threshold)
                setMousePosition(prev => {
                    if (Math.abs(prev.x - x) > 2 || Math.abs(prev.y - y) > 2) {
                        return { x, y };
                    }
                    return prev;
                });
                animationFrameRef.current = undefined;
            });
        }
    }, []);

    useEffect(() => {
        window.addEventListener("mousemove", handleMouseMove);
        return () => {
            window.removeEventListener("mousemove", handleMouseMove);
            if (animationFrameRef.current) {
                cancelAnimationFrame(animationFrameRef.current);
            }
        };
    }, [handleMouseMove]);

    // Memoized background styles to prevent re-renders
    const backgroundStyle1 = useMemo(
        () => ({
            backgroundImage: getAnimationGradient(mousePosition.x, mousePosition.y),
            backgroundColor: colors.table.bgBase,
            filter: "blur(40px)"
        }),
        [mousePosition.x, mousePosition.y]
    );

    const backgroundStyle2 = useMemo(
        () => ({
            backgroundImage: `
            repeating-linear-gradient(
                ${45 + mousePosition.x / 10}deg,
                ${hexToRgba(colors.animation.color2, 0.1)} 0%,
                ${hexToRgba(colors.animation.color1, 0.1)} 25%,
                ${hexToRgba(colors.animation.color4, 0.1)} 50%,
                ${hexToRgba(colors.animation.color5, 0.1)} 75%,
                ${hexToRgba(colors.animation.color2, 0.1)} 100%
            )
        `,
            backgroundSize: "400% 400%",
            animation: "gradient 15s ease infinite"
        }),
        [mousePosition.x]
    );

    const backgroundStyle3 = useMemo(
        () => ({
            backgroundImage: `linear-gradient(90deg, rgba(0,0,0,0) 0%, ${hexToRgba(colors.brand.primary, 0.1)} 25%, rgba(0,0,0,0) 50%, ${hexToRgba(
                colors.brand.primary,
                0.1
            )} 75%, rgba(0,0,0,0) 100%)`,
            backgroundSize: "200% 100%",
            animation: "shimmer 8s infinite linear"
        }),
        []
    );

    return (
        <>
            {/* Background animations */}
            <div className="fixed inset-0 z-0" style={backgroundStyle1} />

            {/* Add hexagon pattern overlay */}
            <HexagonPattern />

            {/* Animated pattern overlay */}
            <div className="fixed inset-0 z-0 opacity-20" style={backgroundStyle2} />

            {/* Moving light animation */}
            <div className="fixed inset-0 z-0 opacity-30" style={backgroundStyle3} />
        </>
    );
};
