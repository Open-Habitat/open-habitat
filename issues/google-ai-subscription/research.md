# Google AI subscriptions: supported route and acceptance test

Research checked **5 December 2026**. Scope: preparation only; no installation,
sign-in, inference, billing change, prototype or product implementation was performed.

## Recommendation

**Test the official Antigravity CLI with the existing Ultra subscription first;
recommend a native Antigravity agent integration through ACP, not a Google
subscription model provider inside Pi.** Repeat the standalone test with an
existing paid Pro account separately. Obtain the maintainer's architecture decision
before implementing the additional agent runtime.

A supported *interface for such an integration* is documented: Google's current
FAQ and terms §6 expressly permit a third-party UI around the unmodified harness,
including ACP, and permit headless CLI calls as tools/subagents. They prohibit
moving credentials outside that runtime, turning it into a raw model proxy for an
external agent loop, and pooling individual entitlements. This is not a claim that
Habitat already supports Antigravity or that Google has certified Habitat. [1–3]

**Important source correction:** search results still returned the older FAQ
saying consumer-plan CLI wrappers were unsupported. Opening the live FAQ and terms
(and independently rendering the FAQ in a browser) returned the permission above.
Do not base the decision on that stale snippet or older forum answers. [1–2]

## What is and is not supported

| Route | Subscription verdict |
|---|---|
| Official `agy` interactive or headless CLI | Documented personal-account route; use native Google OAuth and included quota. [4–7] |
| Habitat as UI for `agy acp` | Documented interface and permitted integration category. Antigravity retains the agent, tools, settings and authentication; ACP uses subprocess stdin/stdout JSON-RPC. Not implemented/tested here. [1–3] |
| Pi calling `agy -p` as a genuine task-delegating tool/subagent | Permitted category, but not a replacement model backend for Pi's loop. Not implemented or recommended as the first product integration. [1–2,7] |
| Pi using Antigravity OAuth directly, revived legacy provider, or a CLI-to-model proxy | Not the supported route; do not build it. [1–2] |
| Gemini CLI consumer “Login with Google” | Retired **18 June 2026** for individual/free, Pro and Ultra accounts. Google's deprecation notice overrides the old Gemini CLI authentication page still advertising that login. [8–9] |
| Gemini API / Vertex AI / Google Cloud pay-as-you-go | Different authorization and accounting, not proof of consumer subscription support. [4,10] |
| Antigravity Python SDK | Current quickstart documents `GEMINI_API_KEY` and Enterprise/Vertex credentials. A consumer Pro/Ultra SDK authentication path was **not documented in the inspected guide**; do not infer one from shared branding. [11] |

### Actual pinned product, not historical Pi support

At repository commit `d5bd34df5`, `runtime/core/package-lock.json` pins both
`@earendil-works/pi-coding-agent` and `@earendil-works/pi-ai` to **1.5.2**.
The matching installed packages were inspected read-only:

- `pi-ai/dist/providers/google.js`: provider `google` uses `GEMINI_API_KEY`
  through `google-generative-ai`; no consumer OAuth method.
- `pi-ai/dist/providers/google-vertex.js` and `dist/api/google-vertex.js`:
  Cloud credentials/API-key route, not a consumer subscription adapter.
- `pi-ai/dist/providers/all.js` and the shipped JavaScript contain no
  `google-gemini-cli` or `google-antigravity` implementation.
- `pi-coding-agent/CHANGELOG.md` records removal of those built-ins;
  its bundled `docs/providers.md` documents Gemini API keys and Vertex credentials.
  Current upstream provider/subscription docs likewise do not list Google AI
  Pro/Ultra as a Pi subscription. [10,12]

Habitat also needs more than an upstream provider change:
`internal/daemon/pi_models_helper.mjs` admits the three API-key providers,
Codex OAuth and the declared Claude bridge; it does not expose Google.
`internal/daemon/pi_credentials_helper.mjs` and
`contracts/v1/pi-credential-update.schema.json` accept only OpenAI, Anthropic and
DeepSeek key updates (the schema also requires an `sk-` key). No Antigravity/ACP
integration was found in the inspected `internal/`, `contracts/v1/` and core
manifest. Widening a credential enum would neither implement ACP nor make a
subscription-backed model provider supported.

## Quota and money

Ultra and paid Pro both have included quota, with different limits; trial Pro is
not equivalent to paid Pro. Google describes five-hour and weekly limits, varying
with capacity/work, rather than a guaranteed fixed prompt count. Record the actual
account's tier and displayed quota; do not import historical Gemini CLI request
allowances. [5]

