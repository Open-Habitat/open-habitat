import { hostOrigin } from "../test-ports.mjs";
import { openedConversation } from "./conversation-view";
import { expect, test } from "./worker-host";

test.use({ baseURL: hostOrigin, ignoreHTTPSErrors: true });

// Pinyin composes in Han candidates; Zhuyin keeps its phonetic symbols in
// the field until a candidate is taken, and opens the list with ArrowDown.
// Japanese kana is converted with Space before Enter confirms it.
for (const { tag, composing, text, keys } of [
  { tag: "zh-CN", composing: "你好，世界", text: "你好，世界", keys: [] },
  {
    tag: "zh-TW",
    composing: "ㄋㄧˇㄏㄠˇ",
    text: "你好",
    keys: [{ key: "ArrowDown", code: "ArrowDown", windowsVirtualKeyCode: 40 }],
  },
  {
    tag: "ja",
    composing: "こんにちはせかい",
    text: "こんにちは世界",
    keys: [{ key: " ", code: "Space", windowsVirtualKeyCode: 32 }],
  },
])
  test.describe(tag, () => {
    test.use({ locale: tag });
    test("@composer-ime Enter belongs to the composition until it commits", async ({
      page,
      browserName,
    }) => {
      test.skip(browserName !== "chromium", "Chromium CDP composition");
      await page.request.get("/fixture/scenario?value=ready");
      await page.goto("/workspaces");
      await page.getByTestId("github-sign-in").click();
      await page.getByRole("link", { name: "Alice", exact: true }).click();
      const snapshot = await (
        await page.request.get("/api/v1/snapshot")
      ).json();
      const workspace = snapshot.workspaces.find(
        (w: { name: string }) => w.name === "ordinary-dir",
      );
      await page.goto(`/workspaces/${workspace.workspace_id}`);
      await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
      await openedConversation(page);
      await expect(page.locator("html")).toHaveAttribute("lang", tag);

      const field = page.getByTestId("message-input");
      await field.focus();
      await field.evaluate((el) => {
        el.addEventListener("keydown", (ev) => {
          const key = ev as KeyboardEvent;
          if (key.key === "Enter")
            el.setAttribute("data-ime-enter", String(key.isComposing));
        });
      });
      const input = await page.context().newCDPSession(page);
      const isSend = (r: { method(): string; url(): string }) =>
        r.method() === "POST" &&
        /\/api\/v1\/conversations\/[^/]+\/send$/.test(r.url());
      const sent: unknown[] = [];
      page.on("request", (r) => {
        if (isSend(r)) sent.push(r.postDataJSON());
      });

      await input.send("Input.imeSetComposition", {
        text: composing,
        selectionStart: composing.length,
        selectionEnd: composing.length,
      });
      for (const key of keys) {
        await input.send("Input.dispatchKeyEvent", {
          type: "rawKeyDown",
          ...key,
        });
        await input.send("Input.dispatchKeyEvent", { type: "keyUp", ...key });
      }
      // Drive the key event, not Chromium's synthetic Return character. The
      // IME, not the browser's textarea editing default, commits the candidate.
      const enter = { key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 };
      await input.send("Input.dispatchKeyEvent", {
        type: "rawKeyDown",
        ...enter,
      });
      await input.send("Input.dispatchKeyEvent", { type: "keyUp", ...enter });
      await expect(field).toHaveAttribute("data-ime-enter", "true");
      await expect(field).toHaveValue(composing);
      expect(sent).toHaveLength(0);

      // Commit the candidate as the IME would, then Enter is a send shortcut again.
      await input.send("Input.insertText", { text });
      await expect(field).toHaveValue(text);
      const send = page.waitForRequest(isSend);
      await page.keyboard.press("Enter");
      expect((await send).postDataJSON()).toMatchObject({ message: text });
      expect(sent).toHaveLength(1);
      await input.detach();
    });
  });
