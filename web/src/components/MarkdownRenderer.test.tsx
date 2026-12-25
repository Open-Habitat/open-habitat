import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FileDocumentContext, FileLinkContext, FileLinkHome } from "./fileRefs";
import MarkdownRenderer from "./MarkdownRenderer";

afterEach(cleanup);

// Representative model reply syntax, not transcripts from the live server.
const samples = [
  ["See docs/asennus.md.", "docs/asennus.md", { path: "docs/asennus.md" }],
  ["See `notes.txt`.", "notes.txt", { path: "notes.txt" }],
  ["See [notes](docs/notes.txt).", "notes", { path: "docs/notes.txt" }],
  [
    "See `.agents/skills/create-presentation/SKILL.md:3-4`.",
    ".agents/skills/create-presentation/SKILL.md:3-4",
    { path: ".agents/skills/create-presentation/SKILL.md", line: 3, end: 4 },
  ],
  ["See `.env.example`.", ".env.example", { path: ".env.example" }],
  ["See `./example.com`.", "./example.com", { path: "example.com" }],
  ["See [folder](./src/components/).", "folder", { path: "src/components/" }],
  ["See `src/components/`.", "src/components/", { path: "src/components/" }],
  ["See src/components/.", "src/components/", { path: "src/components/" }],
  [
    "Changed `src/main.ts:42-48`.",
    "src/main.ts:42-48",
    { path: "src/main.ts", line: 42, end: 48 },
  ],
  [
    "See src/main.ts:42:7, then continue.",
    "src/main.ts:42:7",
    { path: "src/main.ts", line: 42 },
  ],
  [
    "See [the entry point](src/main.ts:42).",
    "the entry point",
    { path: "src/main.ts", line: 42 },
  ],
  [
    "See [source](./src/main.ts#L42-L48).",
    "source",
    { path: "src/main.ts", line: 42, end: 48 },
  ],
  [
    "See [legacy](src/main.ts#L42-48).",
    "legacy",
    { path: "src/main.ts", line: 42, end: 48 },
  ],
  [
    "Updated (src/main.ts:42).",
    "src/main.ts:42",
    { path: "src/main.ts", line: 42 },
  ],
] as const;

