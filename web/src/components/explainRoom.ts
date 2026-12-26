// Room for a conversation when an explanation stands above its message
// field: the newest reply rises out of the box's way, as the field does when
// it grows.
const rooms = new Map<string, number>();

function apply() {
  const root = document.documentElement;
  const tallest = Math.max(0, ...rooms.values());
  if (tallest > 0)
    root.style.setProperty("--ah-explain-room", `${Math.ceil(tallest)}px`);
  else root.style.removeProperty("--ah-explain-room");
}

export function setExplainRoom(owner: string, height: number | null) {
  if (height === null || height <= 0) rooms.delete(owner);
  else rooms.set(owner, height + 24);
  apply();
  if (height === null || height <= 0) return;
  for (const stream of document.querySelectorAll<HTMLElement>(
    ".ah-conversation-stream",
  )) {
    if (!stream.getClientRects().length) continue;
    const style = getComputedStyle(stream);
    if (
      stream.scrollHeight > stream.clientHeight + 1 &&
      /(auto|scroll)/.test(style.overflowY)
    )
      stream.scrollTop = stream.scrollHeight;
  }
}
