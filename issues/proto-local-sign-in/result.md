# Local sign-in demo, round 1: result

**Lyhyesti:** demo on valmis Habitat-näkymäksi. Siinä on kolme suuntaa, ja
jokainen kulkee koko polun: asennus päättyy, ensimmäinen käynti, Habitatissa
omistajana, seuraava kirjautuminen, Asetukset › Kirjautuminen, kadonnut
pääsyavain ja virhetilanteet. Suositus on **1 · Linkki**. Valintaa varten
alla on kuusi kysymystä.

Round: `design-system/prototypes/rounds/2026-12-03-paikallinen-kirjautuminen-1/`
(`NOTES.md` lists the production parts it reuses). Build and check from the
repository root:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-03-paikallinen-kirjautuminen-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 600 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-03-paikallinen-kirjautuminen-1 --out <dir>
```

The build is `design-system/prototypes/dist/2026-12-03-paikallinen-kirjautuminen-1/offline.html`
(one self-contained file, no network, embedded fonts). The picker reads
`1 · Linkki`, `2 · Koodi`, `3 · Puhelin`. A step guide sits on the left. Every
step can be jumped to, and its hint says what to click next. *Aloita alusta*
restarts the walkthrough. The terminal, the browser window, the browser/OS
passkey dialogs and the phone are simulated. The Habitat pages inside them
use production components: the onboarding frame's classes, `Button`,
`TextField`, the app shell with rail and account menu, and `AccountSettings`
on Tili with the round's Kirjautuminen card. The demo is in Finnish only; an
English toggle would have meant a second copy of every simulated string.

## Axis and directions

The axis is **how the first browser proves it may become the owner**.

| # | Direction | What it decides | When it is right | Its cost |
|---|---|---|---|---|
| 1 | **Linkki** (recommended) | The one-time link alone is enough. Whoever opens it within 30 minutes, and creates a passkey, becomes the owner. | The installer opens the link right away, usually on the machine running the SSH session. | A link that leaks during those 30 minutes (pasted into a chat, shown on a shared screen) could be used by someone else first. The "already used" page is how the owner would notice. |
| 2 | **Koodi** | The link opens a page with a 6-character code. The code has to be typed into the terminal that is still waiting, and only then can the browser continue. Browser and terminal are side by side. | Installations where the link travels through other people or channels. | The installer has to stay open and interactive (unattended cloud-init or Ansible runs need a separate `confirm` command). It is one more step, every time, including recovery. |
| 3 | **Puhelin** | The terminal prints a QR code. The phone opens the setup page, and its synced passkey becomes the owner's first credential. The computer signs in through the phone (cross-device QR) and is offered "Tallenna tähän koneeseen". | Owners who want a recovery-proof credential from day one (iCloud/Google sync). | Two devices from the first minute, and Bluetooth for cross-device passkeys. Until the computer gets its own passkey, every computer sign-in goes through the phone. |

**Recommendation: 1 · Linkki.** Three properties make the link safe enough on
its own: it lasts 30 minutes, it works once, and it is used up only when a
passkey has been created. The secret sits in the URL fragment, so it never
reaches a proxy or an access log. Direction 2 adds real protection only
against a leaked link, and it pays for that in every installation and every
recovery. Direction 3's strength (a synced passkey) is still available in
direction 1: the passkey dialog offers "iPhone tai Android (QR)", and the home
page nudges the owner to add a second device.

## What every direction shares

1. **Install ends** (`open-habitat host apply …`). The installer prints the
   one-time link, its expiry time (30 min, one use) and the recovery command.
2. **First visit.** A setup page in the onboarding frame (Omistajan tili →
   Pääsyavain → Habitat) asks for an optional display name and a Linux
   account name. The account name is prefilled from the SSH user who ran the
   installer (`aino`) and checked live. Because that name belongs to the SSH
   account, it is taken. The page explains why the owner still gets an
   account of their own (the SSH account has sudo, and the browser's agents
   would get it too) and offers free names (`aino-habitat`, `ainov`). It also
   rejects invalid and reserved names. *Luo pääsyavain* opens the simulated
   browser/OS dialog: Tämä Mac (Touch ID), iPhone/Android (QR), Windows Hello
   or Turva-avain, each with its own confirmation.
3. **Lands in Habitat** as the owner, with an empty workspace list and a
   welcome that names the server and the Linux account. A one-line nudge
   suggests adding a spare passkey.
4. **Next sign-in** on the same device: *Kirjaudu pääsyavaimella*, then one
   Touch ID prompt, with "Käytä toista laitetta" as the way out.
5. **Settings › Tili › Kirjautuminen.** A list of passkeys with device,
   date added and last use, and a "tämä laite" badge. *Lisää pääsyavain*
   opens the same OS dialog, with the phone via QR. Each passkey can be
   renamed or removed (with a confirmation). The last passkey cannot be
   removed, and the page says why. A row gives the recovery command.
6. **Lost passkey.** In a new SSH session, root runs
   `sudo open-habitat sign-in link --owner`, which prints a new one-time link
   (QR as well in direction 3, a code prompt in direction 2). The page shows
   which account it recovers and that root created the link, then adds a new
   passkey and offers to remove the old ones, all ticked by default.
7. **Errors.** *Vanhentunut linkki* says how to make a new link and does not
   reveal the account. *Käytetty linkki* says when the link was used and what
   to do if it was not you. *Ei pääsyavaimia* says the link is still unused,
   so it works in another browser or on the phone (QR shown), and offers
   *Kopioi linkki*.

## Proposed command names

- `open-habitat sign-in link --owner` (as root) prints a new one-time owner
  link that adds a passkey. The same command is printed at the end of
  `host apply`. In direction 2 it waits for the code.
- Direction 2 only: `open-habitat sign-in confirm <code>` for installs that
  are not interactive.
- Later, not in the demo: `open-habitat sign-in passkeys --owner [--json]`
  to list the owner's passkeys, and
  `open-habitat sign-in revoke --owner <id>|--all` to revoke them from SSH
  when no browser is available.

`sign-in` is a new top-level noun beside `host`. It is not `host sign-in …`,
because the link is about a person, not about converging the host. That
choice is itself open (question 5).

## Host facts the view assumes

The installer knows the invoking SSH user (`SUDO_USER`) and the domain. The
gateway can tell whether a Linux name is free or reserved before the account
is created. The provisioning broker creates the owner's account on the first
passkey, the same "creates an account on first approved login" authority it
has today, now approved by the one-time link instead of the admission list.
Passkeys are stored per Habitat identity. The browser reports an
authenticator name (AAGUID → "iCloud-avainnippu", "Windows Hello",
"YubiKey"), which becomes the passkey's default name.

## Decisions for later review

- **The link is used up when the passkey is created, not when the page
  opens.** The alternative was on open. Chat apps and mail scanners prefetch
  links, and a prefetch would burn the link before the person arrives.
- **The secret is in the URL fragment (`/setup#…`).** The alternative was a
  query string. The fragment never reaches reverse-proxy or access logs, and
  the page posts it.
