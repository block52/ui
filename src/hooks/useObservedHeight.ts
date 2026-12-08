import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Track an element's height as it changes. Attach the returned ref to the
 * element; the height is 0 while it is not mounted.
 */
export function useObservedHeight<T extends HTMLElement>(): [(el: T | null) => void, number] {
    const [height, setHeight] = useState(0);
    const observer = useRef<ResizeObserver | null>(null);

    const ref = useCallback((el: T | null) => {
        observer.current?.disconnect();
        observer.current = null;
        if (!el) {
            setHeight(0);
            return;
        }
        setHeight(el.getBoundingClientRect().height);
        if (typeof ResizeObserver === "undefined") return;
        observer.current = new ResizeObserver(() => setHeight(el.getBoundingClientRect().height));
        observer.current.observe(el);
    }, []);

    useEffect(() => () => observer.current?.disconnect(), []);

    return [ref, height];
}