describe("file links in rendered Markdown", () => {
  it.each([
    ["portal.azure.com", "https://portal.azure.com"],
    ["`shell.azure.com`", "https://shell.azure.com"],
    ["[Entra](entra.microsoft.com)", "https://entra.microsoft.com"],
    [
      "[Entra][site]\n\n[site]: entra.microsoft.com",
      "https://entra.microsoft.com",
    ],
    ["`http://example.com`", "http://example.com"],
    ["[Azure](https://portal.azure.com)", "https://portal.azure.com"],
    [
      "https://example.com/docs/readme.md",
      "https://example.com/docs/readme.md",
    ],
    ["example.fi/docs/readme.md", "https://example.fi/docs/readme.md"],
    ["[`shell.azure.com`](https://example.com)", "https://example.com"],
  ])("opens web addresses outside the editor: %s", (text, href) => {
    for (const editor of [true, false]) {
      const open = vi.fn();
      const { container, unmount } = render(
        <FileLinkContext.Provider value={editor ? { open } : null}>
          <MarkdownRenderer text={text} />
        </FileLinkContext.Provider>,
      );
      const link = screen.getByRole("link");
      expect(link.getAttribute("href")).toBe(href);
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toContain("noopener");
      expect(container.querySelectorAll("a a, .ah-file-link")).toHaveLength(0);
      fireEvent.click(link);
      expect(open).not.toHaveBeenCalled();
      unmount();
    }
  });
  it.each(samples)("opens the referenced file: %s", (text, label, expected) => {
    const open = vi.fn();
    render(
      <FileLinkContext.Provider value={{ open }}>
        <MarkdownRenderer text={text} />
      </FileLinkContext.Provider>,
    );
    const link = screen.getByRole("link");
    expect(link.textContent).toBe(label);
    fireEvent.click(link);
    expect(open).toHaveBeenCalledWith(expected, expect.any(String));
  });

  it("links any absolute or home path the person names, never a climb", () => {
    const open = vi.fn();
    const home = "/home/alice";
    const text =
      "`/home/alice/src/project/src/main.ts:42-44` ~/src/other/lib.go:7 /home/alice/notes/plan.md `/home/bob/src/project/a.ts` /etc/config.json ~/src/../etc/a.ts `/home/alicex/a.ts` [up](~/../bob/a.ts)";
    const { container } = render(
      <FileLinkContext.Provider value={{ open, home }}>
        <FileLinkHome.Provider value={home}>
          <MarkdownRenderer text={text} />
        </FileLinkHome.Provider>
      </FileLinkContext.Provider>,
    );
    const links = [...container.querySelectorAll(".ah-file-link")];
    expect(links.map((a) => a.textContent)).toEqual([
      "/home/alice/src/project/src/main.ts:42-44",
      "~/src/other/lib.go:7",
      "/home/alice/notes/plan.md",
      "/home/bob/src/project/a.ts",
      "/etc/config.json",
      "/home/alicex/a.ts",
    ]);
    for (const a of links) fireEvent.click(a);
    // Below the home a path reads as ~/; elsewhere it stays absolute, and
    // the kernel decides at opening whether the person may read it.
    expect(open.mock.calls.map(([ref]) => ref)).toEqual([
      { path: "~/src/project/src/main.ts", line: 42, end: 44, home: true },
      { path: "~/src/other/lib.go", line: 7, home: true },
      { path: "~/notes/plan.md", home: true },
      { path: "/home/bob/src/project/a.ts", home: true },
      { path: "/etc/config.json", home: true },
      { path: "/home/alicex/a.ts", home: true },
    ]);
  });

  it("opens names with spaces and non-ASCII letters, decoding a Markdown destination once", () => {
    const open = vi.fn();
    const text =
      "`docs/Kokous muistio.md:12` Pöytäkirja.md [a](docs/Kokous%20muistio.md#L2) [b](<~/src/other/Kevät 2026/Pöytäkirja.md:3>) [c](P%C3%B6yt%C3%A4kirja.md) `git add src/main.ts` `see the notes` [d](docs/a%2520b.md)";
    const { container } = render(
      <FileLinkContext.Provider value={{ open }}>
        <MarkdownRenderer text={text} />
      </FileLinkContext.Provider>,
    );
    const links = [...container.querySelectorAll(".ah-file-link")];
    for (const a of links) fireEvent.click(a);
    expect(open.mock.calls.map(([ref]) => ref)).toEqual([
      { path: "docs/Kokous muistio.md", line: 12 },
      { path: "Pöytäkirja.md" },
      { path: "docs/Kokous muistio.md", line: 2 },
      { path: "~/src/other/Kevät 2026/Pöytäkirja.md", line: 3, home: true },
      { path: "Pöytäkirja.md" },
    ]);
    expect(
      [...container.querySelectorAll("code")].map((c) => c.textContent),
    ).toEqual(expect.arrayContaining(["git add src/main.ts", "see the notes"]));
  });

  it("keeps home and absolute links where no editor is offered, as read-only views", () => {
    const open = vi.fn();
    const { container } = render(
      <FileLinkContext.Provider value={{ open, editor: false }}>
        <MarkdownRenderer text="`src/main.ts:4` `~/attachments/report.txt:2` [conf](/etc/app.conf)" />
      </FileLinkContext.Provider>,
    );
    const links = [...container.querySelectorAll(".ah-file-link")];
    expect(links.map((a) => a.textContent)).toEqual([
      "~/attachments/report.txt:2",
      "conf",
    ]);
    for (const a of links) fireEvent.click(a);
    expect(open.mock.calls.map(([ref]) => ref)).toEqual([
      { path: "~/attachments/report.txt", line: 2, home: true },
      { path: "/etc/app.conf", home: true },
    ]);
  });

  it("does not scan code blocks, URLs or traversal for file suffixes", () => {
    const open = vi.fn();
    const text =
      "../other/main.ts:42 /etc/../config.json //host/a.ts\n\n```ts\nsrc/main.ts:42\n```\n\n[web](https://example.com/src/main.ts#L42) [bad](javascript:alert(1)) [escape](../other/main.ts:42)";
    const { container } = render(
      <FileLinkContext.Provider value={{ open }}>
        <MarkdownRenderer text={text} />
      </FileLinkContext.Provider>,
    );
    expect(container.querySelectorAll(".ah-file-link")).toHaveLength(0);
    expect(screen.getByRole("link").getAttribute("href")).toBe(
      "https://example.com/src/main.ts#L42",
    );
    expect(open).not.toHaveBeenCalled();
  });

  it("resolves relative links and images against the previewed workspace file", async () => {
    const open = vi.fn();
    const image = vi.fn(
      async (_path: string) =>
        new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], {
          type: "image/png",
        }),
    );
    URL.createObjectURL = vi.fn(() => "blob:workspace-chart");
    URL.revokeObjectURL = vi.fn();
    render(
      <FileLinkContext.Provider value={{ open }}>
        <FileDocumentContext.Provider
          value={{ path: "docs/notes/readme.md", image }}
        >
          <MarkdownRenderer
            text={
              "See [parent](../top.md) and `scripts/check.sh`.\n\n![Chart](../img/chart.png)"
            }
            document
          />
        </FileDocumentContext.Provider>
      </FileLinkContext.Provider>,
    );
    fireEvent.click(screen.getByRole("link", { name: "parent" }));
    expect(open).toHaveBeenCalledWith(
      { path: "docs/top.md" },
      expect.any(String),
    );
    fireEvent.click(screen.getByRole("link", { name: "scripts/check.sh" }));
    expect(open).toHaveBeenCalledWith(
      { path: "scripts/check.sh" },
      expect.any(String),
    );
    const chart = await screen.findByRole("img", { name: "Chart" });
    expect(chart.getAttribute("src")).toBe("blob:workspace-chart");
    expect(image).toHaveBeenCalledWith("docs/img/chart.png");
  });

  it("does not invent alt text for an image without a description", async () => {
    const { container } = render(
      <MarkdownRenderer text="![](https://example.test/badge.svg)" />,
    );
    await screen.findByText("", { selector: "span" });
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("span")?.textContent).toBe("");
    expect(container.textContent).toBe("");
  });

  it("keeps only attachment downloads and fragment links as local browser destinations", () => {
    const attachment =
      "/api/v1/attachments/11111111-1111-4111-8111-111111111111";
    render(
      <MarkdownRenderer
        text={`[report.pdf](${attachment}) [section](#section) [relative](./docs/readme.md#section) [absolute](/docs/readme.md#section) [unknown](docs/readme.md#section)`}
      />,
    );
    const [download, fragment] = screen.getAllByRole("link");
    expect(screen.getAllByRole("link")).toHaveLength(2);
    expect(download.getAttribute("href")).toBe(attachment);
    expect(download.getAttribute("download")).toBe("report.pdf");
    expect(fragment.getAttribute("href")).toBe("#section");
    expect(fragment.hasAttribute("target")).toBe(false);
  });

  it("keeps code labels inside a single anchor and opens the destination, not the label", () => {
    const open = vi.fn();
    const { container } = render(
      <FileLinkContext.Provider value={{ open }}>
        <MarkdownRenderer text="[`src/old.ts:1`](src/main.ts:42) and [`src/main.ts`](https://example.com)" />
      </FileLinkContext.Provider>,
    );
    expect(container.querySelectorAll("a")).toHaveLength(2);
    fireEvent.click(screen.getAllByRole("link")[0]);
    expect(open).toHaveBeenCalledWith(
      { path: "src/main.ts", line: 42 },
      expect.any(String),
    );
  });

  it("leaves file references inert without an editor", () => {
    const { container } = render(
      <MarkdownRenderer text="`src/main.ts:42`, src/main.ts:42 and [source](src/main.ts:42), `src/` and [folder](./src/)" />,
    );
    expect(container.querySelectorAll("a")).toHaveLength(0);
    expect(container.textContent).toContain("and source");
  });
});

