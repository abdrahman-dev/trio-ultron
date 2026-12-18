import { useEffect, useRef, useState } from "react";

const STEPS = [
  {
    number: "01",
    title: "See your profile",
    description: "Connect Codeforces and turn your submissions into useful topic insights.",
  },
  {
    number: "02",
    title: "Solve with purpose",
    description: "Choose problems that match your level and target your weak areas.",
  },
  {
    number: "03",
    title: "Follow the plan",
    description: "Get direction from your coach and make progress one task at a time.",
  },
  {
    number: "04",
    title: "Complete each other",
    description: "Form a team whose combined strengths cover more ground.",
  },
];

export function StepsTrack() {
  const trackRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLSpanElement>(null);
  const [litCount, setLitCount] = useState(0);

  useEffect(() => {
    const track = trackRef.current;
    const rail = railRef.current;
    const fill = fillRef.current;
    if (!track || !rail || !fill) return;

    let frame = 0;
    let lastLit = -1;

    const update = () => {
      frame = 0;
      const trackRect = track.getBoundingClientRect();
      const railTop = Number.parseFloat(rail.style.top || "0") || 0;
      const railHeight = Number.parseFloat(rail.style.height || "0") || 0;
      const anchor = window.innerHeight * 0.58;
      const progress =
        railHeight > 0
          ? Math.min(1, Math.max(0, (anchor - trackRect.top - railTop) / railHeight))
          : 0;
      fill.style.transform = `scaleY(${progress})`;

      let lit = 0;
      track.querySelectorAll<HTMLElement>(".step-dot").forEach((dot) => {
        const rect = dot.getBoundingClientRect();
        if (rect.top + rect.height / 2 <= anchor) lit += 1;
      });
      if (lit !== lastLit) {
        lastLit = lit;
        setLitCount(lit);
      }
    };

    const measure = () => {
      const dots = track.querySelectorAll<HTMLElement>(".step-dot");
      const first = dots[0];
      const last = dots[dots.length - 1];
      if (!first || !last) return;
      const trackRect = track.getBoundingClientRect();
      const firstRect = first.getBoundingClientRect();
      const lastRect = last.getBoundingClientRect();
      const top = firstRect.top + firstRect.height / 2 - trackRect.top;
      const end = lastRect.top + lastRect.height / 2 - trackRect.top;
      rail.style.top = `${top}px`;
      rail.style.height = `${Math.max(end - top, 0)}px`;
      update();
    };

    const requestUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    measure();
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(track);
    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("scroll", requestUpdate);
      window.removeEventListener("resize", measure);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="steps-track" ref={trackRef}>
      <div className="steps-rail" aria-hidden="true" ref={railRef}>
        <span className="steps-rail-fill" ref={fillRef} />
      </div>
      {STEPS.map((step, index) => (
        <article className={`step${index < litCount ? " is-lit" : ""}`} key={step.number}>
          <span className="step-dot" aria-hidden="true" />
          <span className="step-number" aria-hidden="true">
            {step.number}
          </span>
          <div className="step-content">
            <h3>{step.title}</h3>
            <p>{step.description}</p>
          </div>
        </article>
      ))}
    </div>
  );
}
