# Website

The public website at `open-habitat.ai`: a front page that shows a visitor
what Open Habitat is for, and the documentation. It is an Astro and Starlight
project built by `.github/workflows/pages.yml` to GitHub Pages. `npm ci && npm
run build` here writes `dist/`; `npm run dev` previews it. The site is English
only, at the root (`/`); there is no Finnish version. The one exception is the
[translation review pages](#translation-review-pages).

This is the one part of the repository that strangers read before they know
anything else about the project, so what it says and what it loads are held
to promises the reader can rely on. Those come first; how the site is put
together follows.

## What the site keeps true

**The front page is a demo and marketing material**, not a technical
description. It shows what a well-used, well-configured environment can do,
including what does not ship with it (a skill a person wrote, a program
installed afterwards), but never anything the environment cannot do. It does
not compare Open Habitat with other products or other ways of using AI.

**The documentation's claims match the product as it is.** They rest on
`docs/product.md`, `docs/operations.md` or the code, and nothing unbuilt is
promised. Another tool is named only where it makes the point clearer, and
only with a claim its own public docs support, written as a short paragraph
that leads with Open Habitat's difference, not as a feature table.

**Maturity is stated as the release line.** The front page names the
pre-release line (0.1, published as `v0.1.N` pre-releases on GitHub Releases)
with its caveat beside it: formats and interfaces still change. They do, so
the site never claims stability.

**Pages describe what Open Habitat does, not a release.** No "Coming" sections, per-release version statements or upgrade notes on documentation pages: nobody keeps them current, so they go stale. Release-specific changes belong in the changelog and release notes.

**The security model is not overstated.** Unix accounts separate people from
each other, not an agent from its owner, and root is root: the server's
administrator can read every home. The documentation's security model
(`src/content/docs/docs/security.md`) says so and the front page's footer
links to it; a page that makes a security claim says this in place, because a
reader choosing where to put their files decides on it.

**The site is self-contained.** No cookies, analytics, trackers, external
fonts or scripts, no CDN; every image, video and font comes from the site's
own origin, and the front page's footer says so to the reader. Links out are
fine. The front page's check fails on any request to another origin.

**No installation's details**, as everywhere in this repository: no
customers, pilots, real hosts or accounts. The people, companies and servers
on the pages are made up.

## The front page is a prototype round

The front page (`src/pages/index.astro`) is rendered at build time by a
prototype round's own `render.mjs`, so editing that round edits the public
site at its next publish, with no change here. `landing.mjs` holds the
round's location in one constant (`landingRound`, today
`design-system/prototypes/rounds/2026-11-28-oss-etusivu/`) and the Vite plugin
that hands the page the rendered HTML, CSS and browser script. The round
renders in the build's Node process, not in Vite's bundle, because it finds
its own files through `import.meta.url`.

In the round, `content.mjs` holds every sentence on the page and `page.mjs`
lays them out. Feature rows show screens from the landing page v1 round
beside it (`2026-11-23-etusivu-v1/`, read in place) or the round's own
(`screens.mjs`: the connectors hub, the program cloud and the rows' live
demos). The page brings its own top bar and footer, so the Astro shell is
only the head. The logos are inline SVG from `logos/`, whose `index.json`
records each one's source and licence; the six that are not CC0 are credited
by name in the footer, which also carries the font licence, so a logo added
or replaced needs its entry there.

### Themes

The front page has Päivä and Yö, from the brand's themes like the rest of the
site, and no Korkea kontrasti. Its top bar carries a Day/Night choice drawn as
the product's theme segments. The choice is stored where the documentation
stores its own (`localStorage['starlight-theme']`: `light`, `dark` or empty
for Auto), so a reader's pick carries both ways; until the reader picks, the
page follows the system as Starlight's Auto does. The shell's head sets
`data-theme` before the styles, because a Yö reader would otherwise see a
light flash; without JavaScript the page is Päivä.

The page's frame (hero, rows, hub, program cloud, install prompt, footer) is
drawn in both themes, and product screens drawn with the product's CSS follow
the theme, since the product has Yö too. The hero capture and demo posters
have separate Day and Night images, selected from the resolved page theme;
without JavaScript they show Day. A program logo that would not stand out on
Yö's page is lightened at build time to 4.5:1 (`screens.mjs`).

### Live demos

Five feature rows show a live demo: a self-contained HTML scene in an iframe
sandboxed to `allow-scripts` (no same origin), over its poster. Nothing a
scene loads may come from outside its file, which is what lets it run in that
sandbox and keeps the site self-contained.

The behaviour around a demo exists to keep the page light and steady for a
reader who came to read:

- A demo starts on its poster with a play button and the scene's length
  (`DEMOS` in `screens.mjs` carries the length, so the page needs no scene to
  show it). The iframe is made only when the reader presses play, so a reader
  who never plays loads no scene.