// A selection lives on DOM nodes; a re-render must leave those nodes in place.
describe("a rendered reply under a selection", () => {
  it("keeps code blocks, links and inline code while the reply grows", () => {
    const text =
      "See `src/main.ts` and [docs](https://example.com).\n\n```sh\nls\n```\n";
    const ui = (reply: string) => (
      <FileLinkContext.Provider value={{ open: vi.fn() }}>
        <MarkdownRenderer text={reply} />
      </FileLinkContext.Provider>
    );
    const { container, rerender } = render(ui(text));
    const nodes = () =>
      ["figure", "pre", "a[href^='http']", "a[href^='#']"].map((selector) =>
        container.querySelector(selector),
      );
    const before = nodes();
    expect(before.every(Boolean)).toBe(true);
    rerender(ui(`${text}\nLisää tekstiä.`));
    nodes().forEach((node, index) => {
      expect(node).toBe(before[index]);
    });
  });

  it("leaves a selection in a streamed paragraph when more text arrives", () => {
    const start = "Ensimmäinen lause, joka on tarpeeksi pitkä. ".repeat(4);
    const { container, rerender } = render(<MarkdownRenderer text={start} />);
    const first = container.querySelector("p")?.firstChild;
    if (!first) throw new Error("no paragraph text");
    const range = document.createRange();
    range.setStart(first, 2);
    range.setEnd(first, 12);
    const selected = range.toString();
    rerender(<MarkdownRenderer text={`${start}lisää sanoja virrasta`} />);
    expect(container.querySelector("p")?.firstChild).toBe(first);
    expect(range.toString()).toBe(selected);
    expect(container.querySelector("p")?.textContent).toBe(
      `${start}lisää sanoja virrasta`,
    );
  });
});
