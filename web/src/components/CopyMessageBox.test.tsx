import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CopyMessageBox,
  splitCopyMessage,
  wholeCopyMessage,
} from "./CopyMessageBox";
import MarkdownRenderer from "./MarkdownRenderer";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const link =
  "https://login.microsoftonline.com/11111111-2222-4333-8444-555555555555/v2.0/adminconsent?client_id=aaaaaaaa-0001-4000-8000-000000000001&scope=openid%20profile%20offline_access%20User.Read";
const message = {
  head: "Hello Mirva,\n\nplease approve the app for our organisation.\n\n",
  url: link,
  tail: "\n\nThe level is Read only. Agents can read mail, Teams messages, calendar, contacts and files, but cannot change or send anything.\n\nBest regards,\nAlex",
};
const whole = wholeCopyMessage(message);

function clipboard() {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
  return writeText;
}

describe("a copyable message", () => {
  it("splits a standalone link and keeps the copied text whole", () => {
    const raw = `${message.head}${message.url}${message.tail}\n`;
    const parts = splitCopyMessage(raw);
    expect(parts).toEqual(message);
    expect(wholeCopyMessage(parts)).toBe(whole);
    expect(splitCopyMessage("A message without a link.\n")).toEqual({
      head: "A message without a link.",
    });
  });

  it("copies the whole message or only the link", async () => {
    const writeText = clipboard();
    render(<CopyMessageBox message={message} />);
    const box = screen.getByTestId("copy-message");
    expect(box.className).not.toContain("agent-notice");
    expect(box.getAttribute("role")).toBeNull();
    expect(screen.getByTestId("copy-message-url").textContent).toBe(link);
    expect(screen.getByTestId("copy-message-text").textContent).toContain(
      message.tail.trim(),
    );
    fireEvent.click(screen.getByTestId("copy-message-copy"));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(whole));
    fireEvent.click(screen.getByTestId("copy-message-link"));
    await waitFor(() => expect(writeText).toHaveBeenLastCalledWith(link));
  });

  it("offers only the message copy when there is no link", () => {
    render(<CopyMessageBox message={{ head: "No link here." }} />);
    expect(screen.getByTestId("copy-message-copy")).toBeTruthy();
    expect(screen.queryByTestId("copy-message-link")).toBeNull();
    expect(screen.queryByTestId("copy-message-url")).toBeNull();
  });

  it("clears the copied mark when the message changes, such as while streaming", async () => {
    const writeText = clipboard();
    const { rerender } = render(<CopyMessageBox message={message} />);
    const copy = screen.getByTestId("copy-message-copy");
    fireEvent.click(copy);
    await waitFor(() => expect(copy.dataset.copied).toBe("true"));
    expect(writeText).toHaveBeenCalledWith(whole);
    rerender(
      <CopyMessageBox
        message={{ ...message, tail: `${message.tail} More text arrived.` }}
      />,
    );
    expect(
      screen.getByTestId("copy-message-copy").dataset.copied,
    ).toBeUndefined();
    fireEvent.click(screen.getByTestId("copy-message-link"));
    await waitFor(() =>
      expect(screen.getByTestId("copy-message-link").dataset.copied).toBe(
        "true",
      ),
    );
    rerender(
      <CopyMessageBox message={{ ...message, url: `${link}&more=1` }} />,
    );
    expect(
      screen.getByTestId("copy-message-link").dataset.copied,
    ).toBeUndefined();
  });

  it("shows a failed copy instead of swallowing it", async () => {
    vi.stubGlobal("navigator", {
      ...navigator,
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
    });
    render(<CopyMessageBox message={message} />);
    expect(screen.queryByTestId("copy-message-failed")).toBeNull();
    fireEvent.click(screen.getByTestId("copy-message-copy"));
    const failed = await screen.findByTestId("copy-message-failed");
    expect(failed.getAttribute("role")).toBe("alert");
    await waitFor(() =>
      expect(
        screen.getByTestId("copy-message-copy").dataset.copied,
      ).toBeUndefined(),
    );
  });

  it("is produced by an ordinary message fence in Markdown, as plain agent text", async () => {
    const writeText = clipboard();
    const text = `Here is the message.\n\n\`\`\`message\n${message.head}${message.url}${message.tail}\n\`\`\`\n\nSend it to your administrator.`;
    const { container } = render(<MarkdownRenderer text={text} />);
    const box = await screen.findByTestId("copy-message");
    expect(box.closest(".ah-agent-notice")).toBeNull();
    expect(box.getAttribute("role")).toBeNull();
    expect(container.textContent).toContain("Here is the message.");
    expect(container.textContent).toContain("Send it to your administrator.");
    expect(container.textContent).not.toContain("```message");
    fireEvent.click(screen.getByTestId("copy-message-copy"));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(whole));
  });

  it("keeps HTML-like message text as text", async () => {
    clipboard();
    render(
      <MarkdownRenderer
        text={
          "```message\n<script>alert(1)</script>\nhttps://example.test/link\n```"
        }
      />,
    );
    const box = await screen.findByTestId("copy-message");
    expect(box.querySelector("script")).toBeNull();
    expect(screen.getByTestId("copy-message-text").textContent).toContain(
      "<script>alert(1)</script>",
    );
  });
});
