import { useEffect, useRef } from "react";

export function Signal() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    const panel = canvas?.closest(".main-panel");
    if (!canvas || !ctx || !panel) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let shift = 0;
    let target = 0;

    function draw() {
      if (!canvas || !ctx) return;
      frame = 0;
      shift = motion.matches ? 0 : shift + (target - shift) * 0.12;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const scale = Math.min(devicePixelRatio, 2);
      if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
      }
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = getComputedStyle(canvas).color;
      // Project a folded sheet of points, fading the outer columns.
      for (let row = 0; row < 42; row++) {
        const z = row / 41;
        for (let x = 0; x < w; x += 4) {
          const t = x / w;
          const envelope = Math.sin(Math.PI * t);
          const phase = t * 11 + shift + z * 3;
          const ridge = Math.sin(phase) * 0.24 + Math.sin(phase * 1.8 - z * 5) * 0.10;
          const y = 0.5 + envelope * (ridge + (z - 0.5) * 0.31);
          ctx.globalAlpha = envelope ** 1.5 * (0.22 + z * 0.75);
          ctx.fillRect(x, y * h, 1.5, 1.5);
        }
      }
      if (!motion.matches && Math.abs(target - shift) > 0.002) schedule();
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function move(event: PointerEvent) {
      if (motion.matches || event.pointerType !== "mouse") return;
      target = event.clientX / innerWidth * 2 - 1;
      schedule();
    }
    const resize = new ResizeObserver(schedule);
    const theme = new MutationObserver(schedule);
    resize.observe(canvas);
    theme.observe(canvas.closest(".onechat")!, { attributes: true, attributeFilter: ["class"] });
    panel.addEventListener("pointermove", move as EventListener);
    motion.addEventListener("change", schedule);
    return () => {
      resize.disconnect();
      theme.disconnect();
      panel.removeEventListener("pointermove", move as EventListener);
      motion.removeEventListener("change", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  return <canvas className="signal" ref={ref} aria-hidden="true" />;
}
