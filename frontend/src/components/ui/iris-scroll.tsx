import React, { useEffect, useMemo, useRef } from "react";

export interface IrisScrollProps {
  /** Opening editorial quote displayed before the iris expands. */
  text: string;
  /** Zero-based word index where the inline expanding iris circle is placed. */
  at?: number;
  /** Scroll runway length in viewport heights (default: 2). */
  length?: number;
  /** Opening background color (default: AccessAble warm cream #F7F5EE). */
  ground?: string;
  /** Opening text color (default: AccessAble deep forest green #143629). */
  ink?: string;
  /** Font weight for the opening quote (default: 600). */
  weight?: number;
  /** Optional custom backdrop inside the expanding iris; defaults to layered forest/pine/sage greens. */
  backdrop?: React.ReactNode;
  /** Content revealed once the iris fills the viewport. */
  children?: React.ReactNode;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export const IrisScroll: React.FC<IrisScrollProps> = ({
  text,
  at = 0,
  length = 2,
  ground = "#F7F5EE",
  ink = "#143629",
  weight = 600,
  backdrop,
  children,
}) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const anchorRef = useRef<HTMLSpanElement | null>(null);
  const irisLayerRef = useRef<HTMLDivElement | null>(null);
  const quoteRef = useRef<HTMLDivElement | null>(null);
  const revealRef = useRef<HTMLDivElement | null>(null);
  const hintRef = useRef<HTMLDivElement | null>(null);

  const words = useMemo(() => text.trim().split(/\s+/), [text]);
  const insertAt = clamp(at, 0, words.length);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    let rafId: number | null = null;
    let isActive = true;

    const updateFrame = () => {
      rafId = null;
      const sec = sectionRef.current;
      const stage = stageRef.current;
      const anchor = anchorRef.current;
      const irisLayer = irisLayerRef.current;
      const quoteEl = quoteRef.current;
      const revealEl = revealRef.current;
      const hintEl = hintRef.current;

      if (!sec || !stage || !anchor || !irisLayer) return;

      const secRect = sec.getBoundingClientRect();
      const stageRect = stage.getBoundingClientRect();
      const anchorRect = anchor.getBoundingClientRect();

      const scrollable = Math.max(1, secRect.height - window.innerHeight);
      const progress = clamp(-secRect.top / scrollable, 0, 1);

      const cx = anchorRect.left - stageRect.left + anchorRect.width / 2;
      const cy = anchorRect.top - stageRect.top + anchorRect.height / 2;
      const startRadius = Math.max(8, Math.min(anchorRect.width, anchorRect.height) / 2);

      const maxRadius =
        Math.hypot(
          Math.max(cx, stageRect.width - cx),
          Math.max(cy, stageRect.height - cy)
        ) + 24;

      const irisT = easeInOutCubic(clamp(progress / 0.72, 0, 1));
      const radius = startRadius + (maxRadius - startRadius) * irisT;

      irisLayer.style.clipPath = `circle(${radius.toFixed(2)}px at ${cx.toFixed(
        2
      )}px ${cy.toFixed(2)}px)`;

      if (quoteEl) {
        const quoteFade = 1 - clamp((progress - 0.1) / 0.32, 0, 1);
        quoteEl.style.opacity = quoteFade.toFixed(3);
      }

      if (hintEl) {
        const hintFade = 1 - clamp(progress / 0.08, 0, 1);
        hintEl.style.opacity = hintFade.toFixed(3);
      }

      if (revealEl) {
        const revealT = easeInOutCubic(clamp((progress - 0.54) / 0.34, 0, 1));
        revealEl.style.opacity = revealT.toFixed(3);
        revealEl.style.transform = `translate3d(0, ${((1 - revealT) * 28).toFixed(
          2
        )}px, 0)`;
        revealEl.style.pointerEvents = revealT > 0.65 ? "auto" : "none";
      }
    };

