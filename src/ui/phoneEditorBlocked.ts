/** Primary input cannot hover and has coarse hit targets (typical phones). */
export const PHONE_EDITOR_BLOCKED_MQ = "(hover: none) and (pointer: coarse)";

export function readPhoneEditorBlocked(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) {
    return false;
  }
  return window.matchMedia(PHONE_EDITOR_BLOCKED_MQ).matches;
}
