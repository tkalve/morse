import { useEffect, useRef } from "react";
import styles from "./Logo.module.css";

// The dah is identical in assets/logo.svg and assets/arrow.svg.
const DAH =
  "M45 11C47.761 11 50 13.239 50 16C50 18.761 47.761 21 45 21H25C22.239 21 20 18.761 20 16C20 13.239 22.239 11 25 11H45Z";
// The dit of logo.svg and the arrow head of arrow.svg, each redrawn as the same
// nine cubic segments starting from matching points, so that one can be turned
// into the other by interpolating the numbers.
const DIT =
  "M5.836,20.93C3.537,21.32 1.273,20.068 0.381,17.913C-0.127,16.688 -0.127,15.312 0.381,14.087C1.273,11.932 3.537,10.68 5.836,11.07C6.516,11.186 7.166,11.441 7.743,11.819C8.198,12.118 8.601,12.489 8.937,12.918C9.626,13.798 10,14.883 10,16C10,17.117 9.626,18.202 8.937,19.082C8.601,19.511 8.198,19.882 7.743,20.181C7.166,20.559 6.516,20.814 5.836,20.93Z";
const ARROW =
  "M12.465,30.536C8.798,26.869 5.131,23.202 1.464,19.536C-0.488,17.583 -0.488,14.417 1.464,12.465C5.131,8.798 8.798,5.131 12.465,1.464C14.417,-0.488 17.583,-0.488 19.536,1.464C21.488,3.417 21.488,6.583 19.536,8.535C17.047,11.024 14.559,13.512 12.071,16C14.559,18.488 17.047,20.977 19.536,23.465C21.488,25.417 21.488,28.583 19.536,30.536C17.583,32.488 14.417,32.488 12.465,30.536Z";

const NUMBER = /-?\d+(?:\.\d+)?/g;
const FROM = DIT.match(NUMBER)!.map(Number);
const TO = ARROW.match(NUMBER)!.map(Number);
const MORPH_MS = 220;

/** The path `t` of the way from the dit (0) to the arrow head (1). */
function morph(t: number) {
  let i = 0;
  return DIT.replace(NUMBER, () => {
    const n = FROM[i] + (TO[i] - FROM[i]) * t;
    i++;
    return n.toFixed(3);
  });
}

interface LogoProps {
  /** Morph the dit into a back arrow (and back again when false). */
  arrow?: boolean;
}

const Logo = ({ arrow = false }: LogoProps) => {
  const path = useRef<SVGPathElement>(null);
  const progress = useRef(0);

  // Runs in script rather than CSS because Safari cannot transition a path's `d`.
  useEffect(() => {
    const target = arrow ? 1 : 0;
    const from = progress.current;
    if (from === target) return;
    const duration = matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : MORPH_MS * Math.abs(target - from);
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = duration ? Math.min(1, (now - start) / duration) : 1;
      const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      progress.current = from + (target - from) * eased;
      path.current?.setAttribute("d", morph(progress.current));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [arrow]);

  return (
    <svg className={styles.logo} width="50" height="32" viewBox="0 0 50 32" aria-hidden>
      <path d={DAH} />
      <path ref={path} d={DIT} data-testid="logo-dit" />
    </svg>
  );
};

export default Logo;