- **30 minutes, one use.** Shorter (10 min) would break a pause during
  install. Longer widens the leak window.
- **The account name is prefilled from the SSH user even though it collides.**
  The alternative is to prefill a free name right away (`aino-habitat`). The
  brief asked to show the collision. In the product, a free suggestion with
  the same explanation is probably smoother (question 3).
- **The owner gets a new Linux account, never the SSH (sudo) account.** This
  follows the `oidc-sign-in` decision. Mapping the browser to a sudo account
  would give browser agents root reach.
- **The last passkey cannot be removed in Settings**, and recovery is the
  only way out. The alternative was allowing it with a warning. Removing it
  would lock the owner out until root acts.
- **Recovery ticks every old passkey for removal by default.** The
  alternative is nothing ticked. A person recovering has usually lost or had
  a device stolen. "Säilytä kaikki" is one click.
- **A removed passkey also signs out its browser sessions.** The alternative
  was keeping sessions alive. Removal is the response to a stolen device.
- **Demo text is Finnish only** (see above).

## Questions for the maintainer

1. Which direction: 1 Linkki (recommended), 2 Koodi or 3 Puhelin? Or 1 with
   2's code only for the recovery link, which travels later and less
   attentively?
2. Should the owner's setup also offer a passkey on the phone right away,
   like direction 3's ending ("Lisää varalle puhelin"), instead of only the
   home-page nudge?
3. Account name: prefill the SSH user and show the collision (as in the
   demo), or prefill a free derived name?
4. Is the display name worth asking at setup, or should it wait for Settings?
5. Command noun: `open-habitat sign-in link --owner` (proposed), or under
   `host` (`open-habitat host owner-link`)?
6. Should the recovery link name the account it recovers in the terminal
   output (as in the demo), or show it only after the page opens?

## Checks and evidence

- `check-round.mjs` passed: 92 captures across 3 directions, light and dark,
  1440 and 390 px, with no console errors or network requests. The click
  lists walk each direction from the terminal to Habitat (direction 1 then on
  to Settings).
- A scratch walkthrough script (not committed) drove the other flows at both
  widths: Settings (add a phone passkey, rename, remove), recovery in all
  three directions (including a wrong code in direction 2), next sign-in,
  direction 3's "save to this computer", the three error pages and sign-out.
  All 16 passed without console errors.
- Screenshots are outside the repository in
  `/var/tmp/agent-keep/proto-local-sign-in/` (`check/` and `walk/`). All
  content is synthetic (`habitat.example.org`, invented people).