- A seekable demo has a single row of thin, proportional chapter segments
  under its poster. The readout shows the current chapter and its start time
  on the left and the full duration on the right. Hovering or keyboard focus
  previews a chapter, and activating its button starts the demo there. Keep
  the buttons named so the bare segments can be read with a screen reader.
  Copy the scene's chapter labels and starts into `DEMOS` for the poster;
  the scene stays unloaded until a play or chapter button is pressed.
- Only one demo plays: playing one pauses the one that played, and a demo
  that leaves the screen pauses. Several scenes running at once would put the
  whole page's worth of animation on every reader.
- The iframe takes no pointer events, so the wheel over it scrolls the page.
- The poster stays over the iframe until the scene's first `state` answer,
  which comes only once the scene has drawn its first frame, and then fades
  out (cut under reduced motion). Before that the iframe shows a blank page
  and the unscaled stage, which read as a flash.
- Full screen is the frame element's own `requestFullscreen()`, and its
  button is left out where the page may not go full screen.

A scene starts with `?theme=light` or `?theme=dark`. The page uses
`postMessage` to play or pause (`{scenecast:'pause'|'play'}`), and to switch
an open scene in place (`{scenecast:'theme', theme}`). With chapters it
sends `seek` with a time and subscribes with `follow` so the segments fill
as playback advances. The scene answers with
`{scenecast:'state', playing, t, duration, theme}`; the page accepts state
only from that iframe's window.

### Binary assets

The page's images, demo scenes and posters are not in the round. The workers
that make them leave them in `$ETUSIVU_ASSETS`, outside git, as
`<id>/<name>`. `ETUSIVU_ASSETS=<dir> node scripts/sync-landing-assets.mjs`
copies exactly the files the page uses into `public/landing/<id>/` (served as
`/landing/<id>/<name>`) and removes files it no longer uses; `--check` only
reports. These files are published as they are, so the conductor looks at
each one at full size and commits `public/landing/` by hand. The build fails,
listing the files, while an asset the page uses is missing there.

### Checking it

`node scripts/check-landing.mjs dist <shots>` serves a build and exercises
`/` at 1440 and 390 px in Päivä and Yö, and it is the test for everything
above: the theme choice (follows the system, switches by mouse and keyboard,
holds over a reload and on the documentation), WCAG AA contrast of the
frame's text in both themes, Show work, Copy and the clipboard, every demo
rule (no scene before play, no blank frame or jump as play is pressed, pause
and resume in the same iframe, one demo at a time, full screen, pausing off
screen), the wheel over demos and screens, reduced motion and touch. It fails
on a console error or warning, a failed request, a request to another origin,
a broken image or sideways scrolling. The script's header has the full list;
`<shots>` receives screenshots and belongs outside the repository.

## Blog

Add `src/content/blog/<slug>.md` with `title`, `description`, `date`
(`YYYY-MM-DD`), `draft`, and optionally `author` (defaults to Jari
Mustonen), and optionally `video`: a post without it is text and figures
only. Keep the Markdown short and let the scene show the work. Set
`draft: true` until the post is approved: the dev server can preview its
URL, but production emits neither the page nor an entry in `/blog/` or
`/blog/rss.xml`. The index and feed share one newest-first list so readers
and subscribers see the same posts.

`date` is a calendar day. The feed's `pubDate` and the page's
`article:published_time` need a moment, and use noon UTC of that day
(`publishedAt` in `src/blog.ts`): midnight UTC is the previous evening in the
Americas and makes an afternoon post look most of a day old, while noon falls
on the post's own date in nearly every time zone. A post that goes out before
noon UTC is briefly dated a few hours ahead.

The feed carries each post in `content:encoded` as a feed reader can show it
(`src/pages/blog/rss.xml.ts`): site links absolute, a code block as plain
preformatted text, an inline SVG replaced by its `<title>` and a link to the
post, and the demo as its poster linking to the post. So give an inline
figure a `<title>` that says what it shows; it is all a subscriber gets of
it.

`video.placement` is `top` (default: the post opens with the demo) or `end`
(the text sets up the point and the demo follows it).

`video.live`, `video.poster` and `video.posterDark` are root-relative URLs
for reviewed files in `public/`; `video.alt` describes the poster and
`video.length` is the duration in seconds. Use the same self-contained,
script-sandboxed scenes as the front page. The shared frame uses chapters
when the scene reports them with seek/follow support. With such a scene,
list `{ label, start }` entries in `video.chapters` (seconds, starting at
zero) so the shared chapter bar works before play. Keep labels short enough
for the readout on a phone. Show the contents in the scene itself rather
than repeating them beside the video. Scenes without seek support should
omit this field.

