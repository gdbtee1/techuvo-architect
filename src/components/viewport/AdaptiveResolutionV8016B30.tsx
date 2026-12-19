
// TECHUVO_ADAPTIVE_RESOLUTION_V8016B30
// TECHUVO_ADAPTIVE_PERFORMANCE_V8016B31

import {useEffect, useRef} from "react";
import {useFrame, useThree} from "@react-three/fiber";

export default function AdaptiveResolutionV8016B30({
  enabled
}: {
  enabled: boolean;
}) {

  const gl = useThree(state => state.gl);
  const setDpr = useThree(state => state.setDpr);

  const runtime = useRef({
    active: false,
    automatic: false,
    baseline: 1,
    current: 1,
    minimum: 0.85,
    frames: 0,
    elapsed: 0,
    cooldown: 0,
    lowSamples: 0,
    highSamples: 0
  });

  useEffect(() => {

    if (!enabled) return;

    const params = new URLSearchParams(
      window.location.search
    );

    const requested = params.get("resolutionAudit");

    if (requested === null) return;

    const baseline = gl.getPixelRatio();
    const automatic = requested === "auto";
    const parsed = Number(requested);

    if (
      !automatic &&
      (!Number.isFinite(parsed) || parsed <= 0)
    ) return;

    const next = automatic
      ? baseline
      : Math.min(baseline, Math.max(0.75, parsed));

    runtime.current = {
      active: true,
      automatic,
      baseline,
      current: next,
      minimum: Math.min(0.85, baseline),
      frames: 0,
      elapsed: 0,
      cooldown: 5,
      lowSamples: 0,
      highSamples: 0
    };

    if (next !== baseline) setDpr(next);

    console.info("[Techuvo Adaptive V31]", {
      automatic,
      baseline,
      current: next
    });

    return () => {
      runtime.current.active = false;
      setDpr(baseline);
    };

  }, [enabled, gl, setDpr]);

  useFrame((_state, delta) => {

    const r = runtime.current;

    if (!r.active || !r.automatic) return;

    if (
      document.hidden ||
      delta <= 0 ||
      delta > 1
    ) {
      r.frames = 0;
      r.elapsed = 0;
      r.lowSamples = 0;
      r.highSamples = 0;
      return;
    }

    r.cooldown = Math.max(0, r.cooldown-delta);

    r.frames++;
    r.elapsed += delta;

    if (r.elapsed < 2) return;

    const fps = r.frames / r.elapsed;

    r.frames = 0;
    r.elapsed = 0;

    if (fps < 45) {
      r.lowSamples++;
      r.highSamples = 0;
    } else if (fps >= 58) {
      r.highSamples++;
      r.lowSamples = 0;
    } else {
      r.lowSamples = 0;
      r.highSamples = 0;
    }

    if (r.cooldown > 0) return;

    let next = r.current;

    // Require approximately four seconds of
    // sustained low performance before reducing DPR.
    if (r.lowSamples >= 2) {
      next = Math.max(
        r.minimum,
        r.current - 0.15
      );
    }

    // Recover more slowly to prevent oscillation.
    if (r.highSamples >= 4) {
      next = Math.min(
        r.baseline,
        r.current + 0.10
      );
    }

    if (Math.abs(next-r.current) < 0.01) return;

    const previous = r.current;

    r.current = next;
    r.cooldown = 6;
    r.lowSamples = 0;
    r.highSamples = 0;

    setDpr(next);

    console.info("[Techuvo Adaptive V31]", {
      fps: Number(fps.toFixed(1)),
      previous,
      current: Number(next.toFixed(2))
    });

  });

  return null;
}
