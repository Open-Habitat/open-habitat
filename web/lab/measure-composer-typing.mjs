// Synthetic lab only. Start a production bundle with scripts/lab.sh, then:
// node web/lab/measure-composer-typing.mjs <lab-origin> <ignored-output-directory>
// Optional: CPU_RATE=4, PROFILE=1, CASE=heavy-idle, or BLOCK_MS=2200 (positive control).
// CHECK=1 applies a coarse multi-second-burst regression bound at 1× only.
// Work record: issues/chrome-composer-typing-lag/item.md
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium, errors } from "@playwright/test";

const [origin, output] = process.argv.slice(2);
assert(
  origin &&
    /^https:\/\/(127\.0\.0\.1|app\.oh\.localhost):\d+$/.test(origin) &&
    output,
  "Pass a loopback lab origin and an ignored output directory",
);
const cpuRate = Number(process.env.CPU_RATE || 1);
const block = Number(process.env.BLOCK_MS || 0);
const check = process.env.CHECK === "1";
assert(
  !check || (cpuRate === 1 && !block),
  "CHECK needs ordinary, unthrottled typing",
);
const browser = await chromium.launch({ channel: "chromium", headless: true });
const progress = (word) => new RegExp(`\\bsana${word}\\b`);
const text = "synthetic draft typing at a steady cadence ";
const msPerKey = 90;
await mkdir(output, { recursive: true });