The post's page and feed item show the demo's Day poster as a 1200 × 675
JPEG, `/blog/<slug>/share.jpg`, rendered from `video.poster` at build time
(`src/pages/blog/[slug]/share.jpg.ts`). It is the post's `og:image`, described
by `video.alt`, because link previews and feed readers often do not take
WebP, and it is generated so that no second file can drift from the poster.
A post without a demo shares the site's image unless it names its own:
`share.image` (a reviewed PNG, JPEG or WebP in `public/`, 16:9) with
`share.alt`, rendered to the same `share.jpg`.
Without JavaScript the demo cannot play; a `<noscript>` line under it says so
and links to the poster.

The publish job runs `check-landing.mjs` against the production blog and
against `npm run build:blog-check` (`dist-blog-check/`, never published),
which enables the two draft fixtures (one with a demo, one without) so
playback and a text-only page are tested whatever is published. Each built
post is checked for off-origin requests, its share image and publication
time, and, when it has a demo, working playback and the no-script note; the
feed must parse and carry each post without relative links or markup a
reader cannot show. The demo fixture also checks that the chapter bar can
start the scene by keyboard and follows playback. `npx playwright install chromium` supplies
the browser locally.

## Translation review pages

`/translate/<tag>.html` (today `zh-CN`, `zh-TW` and `ja`) is where a native reader
checks a drafted interface language, on a phone if they like, without an
account on a Habitat. The README, CONTRIBUTING.md and posts elsewhere link to
these addresses, so they do not change.

`npm run build:translations` writes them into `dist/` after `npm run build`:
`scripts/translation-pages.mjs` takes the catalogs of the newest release tag
that the published commit contains and renders them with this commit's
`web/scripts/native-review.mjs` (it needs `npm ci --prefix web`). A reader so
corrects the words people have on their servers, and the page names that
release. The files are output and are not committed. A language that no
release has yet gets no page, and the script says so. Publishing the website
after a release is what refreshes them (`OSS-RELEASE.md`).

They keep the site's promises: one file each, nothing loaded or sent, no
cookies. Corrections stay in the reader's own browser storage until they send
them by email or copy them. The address `jari.mustonen@iki.fi` is shown as
text, and **Send by email** copies the corrections and opens a `mailto:`
message whose subject names the language and release. When the whole encoded
link would reach 1,900 characters, the body carries the release line and asks
the reader to paste the text that is on the clipboard; the clipboard gets the
full text either way. They carry `noindex`, because thousands of loose
interface sentences are no use in a search result. `node
scripts/check-translation-pages.mjs <pages-dir> <shots-dir> zh-CN zh-TW ja`
checks a generated set in Chromium and WebKit at 390 px, including the mail
link, clipboard, reload and phone width.

## Share image

What a shared link shows is in `src/share.ts`: the site's description and one
share image for every page except a blog post with a demo, which shows that
demo's poster (see Blog), used by the front page and blog's shared head (`src/components/SiteHead.astro`)
and the documentation's route middleware (`src/routeData.ts`); Starlight writes the
rest of the documentation's tags. `public/og.png` and
`public/apple-touch-icon.png` are rendered by `node scripts/og-image.mjs` from
the hero's headline and eyebrow (the round's `content.mjs`) and the hero
capture. Nothing notices when the hero changes under them, so re-render and
look at the image when it does.

## Documentation

The documentation collection (`docs.mjs`) is the site's own pages under
`src/content/docs/` plus the repository's `docs/product.md` and
`docs/operations.md`, rendered in place at build time. Those two are the
source of truth and are not copied here, since a copy would drift.

Its themes are Päivä (light) and Yö (dark), from the system or Starlight's
theme menu, which names them Day/Night (`src/content/i18n/`). Korkea
kontrasti is not in the menu: `contrast.mjs` shows it only while the menu is
on Auto and the system asks for more contrast.

## The look

The look is the product's design system itself: `astro.config.mjs` loads
`../design-system/styles.css` (tokens and bundled fonts), and
`src/styles/habitat.css` maps Starlight's variables onto the `--ah-*` tokens.
A missing value is added to the tokens, not hard-coded here, so the site and
the product cannot drift apart in colour or type. The one exception is
`src/styles/brand.css`, a local copy of the brand's themes and mark: the
design system already carries the three themes, but this file still overrides
some token values and supplies the website mark's styles. The front page
loads the same two files and adds the round's CSS. The mark is markup from
`src/components/mark.ts` and CSS states; its animations stop under reduced
motion.

## Indexing and publishing

`launch.mjs` holds `indexable`. While it is false every page carries
`noindex, nofollow` and `/robots.txt` disallows everything.

The site is published only by an explicit dispatch of `pages.yml` with the
commit to publish, which must be on `main`; the maintainer's publish script
lives outside this repository. A change on `main` is not live until
published.
