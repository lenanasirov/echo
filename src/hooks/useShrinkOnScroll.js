import { useEffect, useRef, useState } from "react";
import { useReducedMotion, useScroll, useTransform } from "framer-motion";

// Below the "lg" breakpoint, where the comments are under the print
const PHONE_QUERY = "(max-width: 63.98rem)";

/**
 * How much to scale the print on the Echo page as you scroll down to the
 * comments on a phone: it stays at the top and shrinks just as fast as
 * the page scrolls, down to `smallest`, so the comments follow right
 * under it, then scrolls away with them. It's held at `top` pixels by
 * moving it down, not with sticky, which would also push it up at the end
 * of the page. Returns the scale, the offset and two callback refs:
 * `targetRef` for the print and `startRef` for an element that starts
 * where it does but moves only with the page. Always 1 on a computer and with reduced
 * motion.
 */
function useShrinkOnScroll({ top = 12, smallest = 0.45 } = {}) {
    const [start, startRef] = useState(null);
    const [target, targetRef] = useState(null);
    const reduceMotion = useReducedMotion();
    const { scrollY } = useScroll();
    const [isPhone, setIsPhone] = useState(() => window.matchMedia(PHONE_QUERY).matches);
    // Read on each scroll: the transform below keeps its first function
    const box = useRef({ startElement: null, height: 0 });
    const isOn = useRef(false);

    useEffect(() => {
        isOn.current = isPhone && !reduceMotion;
    }, [isPhone, reduceMotion]);

    useEffect(() => {
        const media = window.matchMedia(PHONE_QUERY);
        const update = () => setIsPhone(media.matches);

        media.addEventListener("change", update);
        return () => media.removeEventListener("change", update);
    }, []);

    // Where the print starts on the page and how tall it is
    useEffect(() => {
        if (!start || !target) {
            return undefined;
        }

        const measure = () => {
            box.current = { startElement: start, height: target.offsetHeight };
        };

        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(target);
        window.addEventListener("resize", measure);

        return () => {
            observer.disconnect();
            window.removeEventListener("resize", measure);
        };
    }, [start, target]);

    // How far the print has scrolled past `top`, and its full height. Read
    // on each scroll, as the page fades in from a little lower.
    const measureScroll = () => {
        const { startElement, height } = box.current;

        if (!isOn.current || !startElement || height === 0) {
            return { scrolled: 0, height: 0 };
        }

        return { scrolled: top - startElement.getBoundingClientRect().top, height };
    };

    // Shrinks as fast as the page scrolls...
    const scale = useTransform(scrollY, () => {
        const { scrolled, height } = measureScroll();
        return height === 0 ? 1 : Math.min(1, Math.max(smallest, 1 - scrolled / height));
    });

    // ...held at the top while it shrinks, then, once it's smallest,
    // scrolls away with the comments
    const y = useTransform(scrollY, () => {
        const { scrolled, height } = measureScroll();
        return Math.min(Math.max(0, scrolled), (1 - smallest) * height);
    });

    return { scale, y, startRef, targetRef };
}

export default useShrinkOnScroll;