    const scheduleUpdate = () => {
      if (!isActive || rafId !== null) return;
      rafId = window.requestAnimationFrame(updateFrame);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        isActive = entries.some((entry) => entry.isIntersecting);
        if (isActive) {
          scheduleUpdate();
        }
      },
      { rootMargin: "200px 0px" }
    );

    observer.observe(section);
    updateFrame();

    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [text, at, length]);

  const defaultGreenBackdrop = (
    <div
      aria-hidden="true"
      className="h-full w-full"
      style={{
        backgroundColor: "#143629",
        backgroundImage: [
          "radial-gradient(62% 54% at 22% 20%, rgba(46, 111, 84, 0.55) 0%, rgba(30, 77, 59, 0.22) 48%, rgba(20, 54, 41, 0) 100%)",
          "radial-gradient(55% 60% at 82% 78%, rgba(30, 77, 59, 0.68) 0%, rgba(20, 54, 41, 0) 75%)",
          "linear-gradient(155deg, #102B21 0%, #143629 44%, #1E4D3B 78%, #2E6F54 100%)",
        ].join(", "),
      }}
    >
      {/* Subtle architectural contour rings */}
      <svg
        className="h-full w-full opacity-[0.09]"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMid slice"
        viewBox="0 0 1200 800"
      >
        <g fill="none" stroke="#F7F5EE" strokeWidth="1">
          <circle cx="920" cy="220" r="180" />
          <circle cx="920" cy="220" r="320" />
          <circle cx="920" cy="220" r="470" />
          <circle cx="240" cy="640" r="240" />
          <circle cx="240" cy="640" r="410" />
        </g>
      </svg>
    </div>
  );

  return (
    <section
      ref={sectionRef}
      style={{
        height: `${(length + 1) * 100}svh`,
        backgroundColor: ground,
      }}
      className="relative w-full"
    >
      <div
        ref={stageRef}
        className="sticky top-0 flex h-[100svh] w-full items-center justify-center overflow-hidden"
      >
        {/* Opening Quote Layer */}
        <div
          ref={quoteRef}
          className="relative z-10 mx-auto max-w-4xl px-6 text-center sm:px-10"
          style={{ color: ink, fontWeight: weight }}
        >
          <p className="text-3xl leading-[1.2] tracking-[-0.025em] sm:text-5xl md:text-6xl">
            {words.map((word, idx) => (
              <React.Fragment key={`${word}-${idx}`}>
                {idx === insertAt && (
                  <span
                    ref={anchorRef}
                    aria-hidden="true"
                    className="mx-[0.18em] inline-block h-[0.68em] w-[0.68em] translate-y-[0.04em] rounded-full align-baseline"
                    style={{ backgroundColor: "#143629" }}
                  />
                )}
                <span>{word}</span>
                {idx < words.length - 1 ? " " : ""}
              </React.Fragment>
            ))}
            {insertAt === words.length && (
              <span
                ref={anchorRef}
                aria-hidden="true"
                className="ml-[0.18em] inline-block h-[0.68em] w-[0.68em] translate-y-[0.04em] rounded-full align-baseline"
                style={{ backgroundColor: "#143629" }}
              />
            )}
          </p>
        </div>

        {/* Subtle Scroll Cue */}
        <div
          ref={hintRef}
          className="pointer-events-none absolute bottom-8 left-1/2 z-10 -translate-x-1/2"
        >
          <span
            className="font-mono text-[11px] uppercase tracking-[0.16em]"
            style={{ color: ink, opacity: 0.65 }}
          >
            Scroll to explore ↓
          </span>
        </div>

        {/* Expanding Green Iris Layer */}
        <div
          ref={irisLayerRef}
          className="absolute inset-0 z-20 will-change-[clip-path]"
          style={{ clipPath: "circle(0px at 50% 50%)" }}
        >
          {backdrop ?? defaultGreenBackdrop}

          {/* Revealed Foreground Content */}
          <div
            ref={revealRef}
            className="absolute inset-0 flex items-center justify-center px-6 sm:px-10"
            style={{ opacity: 0, pointerEvents: "none" }}
          >
            <div className="mx-auto max-w-2xl text-left sm:text-center">
              {children}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
