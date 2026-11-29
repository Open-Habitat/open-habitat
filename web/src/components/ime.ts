/** A key that belongs to an input method rather than to the page. Chinese,
 * Japanese and Korean are typed through an IME: while it composes, Enter
 * picks a candidate and Escape cancels the candidate list, so neither may
 * send, save, close a panel or stop the agent. Safari sends the Enter that
 * ends a composition with `isComposing` false but `keyCode` 229, which is
 * why both are checked. Takes a DOM or a React keyboard event. */
export function isImeKey(
  event:
    | Pick<KeyboardEvent, "isComposing" | "keyCode">
    | { nativeEvent: Pick<KeyboardEvent, "isComposing" | "keyCode"> },
): boolean {
  const native = "nativeEvent" in event ? event.nativeEvent : event;
  return native.isComposing || native.keyCode === 229;
}
