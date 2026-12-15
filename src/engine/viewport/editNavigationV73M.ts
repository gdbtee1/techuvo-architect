/** V73M: shared input contract for walk-while-editing. No plan writes. */
export const NAVIGATION_CODES_V73M = [
  "KeyW", "KeyA", "KeyS", "KeyD", "ShiftLeft", "ShiftRight",
  "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown",
] as const;

export function canCaptureNavigationKeyV73M(
  code: string,
  options: { editing: boolean; pointerLocked: boolean; typing: boolean; shortcut: boolean },
): boolean {
  return (options.editing || options.pointerLocked)
    && !options.typing
    && !options.shortcut
    && (NAVIGATION_CODES_V73M as readonly string[]).includes(code);
}

export function isFormFieldV73M(target: EventTarget | null): boolean {
  if (!target || typeof target !== "object") return false;
  const element = target as {
    tagName?: string;
    isContentEditable?: boolean;
    closest?: (selector: string) => Element | null;
  };
  const tag = element.tagName?.toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT"
    || Boolean(element.isContentEditable)
    || Boolean(element.closest?.('[contenteditable="true"], [role="textbox"]'));
}

export function nextFreeLookV73M(
  yaw: number,
  pitch: number,
  movementX: number,
  movementY: number,
  sensitivity = 0.002,
): { yaw: number; pitch: number } {
  // Avoid unsafe angles and non-finite mouse motion when resuming browser focus.
  if (![yaw, pitch, movementX, movementY, sensitivity].every(Number.isFinite)) {
    return { yaw, pitch };
  }
  return {
    yaw: yaw - movementX * sensitivity,
    pitch: Math.max(-1.5, Math.min(1.5, pitch - movementY * sensitivity)),
  };
}

export function navigationIntentV73M(keys: ReadonlySet<string>, active: boolean) {
  if (!active) return {x:0,z:0,sprint:false};
  return {
    x: Number(keys.has("KeyD")) - Number(keys.has("KeyA")),
    z: Number(keys.has("KeyS")) - Number(keys.has("KeyW")),
    sprint: keys.has("ShiftLeft") || keys.has("ShiftRight"),
  };
}