Above included quota, Pro/Ultra can consume purchased or promotional AI credits.
For this test set **AI Credit Overages = Never**, and CLI **Use AI Credits = off**
(`useG1Credits: false`). Do not buy credits, enable automatic purchases, upgrade a
plan, select Cloud billing, supply an API key, or substitute Enterprise. Even
promotional credit consumption would fail this test's included-quota criterion.
The CLI documents `/usage` for refreshed quota and `/credits` for credit balance;
headless token counts alone do not identify the billing bucket. [5–7,13]

## Executable standalone test plan — not yet executed

**Preconditions:** the user selects an existing disposable local VM with its own
fresh OS account and browser (or user-controlled SSH terminal), with no mounted
host home, credentials, repositories, keyring or browser profile. No new paid VM
or subscription is authorized. Do not install on a shared host. A different
`HOME` on a shared desktop is insufficient because native keyrings can be shared.
The user alone handles consent, password, MFA and any authorization code; do not
paste them into Habitat, an agent conversation or the repository. Google's
supported local and SSH authentication flows are described in [4].

Run the following **inside that disposable Linux VM**, not in this worker or
Habitat. These are preparation commands for the later user-attended test:

```bash
set -e
umask 077
mkdir -p "$HOME/subscription-smoke/evidence" "$HOME/subscription-smoke/work"
export TMPDIR="$(mktemp -d /var/tmp/google-ai-smoke.XXXXXX)"
# Fresh account: no ADC, API keys, custom endpoints or previous agent profiles.
unset GEMINI_API_KEY GOOGLE_API_KEY GOOGLE_CLOUD_API_KEY \
  GOOGLE_APPLICATION_CREDENTIALS GOOGLE_CLOUD_PROJECT GCLOUD_PROJECT \
  GOOGLE_CLOUD_QUOTA_PROJECT GOOGLE_CLOUD_LOCATION GOOGLE_GENAI_USE_VERTEXAI \
  AGY_ADC_AUTH GOOGLE_GEMINI_BASE_URL
curl -fsSL https://antigravity.google/cli/install.sh -o "$TMPDIR/install.sh"
# Review the downloaded official installer before executing it in this VM.
bash "$TMPDIR/install.sh" --skip-aliases --skip-path
export PATH="$HOME/.local/bin:$PATH"
agy --version > "$HOME/subscription-smoke/evidence/version.txt"
agy --help > "$HOME/subscription-smoke/evidence/help.txt"
agy acp --help > "$HOME/subscription-smoke/evidence/acp-help.txt"
# Only in the fresh disposable account; never overwrite an existing profile.
mkdir -p "$HOME/.gemini/antigravity-cli"
test ! -e "$HOME/.gemini/antigravity-cli/settings.json" || exit 1
printf '%s\n' '{"useG1Credits":false}' \
  > "$HOME/.gemini/antigravity-cli/settings.json"
cd "$HOME/subscription-smoke/work"
agy
```

Installer location, flags and default binary path come from [4,14]. Record the
installed version instead of assuming a version from a cached release page. Stop
if the actual CLI lacks any required option; do not adapt with private endpoints.

1. **User-owned sign-in:** choose personal Google OAuth, using the existing Ultra
   account. Decline configuration/plugin imports; no Cloud project or API billing.
   Verify the intended paid tier in Google's account UI and CLI. Stop on free,
   trial, wrong-account, eligibility or subscription mismatch; do not upgrade.
2. **Before inference:** in `/settings`, confirm Use AI Credits is off and the
   applicable overage setting is Never. Inspect `/usage`, `/credits`, and `/model`;
   record tier, available Gemini model, remaining included quota, reset times,
   credit balance and time privately. Ensure quota is available. If settings
   cannot be verified, stop. Do not rely on the seed JSON alone. [4–6,13]
3. Exit the interactive session normally **without logging out**. Run `agy models`
   and select an available Gemini model slug, not an Orchestrator or partner model.
   In the same VM shell run one tiny request: [7]