function instrument({ block }) {
  const data = {
    keys: [],
    inputs: [],
    frames: [],
    events: [],
    tasks: [],
    loafs: [],
  };
  const field = document.activeElement;
  const observers = [];
  const watch = (type, collect, options) => {
    assertSupported(type);
    const observer = new PerformanceObserver((batch) => {
      for (const entry of batch.getEntries()) collect(entry);
    });
    observer.observe({ type, ...options });
    observers.push([observer, collect]);
  };
  const assertSupported = (type) => {
    if (!PerformanceObserver.supportedEntryTypes.includes(type))
      throw new Error(type);
  };
  watch(
    "event",
    (e) => {
      if (
        e.target === field &&
        ["keydown", "beforeinput", "input", "keyup"].includes(e.name)
      ) {
        data.events.push({
          name: e.name,
          start: e.startTime,
          duration: e.duration,
          processingStart: e.processingStart,
          processingEnd: e.processingEnd,
        });
      }
    },
    { durationThreshold: 16 },
  );
  watch("longtask", (e) =>
    data.tasks.push({ start: e.startTime, duration: e.duration }),
  );
  watch("long-animation-frame", (e) => data.loafs.push(e.toJSON()));
  const key = (e) =>
    data.keys.push({
      char: e.key,
      trusted: e.isTrusted,
      stamp: e.timeStamp,
      at: performance.now(),
    });
  const input = (e) =>
    data.inputs.push({
      char: e.data,
      trusted: e.isTrusted,
      stamp: e.timeStamp,
      at: performance.now(),
    });
  field.addEventListener("keydown", key, true);
  field.addEventListener("input", input, true);
  let frame;
  let value = field.value;
  const tick = () => {
    if (field.value !== value) {
      value = field.value;
      data.frames.push({ at: performance.now(), length: value.length });
    }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  if (block)
    setTimeout(() => {
      const until = performance.now() + block;
      while (performance.now() < until) {
        /* known renderer stall */
      }
    }, 800);
  window.stopTypingProbe = () => {
    cancelAnimationFrame(frame);
    field.removeEventListener("keydown", key, true);
    field.removeEventListener("input", input, true);
    for (const [observer, collect] of observers) {
      for (const entry of observer.takeRecords()) collect(entry);
      observer.disconnect();
    }
    return { ...data, value: field.value, timeOrigin: performance.timeOrigin };
  };
}

const stats = (values) => {
  const sorted = values.toSorted((a, b) => a - b);
  return {
    n: sorted.length,
    p95: Math.round(sorted[Math.ceil(sorted.length * 0.95) - 1] ?? 0),
    max: Math.round(sorted.at(-1) ?? 0),
  };
};

const profiles = { "profile-a": 40, "profile-b": 5, "profile-c": 11 };
const caseName = (history, streaming) =>
  `${history}-${streaming ? "streaming" : "idle"}`;
const runs = ["short", "heavy", ...Object.keys(profiles)].flatMap((history) =>
  [false, true].map((streaming) => [history, streaming]),
);

async function run(history, streaming) {
  const heavy = history === "heavy";
  const turns = profiles[history];
  const profile = history.at(-1);
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    viewport: { width: 1440, height: 900 },
    locale: "fi-FI",
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    assert.equal(
      (await context.request.get(`${origin}/fixture/lab-marker`)).status(),
      204,
    );
    assert.equal(
      (
        await context.request.get(`${origin}/fixture/scenario?value=pi-deltas`)
      ).status(),
      204,
    );
    await page.goto(`${origin}/workspaces`);
    await page.getByTestId("github-sign-in").click();
    await page.getByRole("link", { name: "Alice", exact: true }).click();
    await page.getByTestId("workspace-navigation").waitFor();
    const field = page.getByTestId("message-input");
    const send = page
      .getByTestId("send")
      .and(page.locator('[data-mode="send"]'));
    const feed = page.locator(".ah-feed");
    await page
      .getByRole("navigation")
      .getByTestId("workspace-aurinkokello")
      .click();
    await page.getByTestId(/^(new-conversation|conversation-start)$/).click();
    const seed =
      heavy || turns
        ? `synthetic composer typing probe: seed ${heavy ? "heavy history" : history}`
        : "synthetic first turn";
    await field.fill(seed);
    await send.click();
    await feed.getByText(seed, { exact: true }).first().waitFor();
    await page.waitForFunction(
      () =>
        document
          .querySelector('[data-testid="message-input"]')
          ?.getAttribute("data-working") === "false",
    );
    if (heavy) {
      await feed
        .getByText("Synthetic reply 149.", { exact: false })
        .first()
        .waitFor();
      await feed.getByText("Synthetic prompt 125", { exact: true }).waitFor();
    }
    const profileReplies = feed.getByText(
      new RegExp(`^Profile ${profile} sample reply \\d+\\.$`),
    );
    if (turns) {
      await feed
        .getByText(
          `Profile ${profile} sample reply ${String(turns).padStart(2, "0")}.`,
          { exact: true },
        )
        .waitFor();
      const older = page.getByTestId("older-history");
      // System records and metadata use bytes but are not visible messages.
      // Load all native pages so the probe actually types under this history.
      for (let i = 0; i < 10 && (await older.count()); i++) {
        const previous = await profileReplies.count();
        await older.click();
        // A concurrent tail refresh can supersede an older-page read.
        try {
          await page.waitForFunction(
            ({ profile, previous }) => {
              const replies = [
                ...document.querySelectorAll(".ah-feed p"),
              ].filter((p) =>
                p.textContent.startsWith(`Profile ${profile} sample reply `),
              );
              return (
                replies.length > previous ||
                !document.querySelector('[data-testid="older-history"]')
              );
            },
            { profile, previous },
            { timeout: 2500 },
          );
        } catch (error) {
          if (!(error instanceof errors.TimeoutError)) throw error;
        }
      }
      assert.equal(
        await older.count(),
        0,
        `${history}: history not fully paged in`,
      );
      if (profile === "a") {
        await feed
          .getByTestId("agent-notice")
          .getByText("Sample worksheet checked")
          .waitFor();
        await feed.getByTestId("file-offer").waitFor();
        if (new URL(origin).hostname === "app.oh.localhost") {
          await feed.getByTestId("view-offer").waitFor();
        }
      }
    }
    const cdp = await context.newCDPSession(page);
    if (cpuRate !== 1)
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpuRate });
    if (streaming) {
      await field.fill("pitkä virta");
      await send.click();
      await feed.getByText(progress(5)).first().waitFor();
    } else await sleep(750);
    await field.focus();
    assert.equal(await field.inputValue(), "");
    assert.equal(await field.getAttribute("data-working"), String(streaming));
    const nodes = await feed.locator("*").count();
    if (heavy) assert(nodes >= 2000, "heavy transcript is not mounted");
    const renderedReplies = turns ? await profileReplies.count() : undefined;
    if (turns)
      assert.equal(
        renderedReplies,
        turns,
        `${history}: missing rendered replies`,
      );
    const viewOfferCards =
      profile === "a"
        ? await feed.getByTestId("view-offer").count()
        : undefined;
    if (process.env.PROFILE) {
      await cdp.send("Profiler.enable");
      await cdp.send("Profiler.start");
    }
    await page.evaluate(instrument, { block });
    const submissions = [];
    const sent = [];
    const start = performance.now() + 40;
    for (const [i, char] of [...text].entries()) {
      // Do not await each key's CDP ACK: the page can be backlogged without
      // making the keyboard producer slow down to match it.
      await sleep(Math.max(0, start + i * msPerKey - performance.now()));
      const code = char === " " ? "Space" : `Key${char.toUpperCase()}`;
      const virtual = char === " " ? 32 : char.toUpperCase().charCodeAt(0);
      const timestamp = (performance.timeOrigin + performance.now()) / 1000;
      sent.push(timestamp * 1000);
      const params = {
        key: char,
        code,
        windowsVirtualKeyCode: virtual,
        timestamp,
      };
      submissions.push(
        cdp.send("Input.dispatchKeyEvent", {
          ...params,
          type: "keyDown",
          text: char,
          unmodifiedText: char,
        }),
      );
      submissions.push(
        cdp.send("Input.dispatchKeyEvent", { ...params, type: "keyUp" }),
      );
    }
    await Promise.all(submissions);
    await sleep(250);
    const data = await page.evaluate(() => window.stopTypingProbe());
    const name = caseName(history, streaming);
    if (process.env.PROFILE) {
      const { profile } = await cdp.send("Profiler.stop");
      await writeFile(
        join(output, `${name}.cpuprofile`),
        JSON.stringify(profile),
      );
    }
    const relative = sent.map((stamp) => stamp - data.timeOrigin);
    const present = data.events.filter((e) => e.name === "keydown");
    const summary = {
      name,
      chromium: browser.version(),
      cpuRate,
      block,
      nodes,
      renderedReplies,
      viewOfferCards,
      stillStreaming: (await field.getAttribute("data-working")) === "true",
      producerJitter: stats(
        relative.slice(1).map((t, i) => Math.abs(t - relative[i] - msPerKey)),
      ),
      producerToKeydown: stats(data.keys.map((e, i) => e.at - relative[i])),
      producerToValueFrame: stats(
        relative.flatMap((stamp, i) => {
          const frame = data.frames.find((f) => f.length >= i + 1);
          return frame ? [frame.at - stamp] : [];
        }),
      ),
      keydownToPresentation: stats(present.map((e) => e.duration)),
      eventQueue: stats(present.map((e) => e.processingStart - e.start)),
      sameFrameMax: Math.max(
        0,
        ...data.frames.map(
          (f, i) => f.length - (data.frames[i - 1]?.length ?? 0),
        ),
      ),
      tasks: stats(data.tasks.map((t) => t.duration)),
      loafs: stats(data.loafs.map((f) => f.duration)),
    };
    await writeFile(
      join(output, `${name}.json`),
      JSON.stringify({ summary, sent: relative, ...data }, null, 2),
    );
    console.log(JSON.stringify(summary));
    assert.equal(data.value, text);
    assert.equal(data.frames.at(-1)?.length, text.length);
    assert.equal(data.keys.map((e) => e.char).join(""), text);
    assert.equal(data.inputs.map((e) => e.char).join(""), text);
    assert(
      data.keys.every((e) => e.trusted) && data.inputs.every((e) => e.trusted),
    );
    assert.equal(
      summary.stillStreaming,
      streaming,
      "streaming state changed before the final sample",
    );
    if (check) {
      assert(
        summary.producerJitter.max < 45,
        "producer scheduling noise; rerun",
      );
      assert(
        summary.producerToValueFrame.p95 < 500 &&
          summary.producerToValueFrame.max < 1000,
        `${name}: composer text fell behind its input`,
      );
    }
  } finally {
    await context.close();
  }
}

try {
  if (process.env.CASE) {
    assert(
      runs.some((args) => caseName(...args) === process.env.CASE),
      "unknown CASE",
    );
  }
  for (const [history, streaming] of runs) {
    if (process.env.CASE && process.env.CASE !== caseName(history, streaming))
      continue;
    await run(history, streaming);
    if (block) break;
  }
} finally {
  await browser.close();
}
