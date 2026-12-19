
// TECHUVO_PERFORMANCE_PROFILER_V8016B29

import {useEffect, useRef} from "react";
import {useFrame, useThree} from "@react-three/fiber";

export default function PerformanceProfilerV8016B29() {
  const gl = useThree(state => state.gl);

  const panel = useRef<HTMLDivElement | null>(null);

  const metrics = useRef({
    frames: 0,
    elapsed: 0,
    worst: 0
  });

  const enabled =
    new URLSearchParams(window.location.search)
      .get("performanceAudit") === "on";

  useEffect(() => {
    if (!enabled) return;

    const element = document.createElement("div");

    Object.assign(element.style, {
      position: "fixed",
      left: "16px",
      bottom: "24px",
      zIndex: "9999",
      width: "235px",
      background: "rgba(12,18,24,0.94)",
      color: "#71efb1",
      border: "1px solid #405348",
      borderRadius: "8px",
      padding: "14px",
      fontFamily: "monospace",
      fontSize: "12px",
      lineHeight: "1.65",
      whiteSpace: "pre",
      pointerEvents: "none",
      boxShadow: "0 4px 20px #0005"
    });

    element.textContent = "Collecting performance data...";

    document.body.appendChild(element);
    panel.current = element;

    return () => {
      element.remove();
      panel.current = null;
    };

  }, [enabled]);


  // TECHUVO_MULTIPASS_PROFILER_V8016B32

  useEffect(() => {
    if (!enabled) return;

    const previous = gl.info.autoReset;

    gl.info.autoReset = false;
    gl.info.reset();

    return () => {
      gl.info.autoReset = previous;
      gl.info.reset();
    };
  }, [enabled, gl]);



  useFrame((_state, delta) => {
    if (!enabled || !panel.current) return;

    const m = metrics.current;

    if (delta <= 0 || delta > 1) return;

    m.frames += 1;
    m.elapsed += delta;
    m.worst = Math.max(m.worst, delta);

    if (m.elapsed < 1) return;

    const fps = m.frames / m.elapsed;
    const frameTime = m.elapsed / m.frames * 1000;
    const info = gl.info;

    const status =
      fps >= 55 ? "SMOOTH" :
      fps >= 30 ? "ACCEPTABLE" :
      "BOTTLENECK";

    panel.current.style.color =
      fps >= 55 ? "#71efb1" :
      fps >= 30 ? "#ffce72" :
      "#ff8585";

    panel.current.classList.add(
      "techuvo-profiler-v44a"
    );

    
    // TECHUVO_COMPACT_PROFILER_V44D
    panel.current.dataset.compactProfiler = "true";

    const compactPanelV44D = panel.current;

    queueMicrotask(() => {

      if (!compactPanelV44D.isConnected) return;

      const expanded =
        compactPanelV44D.dataset.expandedV44D === "true";

      compactPanelV44D.style.left = "auto";
      compactPanelV44D.style.right = "18px";
      compactPanelV44D.style.bottom = "18px";
      compactPanelV44D.style.top = "auto";
      compactPanelV44D.style.minWidth = "0";
      compactPanelV44D.style.width = "max-content";
      compactPanelV44D.style.maxWidth = "280px";
      compactPanelV44D.style.padding =
        expanded ? "14px" : "7px 12px";
      compactPanelV44D.style.fontSize =
        expanded ? "12px" : "11px";

      if (!expanded) {

        const output =
          compactPanelV44D.textContent ?? "";

        const match =
          output.match(/FPS:\s*([\d.]+)/);

        if (match) {

          compactPanelV44D.textContent =
            match[1] + " FPS  ▴";
        }
      }
    });

    if (!panel.current.dataset.initializedV44D) {

      const element = panel.current;

      element.dataset.initializedV44D = "true";
      element.dataset.expandedV44D = "false";

      element.tabIndex = 0;
      element.setAttribute("role", "button");
      element.setAttribute("aria-expanded", "false");

      element.style.cursor = "pointer";
      element.style.pointerEvents = "auto";

      const toggle = (event: Event) => {
        event.stopPropagation();

        const expanded =
          element.dataset.expandedV44D !== "true";

        element.dataset.expandedV44D =
          String(expanded);

        element.setAttribute(
          "aria-expanded",
          String(expanded)
        );
      };

      element.addEventListener("click", toggle);

      element.addEventListener("keydown", event => {
        if(event.key === "Enter" || event.key === " "){
          event.preventDefault();
          toggle(event);
        }
      });
    }

    panel.current.textContent = [
    
      "TECHUVO ENGINE PROFILER",
      "-------------------------",
      "FPS:        " + fps.toFixed(1),
      "Frame time: " + frameTime.toFixed(1) + " ms",
      "Worst frame:" + (m.worst*1000).toFixed(1) + " ms",
      "Draw calls: " + info.render.calls,
      "Triangles:  " + info.render.triangles.toLocaleString(),
      "Textures:   " + info.memory.textures,
      "Geometries: " + info.memory.geometries,
      "Shaders:    " + (info.programs?.length ?? 0),
      "DPR:        " + gl.getPixelRatio().toFixed(2),
      "Resolution: " + gl.domElement.width + "x" + gl.domElement.height,
      "-------------------------",
      "STATUS: " + status
    ].join("\n");

    m.frames = 0;
    m.elapsed = 0;
    m.worst = 0;

  }, -100);


  useFrame(() => {
    if (!enabled) return;
    gl.info.reset();
  }, -90);

  return null;
}