```bash
agy models
read -r -p 'Available Gemini model slug: ' MODEL
[ -n "$MODEL" ] || exit 1
set +e # Preserve a failed request's exit status as evidence; do not retry.
agy -p 'Reply exactly: SUBSCRIPTION_SMOKE_OK. Do not use tools or read files.' \
  --model "$MODEL" --mode default --print-timeout 2m --output-format json \
  > "$HOME/subscription-smoke/evidence/reply.json" \
  2> "$HOME/subscription-smoke/evidence/reply.stderr"
result=$?
set -e
printf '%s\n' "$result" > "$HOME/subscription-smoke/evidence/exit-code.txt"
agy
```

4. **Account for the reply:** require exit 0, `status: SUCCESS`, the expected
   response, and no requested tool approvals or unexpected activity. Reopen
   `/usage` and `/credits`; confirm the account, quota bucket and unchanged credit
   balance. Keep other account activity paused during the measurement. If quota
   rounding/reset/concurrent activity prevents attribution, mark accounting
   **inconclusive**, not passed; do not exhaust quota to force a visible delta.
5. **Cleanup:** user runs `/logout`, verifies the next launch needs sign-in, then
   destroys the disposable VM. Preserve only a private minimal test record if
   needed; do not copy credentials. Native logout is documented to clear saved
   authentication profiles. [4]
6. **Pro independently:** repeat in a fresh VM/account with a user-owned existing
   **paid Pro** subscription. Record trial/promotional status explicitly. If no
   such account is available, mark Pro **not tested**; Ultra success does not prove
   Pro. No account rotation for quota, sharing, purchase or downgrade is authorized.

Public result fields: date, CLI version, plan class (Ultra or paid Pro), selected
model, login/reply/accounting pass–fail–inconclusive, overage-disabled confirmation,
and blocker. Real account identifiers, auth URLs/codes, screenshots, transcripts,
raw outputs and installation details stay private, not in git.

## Habitat acceptance is a separate, blocked stage

The standalone test proves only official CLI access and accounting. It cannot
complete this issue's Habitat acceptance. Remaining blockers:

- User-attended Ultra and Pro tests and accounting evidence have not happened.
- Maintainer approval is needed for a new native agent runtime/dependency and its
  contract; this report recommends ACP, it does not make that architecture decision.
- There is **no documented direct Pi consumer-subscription provider** in the
  inspected current sources. The supported category is hosting Antigravity's
  own agent through its official interface, not imitating its backend. [1–3,10,12]
- A future approved integration must demonstrate a Habitat-created conversation,
  native user-owned sign-in, reply, cancellation, permissions, session persistence
  and included-quota accounting. Test two synthetic Unix users for isolation:
  each process and native credential/session state stays with its mapped user;
  the gateway never reads or brokers tokens. No shared subscription credentials.
  A changed browser/host wire contract starts in `contracts/v1/`.

Next action: schedule the isolated, user-attended Ultra smoke test above; then
review the ACP architecture recommendation with its result. Do not close the
feature or advertise subscription support on the strength of this research.

## Primary sources

All online sources accessed 5 December 2026; mutable docs must be rechecked before
execution. URLs are retained for reproducibility.

1. Google Antigravity FAQ, third-party harness and headless sections:
   https://antigravity.google/docs/faq/
2. Google Antigravity Additional Terms, §6:
   https://antigravity.google/terms/
3. Google Antigravity ACP:
   https://antigravity.google/docs/cli/acp/
4. Google Antigravity authentication, CLI OAuth/SSH/logout and installation flags:
   https://antigravity.google/docs/install/
5. Google Antigravity plans, baseline and overages:
   https://antigravity.google/docs/plans/
6. Google Antigravity CLI credit controls:
   https://antigravity.google/docs/cli/credits/
7. Google Antigravity headless reference:
   https://antigravity.google/docs/cli/headless/
8. Google consumer Code Assist/Gemini CLI deprecation:
   https://developers.google.com/gemini-code-assist/docs/deprecations/code-assist-individuals
9. Legacy Gemini CLI authentication page (conflicting older guidance):
   https://geminicli.com/docs/get-started/authentication/
10. Pi current provider documentation:
    https://raw.githubusercontent.com/earendil-works/pi/main/packages/coding-agent/docs/providers.md
11. Google Antigravity SDK quickstart:
    https://antigravity.google/docs/sdk/overview/
12. Pi current subscription inventory:
    https://raw.githubusercontent.com/earendil-works/pi/main/packages/coding-agent/docs/subscriptions.md
13. Google Antigravity refreshed quota display:
    https://antigravity.google/docs/cli/commands/usage/
14. Google Antigravity official installation quickstart:
    https://antigravity.google/docs/getting-started/
