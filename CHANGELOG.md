# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.7.0] — 2026-12-28

### Changed

- **DeepSeek Harness 0.4.0-rc.1 is the declared host, and the only one.** `engines.dsh: ^0.4.0-rc.1` on the
  bundle and every package, `@deepseek-ai/dsh-*` peers at `^0.4.0-rc.1`, and the host libraries that release
  ships: `@deepseek-ai/cordis` `^4.3.0`, `@deepseek-ai/schemastery` `^3.21.0`, `cordis-plugin-loader` and
  `cordis-plugin-include` `^1.3.0`. `@deepseek-ai/dsh` publishes 0.4.0-rc.1 under both `latest` and `next`,
  and the 0.3 range did not admit it — the harness's `engines.dsh` check refuses a plugin whose range the
  running host is outside. `tests/host-contract.spec.ts` holds the range to admitting the tested runtime and
  neither 0.5 nor the 0.3 line left behind. 0.3 host users stay on 0.6.12: the six published packages move a
  minor line, because a 0.x caret minor-locks and a patch bump would have put a 0.4-only build inside
  0.6.12's `^0.2.x` ranges.
- **The host-compatibility matrix tests the libraries the host ships, not the workspace's pins.**
  `scripts/host-compat.mjs` moved only the `@deepseek-ai/dsh*` packages, so 0.4.0-rc.1 resolved two copies
  of each host library — the workspace's devDependency pin beside the host's. The first failure was TS2883
  on the inferred type of a `Config` in `packages/realtime-agent`, pointing at a library the workspace never
  chose; behind it the split `Context`/`Events` augmentation. The copy now takes each host library's range
  from `@deepseek-ai/dsh@<version>` — the aggregate the app installs — holds it across the tree, and fails
  before the gate runs when a declared peer range does not admit the version the host ships.

## [0.6.12] — 2026-12-26

### Changed

- **DeepSeek Harness 0.3.0-rc.5 is the declared host.** `engines.dsh: ^0.3.0-rc.5` on the bundle and every
  package, `@deepseek-ai/dsh-*` peers at `^0.3.0-rc.5`, and one copy of each host library in the tree
  (`@deepseek-ai/cordis` `^4.2.1`, `@deepseek-ai/schemastery` `^3.20.1`). Until this release the bundle
  declared no host requirement, so the 0.3 runtime's compatibility gate passed it by omission.
  `tests/host-contract.spec.ts` holds the declaration to the runtime the suite compiles against, with the
  same `semver.satisfies(..., { includePrerelease: true })` check the host uses, and to not admitting 0.4.
  `scripts/host-compat.mjs` runs the whole gate against any `@deepseek-ai/dsh*` version;
  `.github/workflows/host-compat.yml` runs it on pull requests and daily against the `next` dist-tag.
- **The built-artifact smoke writes its composition inside the package workspace.** Loader ≥ 1.2 resolves a
  bare specifier from the package scope of the config file that names it; a config written to a
  `mkdtemp` directory sits in no scope, so every row failed with `Cannot find package 'dsh-realtime'` — a
  message the loader wrote only to its logger, which the smoke reported as "entries did not mount". The
  loader's text is now part of the failure message.
- **The default model is `gpt-live-1.1`** in `dsh-realtime-openai` and `dsh-realtime-replay`, and in the
  bundle patch `cordis.patch.yml` — the patch overrides the schema default and still set `gpt-live-1`.
- **`dsh-realtime-audio-ws` 0.2.12 — 0.2.11 is not installable.** The 0.2.11 manifest shipped
  `"dsh-realtime": "workspace:^"` and `"dsh-realtime-agent": "workspace:^"` in `dependencies`: `npm
  publish` does not rewrite the workspace protocol and npm answers `EUNSUPPORTEDPROTOCOL`. The bundle's
  range `^0.2.8` admits 0.2.11, so `dsh-openai-live@0.6.11` fails to install for the same reason. Publish
  through `pnpm pack`/`pnpm publish` (as the publish workflow does), which rewrites it.
- **The seam says who authors speech.** `appAuthoredSpeech` is split from the audio-transport capability,
  `appendCommentary` is refused, and `injectLine` added; the adapters declare their capabilities, and a
  conformance suite runs over every adapter.

## [0.2.9] — 2026-10-16

### Changed

- **The plugin's panel is a faceplate, not a floating box.** `dsh-realtime-audio-ws` 0.2.9. The panel sat
  over the bottom right of the app with every setting it has always expanded, as default form controls on a
  dark box. It is now a 1U plate docked across the bottom, collapsed by default, and the page's own body
  gives up that band (`padding-bottom: 58px`) so the app's column sits above it rather than under it.
  Three drill levels replace the single expanded list: state → the few controls worth a knob → the raw
  registry rows. The plate's stylesheet is a third `index-inject` row (`style`, which the host renders into
  `head`); `strip.ts` still mints rows and the client bundle still decides what to render, and a test reads
  both files' class names so the two cannot drift.
- **Controls match their value's kind.** A boolean is a toggle carrying the value it will write; a
  `string-list` is a real editor — entries visible, each removable, JSON on the wire — and it holds a draft
  for a value the plugin refuses to report (`redactSecrets` is write-only), because a list you cannot read
  cannot be edited in place: each add would start from nothing and silently replace the one before it.
- **The two wait budgets become one control.** Measured, not assumed: `realtime-agent.delegationTimeoutMs`
  and `realtime-responder.answerTimeoutMs` are both `live`, and the responder's own docstring says *the
  smaller bound decides what is heard*. One primary writes both, the binding value is shown, the capping
  layer is named only when the pair diverges, and the raw pair is reachable one level down — re-read and
  reported **as a pair**, with a refusal stopping the write rather than writing past it.
- **Developer telemetry left the panel.** No journal size, socket count or last-event name: those belong to
  `voice_journal` and `voice_diagnose`. The test for what belongs is which of these a reader would *act* on.
- **A switch no longer repeats where the setting has its own row.** At the deepest level `speakMilestones`
  was behind two toggles on one screen — the "one knob described twice" defect, in miniature. Found by
  driving the real page, not by the suite.

### Notes for the app profile

This leaf is held at `0.2.7` in the desktop profile by an `overrides` entry, and `0.2.8` is what the
registry serves, so an install will resolve the **older** version unless the override is raised. The
version it must move with is `dsh-realtime` **0.2.9** — this leaf calls `ctx.realtime.transports`, which
`dsh-realtime` 0.2.8 does not have, so a leaf installed alone throws inside `apply` **before** its row
listener registers and the panel, the stylesheet *and* the route row all vanish. Measured: nothing renders,
with no error anywhere. Install the pair, or install the bundle (whose range admits both).

## [0.6.11] — 2026-10-12

### Added

- **The voice can be asked about itself, in the conversation.** `dsh-realtime-agent` 0.2.13 ·
  `dsh-openai-live` 0.6.11. Five tools, each wrapping something that already existed, so an installer can
  troubleshoot the plugin from chat instead of from a shell:
  - `voice_journal` — the record, in order. Output frames are left out by default and reported as a count:
    in the live journal `speech.sent` was 7,412 of 8,011 rows, so "the last N entries" unfiltered would
    answer a question about the voice with N copies of `{"bytes":"4800"}`. The count is clamped where the
    whole value is emitted, with a floor of one — `slice(-0)` is `slice(0)`, so a naive clamp at zero
    answers a request for nothing with the entire record.
  - `voice_status` — whether a session is open, on what, and **which conversation it steers**.
  - `voice_diagnose` — the path from inside the process: session, steering, and how the last relayed turn
    actually ended, read from the record rather than from anybody's recollection.
  - `voice_configure` — reads the settings registry, and changes one **live** field. A session- or
    restart-bound field is refused with the registry's own reason, relayed verbatim, and a write-only
    setting reports *no value* rather than a null. A key with no value is refused rather than defaulted to
    the empty string.
  - `voice_probe_provider` — opens a real session and closes it. A bare handshake is the one thing about a
    provider that is not metered, which is why it cannot tell a refused credential from an account with no
    credit; the attempt costs a little credit on purpose and says so in its own description. It goes
    through the seam rather than `open()`, so it cannot displace the session it was asked about.
- **A runtime skill, `dsh-realtime-voice`.** Contributed by `dsh-realtime-agent` through
  `ctx.skills.register()`, so it exists exactly while the tools it names are registered and is withdrawn
  with the fiber that contributed it — a markdown directory cannot promise that, and would stand there
  instructing a model to call tools that are not there. The suite checks the text in both directions
  against `voiceToolDefinitions`: every published tool named, no unpublished tool named.
- **The seam can say who is steering, and what carries the audio.** `dsh-realtime` 0.2.9 ·
  `dsh-realtime-audio-ws` 0.2.8 · `dsh-realtime-openai` 0.2.3. `ctx.realtime.steering` and
  `ctx.realtime.transports` are registries the seam owns, so a surface can render which plugin steers which
  session and which route is live without knowing another plugin's key string. Claims are ordered by
  declaration, read when asked rather than captured, and a token is never reused — so a disposer held from
  an earlier claim cannot withdraw the claim that took its slot. `RealtimeProviderInfo` gains
  `configured?: boolean`, filled by the adapter from the **same rule the request path uses**; a boolean, and
  never the value, a length, or a fingerprint of it.

### Fixed

- **A relayed request was built from an in-flight prefix of the utterance.** `dsh-realtime-agent` 0.2.13 ·
  `dsh-realtime-responder` 0.2.9. Measured on a running app: the delegation landed at 07:16:55.301 and the
  next fragment of that same utterance at 07:16:55.463, so the prompt went out cut mid-sentence with no
  closing quote — and the session answered it. There is no boundary event to wait for: the wire carries
  deltas only (`final: false` on every fragment in `translate.ts`, and no boundary of any kind in twenty
  recorded sessions), which made `transcript.input`'s `final` a constant in 429 of 429 rows. The request is
  now built from a settled transcript — 500 ms of quiet, capped at 1.5 s.
- **The journal can be read without the profile beside it.** `dsh-realtime` 0.2.9 ·
  `dsh-realtime-responder` 0.2.9. Entries carry `runId`, because `seq` restarts at every boot and the eight
  instances sitting in one file were eight anonymous runs. `config.changed` records the value the owner
  **now holds** — a setter that clamped reads differently from one that landed as asked — and a setting
  declared `secret` records neither its size nor its fingerprint, the digest being taken *after* the
  journal's own redaction because a fingerprint of a secret is a leak in its own right. `prompt.admitted`
  and `answer.received` name the session they were about, and `prompt.refused` carries the prompt it built,
  so a lost delegation can be told from a delegation that was never raised.

### Versions

Patch bumps throughout, and that is a decision rather than a default. A 0.x caret **minor-locks**, so the
published `^0.2.12` is `>=0.2.12 <0.3.0`: a minor bump would fall outside the range every published
consumer declares and install a **second copy** of the package, which for a package exporting a
`unique symbol` breaks the host silently. Everything here is inside those ranges, so every existing
consumer receives it with no bundle change. `dsh-realtime-replay` 0.2.0 is unchanged and is deliberately
not republished — its packed ranges would be rewritten against a version it never shipped with.
`dsh-openai-live` 0.6.11 changes only its version and its dependency ranges: the bundle is the thing that
names a release, and a profile asking for `^0.6.9` cannot reach the new leaves without it.
`dsh-realtime-agent` also gains `@deepseek-ai/dsh-skill` as a **peer** dependency — the harness supplies
it, and a dependency would install a second copy of a package the host already has.

### Not in this release

- **The profile's budget row.** 0.6.10 ships both budgets at 180 s, so the profile's own
  `dsh-realtime-agent` row can go — but removing it is a profile change, done deliberately and *after*
  0.6.10 is installed, not by this release. See `docs/refresh-the-app-profile.md`.
- **The refusal half of the route check.** `voice_diagnose` reports the three checks reachable from inside
  the process; an unauthorised client being refused is only visible from outside, and remains
  `pnpm self-test`.

Gate: 714 tests, 100% statements/branches/functions/lines (1,583/953/430/1,392), leak scan 181 tracked
files, declared dependencies, built composition smoke, client artefact guard.

## [0.6.10] — 2026-10-11

### Changed

- **Both voice budgets ship as defaults, at 180 s.** `dsh-openai-live` 0.6.10. The bundle shipped 45 s while
  one profile's own patch row raised them, which meant that row had to restate all four fields of the
  agent's row to change one of them. Measured: a relayed turn that looked across sessions ran 87 s, so both
  45 s budgets expired before the session had answered. Both halves move into the shipped row, because the
  smaller of the two is what decides what is actually heard. No behaviour change for a profile that sets
  neither; the profile that raised them keeps its own row until that row is deleted on purpose — delete it
  first and the budget reverts to 45 s for however long the install takes.

Gate, as recorded in its release commit: 620 tests, 100% coverage on all four axes, leak scan 171 tracked
files.

## [0.6.9] — 2026-10-10

### Fixed

- **A delegated turn's window bounded the queue, not the answer.** `dsh-realtime-responder` 0.2.8 ·
  `dsh-openai-live` 0.6.9. The answer window was armed at the request and `admit` was awaited after it, so
  a prompt waiting behind the session's current work burned the answer's budget. Measured on a running app:
  `delegation.seen` at +41.5s, `prompt.admitted` at +86.5s, `window.elapsed` at the instant of admission —
  and the session answered 41 seconds later. `window.elapsed` means "a turn that was admitted and never
  answered"; it fired on a turn that was answered, which is a record misnaming its own cause. The window is
  now armed once the admission is accepted and the turn adopted.
- **`dsh-realtime-responder` 0.2.7 and `dsh-openai-live` 0.6.8 stand unchanged** — the delegation receipt,
  the adoption of a start seen before the admission settled, and everything 0.6.7 added.

The admission itself remains unbounded, as it always was: bounding it needs a race, and a race costs a
microtask that every existing test synchronises against. The model's own `delegationTimeoutMs` is what
protects the person waiting.

Publishing runs from main after the merge: pnpm's publish-branch check refuses any other branch.

## [0.6.8] — 2026-10-10

### Fixed

- **A relayed answer was produced, delivered, and then discarded.** `dsh-realtime-responder` 0.2.7 ·
  `dsh-openai-live` 0.6.8. 0.6.7's turn latch — the guard that keeps another conversation's answer out of the
  voice's mouth — armed only on a `turn/start` seen *after* the admission promise resolved, and the harness
  emits that event for our **own** prompt *before* it resolves. The latch therefore never held a turn and
  every relayed answer was dropped as somebody else's: the journal showed `prompt.admitted` and then
  `window.elapsed` with no `answer.received` at all, while the harness had completed the turn and produced
  the answer two seconds later. A start seen while the admission is in flight is now adopted once the
  admission is accepted — it arrived after we asked, on a subscription created before we asked. Nothing
  already running is adopted: a turn in flight emitted its start before the runner subscribed.
- **The version that shipped passed its own test suite because the tests used the friendlier order.** Every
  existing test settled the admission before delivering `turn/start`. The new one delivers it while the
  admission is still in flight, which is what the app actually does — and reverted against the fixed source
  that test fails while the other seventy-four pass.

`dsh-realtime` 0.2.8, `dsh-realtime-openai` 0.2.2, `dsh-realtime-agent` 0.2.12 and 0.6.7's other packages are
unchanged and are not republished. Everything 0.6.7 added stands: the instruction that makes the voice
delegate, the frame, the spoken-answer shaping, and the journal entries that made this visible at all —
`prompt.admitted` followed by `window.elapsed` is what named the fault within one session.

Publishing runs from main after the merge: pnpm's publish-branch check refuses any other branch.

## [0.6.7] — 2026-10-10

### Added

- **The voice model now knows what it is attached to, and delegates what it cannot answer.** `dsh-openai-live`
  0.6.7 · `dsh-realtime` 0.2.8 · `dsh-realtime-openai` 0.2.2 · `dsh-realtime-agent` 0.2.12 ·
  `dsh-realtime-responder` 0.2.6. Three things had to be true at once: the relayed request needed a **frame**
  that says what is being asked and by whom, the bundle needed an **instruction** that makes the model treat
  the attached workspace as something other than this conversation, and the answer needed to come back
  **speakable**. The instruction is the one that measurement bought — the model read "their session" as
  *this* conversation and answered from memory, and the same unprimed question scored 0/3 before it. The
  frame is config rather than a constant, because it is a deployment's own prose; it counts inside the
  character budget and degrades twice, so a frame can never eat the question it frames.
- **`dsh-realtime` 0.2.8 · `dsh-realtime-openai` 0.2.2 · `dsh-realtime-agent` 0.2.12 · `dsh-realtime-responder`
  0.2.6 — the journal answers the questions it was asked and could not.** `transcript.input` records that the
  provider transcribed input audio: a count and a final flag, **never the words**, which is what makes "the
  voice is broken" answerable in both directions and a delegation base rate measurable without retaining a
  word somebody spoke. `session.closed` carries the reason the seam had always handed over and the agent
  discarded. The adapter registers its credential as a journal **secret**, so provider text can be recorded
  at all — until then the key was protected by the shape arm alone, and a value arm that never knew the value
  cannot redact it whatever it looks like. `config.resolved` names the session the voice will steer, which is
  how a **stale steering pin** becomes visible instead of looking like a plugin that never loaded.
  `delegation.received` is written where a frame is first **accepted**, not only where it is answered:
  "the model never raised one" and "it arrived and this adapter could not read it" were the same silence, and
  telling those apart is what the investigation behind this release spent its first hours on.

### Fixed

- **An answer could be spoken to whoever asked first rather than to the turn that asked.** `dsh-realtime-agent`
  0.2.12. The relay now latches the turn its own admission started, armed only once the controller has
  accepted it, and ignores every other turn's events. Three guards fail without it.
- **A relayed answer was spoken as markup.** `dsh-realtime-agent` 0.2.12. `toSpeech` reshapes formatting
  without inventing or deleting meaning, and runs before the bound so a truncation marker is never reshaped
  away. Deliberate omissions: underscore emphasis is not unscrambled (identifier risk) and a bare URL is left
  alone.

All five are inside the ranges the published `dsh-openai-live@0.6.6` declares — verified against the registry,
not the tree — so consumers receive this with no action. `dsh-realtime-audio-ws` 0.2.7 and `dsh-realtime-replay`
0.2.0 are unchanged and are not republished.

Publishing runs from main after the merge: pnpm's publish-branch check refuses any other branch.

## [0.6.6] — 2026-10-10

### Added

- **A refusal now says where to go, not only what to do.** `dsh-realtime` 0.2.7 · `dsh-realtime-openai` 0.2.1 ·
  `dsh-realtime-agent` 0.2.11 · `dsh-realtime-audio-ws` 0.2.7. `INSUFFICIENT_CREDIT` renders in the app's panel
  as the code, the remedy **and a link to the provider's billing page** — the first refusal this system
  captured said *add credit* and left a person to find the billing page themselves, because the URL lives in
  the provider's own message and the message is exactly what this design refuses to carry (a provider message
  is where a key turns up, and the plugin that classifies the failure holds no credential to redact against).
  So the page travels as its own detail field, from the provider's own table — one entry per class rather than
  per code, with the pages named once. Credentials point at the API keys, entitlement and throttling at the
  limits page, and the adapter's own "no credential at all" refusal at the same keys page the provider's
  refusal of one points at.

### Fixed

- **The panel answered the most likely failure with "refused: no reason given".** `dsh-realtime-audio-ws`
  0.2.7. A *session* refusal nests its own classified code, remedy and page and leaves the control-level
  `reason` unset — and the panel read only that field. It now relays the nested refusal, which is what the
  field was always meant to carry: the panel said nothing at the exact moment the system knew what to do. The
  page is rendered as an anchor, the only `href` the panel emits, and it comes from our own table rather than
  from text a provider sent.

## [0.6.5] — 2026-10-10

### Added

- **`pnpm probe:open` — the provider, asked directly.** `spike/open-failure-probe.mjs`. It drives the
  **production adapter** with the **production payload** and prints the refusal **redacted against the key** —
  the one thing `self-test` cannot do (it substitutes the provider) and the one thing the canary misses (a
  handshake sends no `session.start`, so it passes on an account with no credit, which is exactly what it
  did). Its first run named `INSUFFICIENT_CREDIT` / `credit_balance_exhausted` / `retryable=false` in a
  second, after an evening of instruments that could not.

### Fixed

- **A refusal's `code` is recorded, so the journal says what to *do*.** `dsh-realtime-agent` 0.2.10. The entry
  carried the error's class and nothing else, so the first real refusal it captured read
  `class=RealtimeError` — a value that cannot distinguish *add credit* from *replace the key* from *wait*.
  It now carries the seam's `code`, the provider's `providerCode`, the `remedy` and `retryable`: our own
  vocabulary, or a short provider identifier, and never the message — the message is where a key turns up,
  and the plugin that holds the key and can redact against it is the adapter, not the agent.
- **The file sink receives the entries recorded before it attached.** `dsh-realtime-audio-ws` 0.2.6.
  `config.resolved` is written at apply, above the `onEntry` call, so it reached the in-memory journal and
  never the file — and the file's silence then read as a plugin that had failed to load. A record that
  depends on load order lies by omission; the sink is handed everything the journal already holds before it
  is attached. Found by the first production run of that entry, which is what an instrument is for.

## [0.6.4] — 2026-10-10

### Added

- **The ask, the refusal, and the config that was resolved.** `dsh-realtime` 0.2.6 ·
  `dsh-realtime-agent` 0.2.9 · `dsh-realtime-audio-ws` 0.2.5. A journal for a session that never opened was
  byte-for-byte the same shape as one for a session nobody asked for — an accepted socket, then nothing — so
  neither could be told from the other and *"the voice is broken"* had no answer anywhere in the file.
  `session.requested` is now recorded by **whoever asks**, with its trigger (`connect` / `strip` /
  `autostart`); the ask and its outcome are written by *different plugins* on purpose, so the pair
  **brackets** a hand-off that crosses a plugin boundary — and a request with no outcome after it says the
  listener never ran, which no single entry can say because the opener's silence reads the same either way.

### Fixed

- **A refusal decided before the provider was called left no trace.** `dsh-realtime-agent` 0.2.9. The
  transport's start path calls the agent through `emit`, which **discards a returned outcome**, so a refusal
  that had already been classified — with a remedy already named for the user — reached no record at all. It
  is now journalled by **class, never message**, exactly as the provider's own error path already was, and
  for the same reason: a provider error can carry the key it refused. The boot path was worse — `autoStart`
  did not go through `requestSession` at all, so a **restart** that failed to open a session recorded nothing
  whatsoever, which is the path a restart actually lands on.
- **`config.resolved` was documented and had no producer.** `dsh-realtime-audio-ws` 0.2.5 ·
  `dsh-realtime-agent` 0.2.9. The kind was declared in the journal's vocabulary *and* promised by the table
  in `docs/diagnostics.md`, and nothing wrote it — so its **absence** read as evidence that nothing had been
  configured. A kind is not a capability. Each plugin now records its own at apply: values only, no field
  that can carry a secret, and `instructions` excluded deliberately, because the journal records what
  happened rather than copying the configuration into itself.

### Changed

- **The responder's call site borrows the session controller's real type.** No runtime change, and the
  responder is not republished for it — but it is the guard that would have caught 0.6.3's defect at compile
  time, so it is recorded here rather than left to the commit log.

## [0.6.3] — 2026-10-10

### Fixed

- **Every delegation was refused for want of a signal.** `dsh-realtime-responder` 0.2.5. The responder called
  the session controller's `prompt(request)` with **one** argument; the real method takes **two**, the second
  a required `AbortSignal` that the harness reads before it will even consider the request. Every delegation
  since the seam was written died with `Cannot read properties of undefined (reading 'throwIfAborted')` — the
  headline capability had never once worked in production, and the suite was green throughout.

## [0.6.2] — 2026-10-09

### Added

- **A record that can leave the process that made it.** `dsh-realtime-audio-ws` 0.2.4. The journal stays
  I/O-free: a sink is supplied by the deployment that wants one (`journalPath`, **off by default**, because a
  plugin that writes files merely because it was installed writes in someone else's directory), and every
  sink call is wrapped so a broken sink costs the copy and never the entry. Entries reach a sink *after*
  redaction, which is why this is a sink rather than a second writer with its own idea of what a secret looks
  like.

### Fixed

- **The strip was painted over the host's page and could not be read.** `dsh-realtime-audio-ws` 0.2.4. A
  fixed overlay whose background was a translucent wash let the host's own text read straight through it: two
  texts superimposed, neither legible, and no stack trace. The reported symptom was "the GUI is
  unreadable". It is now an opaque, theme-aware base with a soft shadow, and the guard asserts the **paint**,
  because jsdom has no compositor and no DOM assertion can see what is behind an element.

## [0.6.1] — 2026-10-09

### Added

- **A delegated turn's steps, narrated while it runs.** `dsh-realtime` 0.2.4 · `dsh-realtime-agent` 0.2.8 ·
  `dsh-realtime-responder` 0.2.4. Milestones are spoken from a phrase table keyed by the tool's **name** —
  never from the model's own argument text, so no model-authored text reaches the ear — and paced per turn:
  the first step is never held back, and later ones respect an interval and a per-turn ceiling.

### Fixed

- **Every real turn timed out, because the answer was matched on a field no event carries.** The responder
  read the session id off the event; the harness passes it *beside* the event, as the listener's first
  argument. A filter copied from the answer reader then dropped `tool/call` entirely, since `tool/call` is
  not a surface event and carries no `surfaceOp` at all.

## [0.6.0] — 2026-10-09

### Added

- **A control channel on the audio socket.** `dsh-realtime-audio-ws` 0.2.3. `status`, `start`, `stop`,
  `steer <sessionId>` and `set <key>=<value>` as **text frames** on the socket that already carries audio.
  A deliberate widening of a documented contract — the bridge said "a text frame is not part of this
  contract" and ignored one, and the comment and the contract were changed together rather than left
  disagreeing. Every frame produces exactly one reply, including an unknown verb, a stray argument, a
  frozen field or a rejected value: a channel that can answer a question with silence is not a control
  plane. One frame in flight at a time, so a reply can never be paired with the wrong request.

- **A field registry, and the classes it enforces.** `dsh-realtime` 0.2.3. A setting is **live** (its read
  site calls `get()` at the moment of use, so a change lands on the next use), **session-bound** (it
  travelled in the provider's `session.start` and only a reconnect can change it), or **restart-bound**
  (claimed once at load). A `live` field declares a setter and a frozen field declares none; a declaration
  that says otherwise **fails at load** rather than shipping an affordance the protocol cannot honour.
  Changes are journalled by **key only** — a secret-bearing setting's value is exactly what must not be
  retained — and a refusal carries a machine code and a reason written to be relayed verbatim.

- **A strip in the app's own page.** `dsh-realtime-audio-ws` 0.2.3. Two `webserver/index-inject` rows mount
  a panel: live fields get controls, session-bound fields get the value they will take and the words
  "reconnect to apply", restart-bound fields get no row at all. Every `set` reports its outcome beside the
  field it belongs to and a refusal is relayed with the host's own code. The panel's logic lives in the
  client bundle, where CI executes it; the injected script is a doorbell, and it is executed by a test too.

- **A session picker, and candidates as a property of the field.** `dsh-realtime-responder` 0.2.3. A
  setting may declare `choices()` — called per ask, like `get`, and refused at registration on any kind but
  `string`. The responder reads the harness's session store **optionally**: a profile without it degrades
  the picker to a text field rather than stopping the plugin, because an unsatisfied `inject` is silence
  and a missing enhancement must never be able to stop the plugin answering.

- **`status` for the agent, and outcomes for start/stop.** `dsh-realtime-agent` 0.2.7. Asking a running
  plugin what it is doing now has an answer: whether the voice is open, which provider and model it booked,
  which session it accepted — and, when it is closed, what a start would use. `start`, `stop` and the
  session request return their outcome rather than emitting into the dark, so a transport that can wait can
  report what happened.

### Changed

- **`autoStart` is restart-bound, and the gate says so.** It was documented as a field a change could
  reach, and no read site could honour one. Reclassified rather than wired: a control that silently does
  nothing is worse than no control, and the load-time refusal is what keeps the two from drifting again.

- **A live field is re-read at the moment of use, never captured at apply.** `dsh-realtime-responder`
  0.2.3 and `dsh-realtime-agent` 0.2.7 read `sessionId`, `maxPromptChars`, `answerTimeoutMs`,
  `redactSecrets` and the delegation timeout through accessors. This is what makes those five fields
  changeable without a restart, and a mid-turn change lands on the next turn rather than the running one.

### Fixed

- **`dsh-realtime-audio-ws` declares the seam it imports.** 0.2.3. `src/control.ts` imports the value
  `redact` from `dsh-realtime` while the manifest declared only `dsh-realtime-agent` and `ws`; the type
  imports beside it hid the omission, and the built `lib/` reached for a package the tarball never asked
  for. It resolved only because the installer's layout happened to hoist a copy — a boot error waiting for
  a layout change.

- **A reply that cannot be written no longer escapes.** The bridge's `reply` is total: a socket can die
  between the liveness check and the write, and a throw there would escape into a promise nobody awaits —
  and, on the host, break the reply queue for every frame behind it.

- **The session the voice steers becomes the strip's headline control, so the seeded refusal can go.**
  S1's last exit criterion left `cordis.patch.yml` pointing `sessionId` at a session that does not exist, so
  every admission is refused *with its reason* rather than the flat notice. The reason it existed — proof
  that a refusal speaks — is now permanent, and the field it was teaching about is a picker. The install
  below reverts the seed; expect a refusal, and hear why, until it does.

## [0.5.3] — 2026-10-09

### Fixed

- **The diagnostics route now lets its own page read it.** `dsh-realtime-audio-ws` 0.2.2. The route
  authenticated the request and answered `200`, and the browser discarded the body: a cross-origin
  response with no `Access-Control-Allow-Origin` is unreadable however correct it is, and the host's page
  is always cross-origin to loopback. The cause is an assumption carried from the sibling route —
  **WebSocket upgrades are exempt from CORS**, so the audio route never needed the header and the HTTP
  route inherited the design without the exemption. The header now reflects the caller's own origin,
  because the capability token is the authorisation here and not the origin; it travels with `Vary:
  Origin`, on the refusal branch as well as the answer, and a preflight is answered only after the
  verdict. Every test had asserted the HTTP status, which was right the entire time.

- **A journal entry for a session that opened is exactly that.** Stated here because it cost a
  wrong diagnosis: `session.opened` is written only after the provider session resolves, and the
  credential is resolved inside that call — so the entry is proof the credential was present. Reading it
  as a local optimism sent a search for a missing key that was configured all along, in `$DSH_HOME/.env`.

## [0.5.2] — 2026-10-09

### Added

- **A journal, owned by the seam.** `dsh-realtime` 0.2.2. A bounded ring buffer over the events the
  plugins already emit and consume — session open and close, socket verdicts, delegation seen, prompt
  admitted or refused **with the reason**, window elapsed, append acknowledged — readable as JSON. The
  seam owns it because it is the one object every bundle plugin already holds: a reader must not have
  to correlate three partial records to answer one question. Secrets arrive additively
  (`addSecrets`) rather than at construction, because plugins load in an order nobody guarantees, and
  entries are redacted **at emission**, by shape and by value.

- **A failure you can hear.** `dsh-realtime-responder` 0.2.2. A refused turn now speaks the session
  controller's own reason through `commentary.append`, rather than leaving the user the model's flat
  notice — the useful part first, nothing framed in front of it, redacted and bounded. A declined or
  timed-out turn keeps the flat notice **deliberately**: those carry no words, and inventing a reason
  for them would be worse than the honest silence they already had.

- **`GET /dsh-realtime/diagnostics`.** `dsh-realtime-audio-ws` 0.2.1. The journal as JSON, behind the
  same policy as the audio route itself — one `verdictFor`, two doors — so the two cannot drift until
  one of them holds the weaker answer. A rejected request records the verdict alone, because a wrong
  token is still a credential. `TOKEN_PARAM` is published with the route: nothing can address it
  without that query parameter, and a consumer restating the literal is a consumer that drifts.

- **A fault matrix, a self-test, and a redaction sweep.** Five faults — a controller refusal, an
  inactive responder, socket loss, an append acknowledged without playback, and barge-in — each driven
  through the real plugins and read back from one journal, asserted to leave **five distinguishable
  records**. `pnpm self-test <profile>` distils five checks into one verdict worth pasting into a bug
  report, printing the reason verbatim when something fails. The sweep plants a sentinel and drives it
  through every sink. None of this ships to a consumer; all of it is what makes the rest checkable.

### Changed

- **`speech.played` is now `speech.sent`.** The host hands frames to a transport; whether a speaker
  rendered them is known only to the page, and no host-side record can honestly assert it. A kind named
  for playback would be the diagnostics lying about itself — invariant 6, applied to a name.

### Fixed

- **A barge-in is not recorded, because the protocol never reports one.** Measured across the whole
  live vocabulary — nine event types and not one of them an interruption — and `design.md` invariant 2
  forbids the host detecting one for itself, because endpointing belongs to the engine. The fault
  matrix asserts the **absence**, so the day that vocabulary grows an interruption event a test fails,
  rather than a journal quietly claiming to have seen something no observer has.

## [0.5.1] — 2026-10-09

### Added

- **A settled delegation says *why* it produced nothing.** `dsh-realtime-responder` 0.2.1 and
  `dsh-realtime-agent` 0.2.5. The new `realtime-agent/delegation-settled` event is emitted for every
  turn that is **not** answered — `declined` (there was nothing to ask), `refused` (the session
  controller rejected the admission, carrying **its own reason**) or `timeout` (admitted, nothing came
  back inside the bound). Until now all three arrived as the same `undefined`, which is why the
  plugin's foundational failure could not be diagnosed from outside it. An answered turn is not
  settled: the answer is its own report.

- **`redact()` — the credential rule, in one place.** `dsh-realtime` 0.2.1. Diagnostic surfaces are
  places a provider key or the route's capability token could escape into, and a disclosure outlives
  the debugging session that introduced it. The primitive removes secrets by **shape** (`sk-…`, a
  bearer header, a private-key block, a JWT, a recorded fingerprint) and by **value**, because a
  32-byte base64url capability token has no shape any pattern could catch and only the caller that
  holds it can name it. It is applied at emission, not in a later pass: the controller's reason is the
  first text this plugin relays that it did not author.

- **An installed-profile probe.** `pnpm probe:delegation [profile|/abs/dir]`, driving the
  delegation→answer path through the installed artefacts and correlating the delegation id, the
  reconstructed prompt, the controller's verdict and reason, the agent's result and the returned
  speech into `review-evidence/q1-delegation-<target>.jsonl`. It also asserts the two properties of a
  profile that have broken this plugin before: no `@deepseek-ai` shadow, and the bundle actually
  installed. Three cases — answered, refused (with a **planted sentinel key**, so the probe doubles as
  the redaction proof) and timeout.

### Changed

- **Released as *patches*, not minors — and that is the point.** `dsh-realtime` goes 0.2.0 → **0.2.1**
  and `dsh-realtime-agent` 0.2.3 → **0.2.5**, not `0.3.0`. A 0.x caret **minor-locks**, so `^0.2.0`
  means `>=0.2.0 <0.3.0`: a `0.3.0` seam falls outside every published consumer's declared range
  (`dsh-realtime-agent`, `-openai`, `-replay`, and the 0.4.0 bundle all carry `^0.2.0`) and installs a
  **second copy** of the seam — the duplicate-package defect that breaks a host silently. Inside the
  range, every existing consumer receives the fix with no action and no bundle upgrade.

  The bundle still goes 0.4.0 → **0.5.0**, because it must: `0.4.0` declares
  `dsh-realtime-responder@^0.1.0`, which cannot admit the responder's `0.2.0`.

- **`createTurnRunner` resolves with a `TurnOutcome` rather than `string | undefined`.** The four ways
  a turn can end are named, so a caller can act on the difference between *the controller said no* and
  *nobody answered in time* instead of re-deriving it. A rejection that carries no message reports
  that absence rather than a fabricated reason.

### Fixed

- **The published manifests carried `workspace:` and could not be installed at all.** `npm publish`
  ships `package.json` verbatim, and `workspace:^` is a **pnpm** protocol — so
  `dsh-realtime-agent@0.2.4`, `dsh-realtime-responder@0.2.0` and `dsh-openai-live@0.5.0` went out with
  dependency entries no consumer can resolve:

      npm error code EUNSUPPORTEDPROTOCOL
      npm error Unsupported URL Type "workspace:": workspace:^

  `pnpm pack` rewrites the protocol to a real range (`{'dsh-realtime': '^0.2.1'}`); the pack was
  correct and the *publish path* was not. Republished as `0.2.5` / `0.2.1` / `0.5.1` through pnpm, and
  the three broken versions deprecated so nobody installs them by accident.

  The lesson is the one this file already carries: **a publisher's success message is not evidence.**
  All three reported success and would have been declared done. Installing the bundle from the registry
  into a clean directory is the only pass that sees what a consumer gets — and it is the pass that
  caught this, one step after the poll of the registry showed four green versions.

## [0.4.0] — 2026-10-08

### Added

- **The desktop app can reach the audio route.** `dsh-realtime-audio-ws` 0.2.0, and the bundle that ships
  it. Until now the client half derived its socket URL from `location`, which works on the served browser
  UI and cannot work in the app: that page's origin is `dsh-app://app`, whose host is the literal string
  `app`, so it built `ws://app/…` — a name that resolves nowhere and fails in a way that reads exactly like
  the host refusing the connection.

  The host half now contributes a row to the web server's index-injection table: the door built for
  plugins, gathered on every index render and every worker boot payload, read fresh at emit time, which is
  the only moment the OS-assigned port is known for certain. The row publishes the route path, the
  authority to open the socket against, and a capability token.

  The token is not decoration. The app's requests to loopback are cross-site, so the harness's own
  `SameSite=Strict` auth cookie cannot travel and the connection service refuses that page correctly and
  forever, however right the rest of the client half is. One token, generated per process and injected only
  into the page the host itself serves, is the credential that can. The route's own verdict path is
  unchanged — it still asks the connection service in the same position, as DSH's own transport does — and
  the token merely overrides a refusal for a caller presenting it.

### Changed

- **A page that cannot derive an authority now says so.** `pageAuthority` refuses to read one from a
  non-http(s) page, and the client reports *"no authority for the audio socket: this page has none of its
  own and the host injected none"* rather than failing at connect with a refusal it cannot explain.

## [0.1.3] — 2026-10-08

### Fixed

- **The client face's registration shape — and the guard that should have caught it.** `dsh-realtime-audio-ws`
  0.1.3. Version 0.1.1 replaced the ESM failure by compiling the client face to CommonJS, and shipped a
  second failure in its place: `Uncaught ReferenceError: exports is not defined`, which stopped the harness
  booting just as thoroughly.

  The contract, quoted from the module table's own source: *"executing a plugin bundle only **REGISTERS its
  factory** (`window.__ModuleLoader__.load({id, factory})`) … Materialization (`factory(require) → exports`)
  happens on first import"*. A client bundle is therefore neither ESM nor plain CommonJS — it is a script
  that registers a factory which **returns** its exports, which is why a compiled CommonJS body needs a
  local `exports` object to assign onto. The build now performs that wrap after compiling.

  **The corrected guard is the more important half.** The one shipped with 0.1.1 asserted "CommonJS and
  nothing else" — inferred from the words *lazy-CJS* rather than read from the contract — and so it
  returned a confident pass while the application was broken. It now asserts the registration, and keeps
  the plain-CommonJS artefact as a fixture that **must fail** it. A guard that encodes a guess is worse
  than no guard, and this one demonstrated why.

## [0.3.0] — 2026-10-08

### Added

- **A connection opens the voice session.** `realtime-agent/start` and `realtime-agent/stop` are new bus
  events; the audio route emits them when an authenticated client connects and when its last client leaves
  (`openSessionOnConnect`, default true).

  This exists because the microphone could not otherwise be heard. The agent ships `autoStart: false` so
  that mounting the bundle does not open a socket and spend credit, and the mic seam drops frames while no
  session is open. Both are correct, and together they meant a working microphone produced **silence that
  looked like a fault anywhere but in the source**. Now connecting is enough: no profile option, and no
  dependence on a model choosing to call `voice_start`.

  The route defaults to true where the agent defaults to false, and the difference is the action.
  `autoStart` opens a session at boot with nobody asking. This responds to a connection, which took an
  explicit authenticated step — and a frame arriving before that session exists is still dropped, not queued,
  because the mic seam's rule is unchanged.

  Shipped as `dsh-realtime-agent` 0.2.2 and `dsh-realtime-audio-ws` 0.1.2. No bundle version accompanies
  them: `dsh-openai-live` declares `^0.2.1` and `^0.1.0`, which admit both.

### Internal

- **The gate now inspects the built client artefact, not only its source.** `scripts/client-artefact.mjs`
  fails the build when a package declaring `dsh.client` emits anything but CommonJS, or emits CommonJS
  without an `apply` entry point. It proves its own detector first against fixtures that must be rejected
  and accepted — which caught a false positive on the very first run, where `exports.apply` read as the
  `export` keyword. Coverage cannot see this class of defect: it measures the source, and a source and its
  emitted artefact can disagree about module format silently.

### Fixed

- **The client face shipped as ESM into a loader that materialises CommonJS.** `dsh-realtime-audio-ws`
  0.1.1. The browser entry was emitted by the package's ordinary `tsc` build, so it carried `export`
  statements into a loader the harness itself calls *"the lazy-CJS module table"*. The renderer reported
  `Uncaught SyntaxError: Unexpected token 'export'`, and because the web boot fails loudly on a single bad
  entry, **the whole application refused to start** — a shipped defect with a visible blast radius.

  The client face now has its own CommonJS build target, and it imports nothing at all: the Cordis context
  it used is stated structurally instead, so the served artefact has no ESM syntax and no `require` calls.

  No bundle version accompanies this: `dsh-openai-live` already declares `dsh-realtime-audio-ws: ^0.1.0`,
  which admits 0.1.1, so a new bundle version would be a version with no change behind it.

## [0.3.0] — 2026-10-08

The voice loop closes in code. A session can now be heard, answered, and reached from a browser: four
packages ship, two of them new.

### Added

- **`dsh-realtime-responder` — the application that answers.** Until now a delegation was published to
  the bus and nobody replied, so a working voice session said, out loud, that it could not take care of
  the request. This package listens, admits a turn to a real DSH session
  (`sessionController.prompt`, which returns a receipt and not an answer), waits for the session's
  `assistant/message` on the `session/event` bus, and returns the agent's reply for the voice model to
  speak.

  It is a separate package rather than part of `dsh-realtime-agent` because the agent's contract is that
  an **application** answers; folding the answerer in would make the plugin answer itself, which is the
  shape the seam was designed to avoid.

  Both bounds govern: the agent's `delegationTimeoutMs` and the responder's `answerTimeoutMs`. The
  smaller one decides what is actually heard, so the shipped patch sets both to 45 s.

  It does **not** yet acknowledge-then-speak-late — the voice model waits in silence, and past the bound
  the responder declines rather than inventing an answer. That refinement needs a spike (does the
  provider hold a delegation open for a late append?) which requires audio in flight, so it lands with
  the client half.

- **The audio seams, in both directions.** `dsh-realtime-agent` no longer drops either end.
  `realtime-agent/audio` carries provider output audio — frame for frame, in order, unbuffered — and
  `realtime-agent/mic` writes capture frames into the open session. Input had no route at all before,
  because the object that captures it (a client half) cannot reach the plugin's context; the frames
  arrive as an event, and the agent keeps the only object that can write them.

  A microphone frame arriving with no session open is **dropped, not buffered**: a capture device may
  well start first, and a queue that grows while nothing drains it presents first as latency and then as
  an unbounded allocation. A write into a session that closed a moment ago is a race rather than a fault,
  so it is reported on `realtime-agent/error` instead of thrown from a listener — which has no caller to
  catch it.

- **`dsh-realtime-audio-ws` — the host end of the client half's transport.** The bundle could decode the
  provider's audio and hear nothing else: no socket existed for a browser to connect to. This package claims
  one WebSocket upgrade route on the harness web server and bridges it to the two events the agent already
  carries — `realtime-agent/mic` inbound, `realtime-agent/audio` outbound. It is transport and nothing else:
  no audio logic, no session, no format handling.

  It is an upgrade route rather than a Remote because a third-party plugin **cannot add a Remote** — that
  needs generated artifacts and a mount inside a DeepSeek-owned assembly. The web server, whose own README
  calls it *"a plain route registry with no harness vocabulary"* built so other plugins can claim routes, is
  the door that is actually open.

  **It authenticates, because it must.** Upgrade requests never reach the HTTP route handlers, so no gate
  answers them and a route would otherwise be an unauthenticated loopback endpoint carrying microphone
  audio one way and the agent's answers the other. The handler asks the connection service in the same
  position DSH's own transport asks it, and refuses in the same bytes.

  Frames are forwarded, never queued — the same rule the audio event carries — and a frame above
  `maxFrameBytes` closes the connection with 1009 rather than being truncated.

  No browser face yet: nothing here opens a microphone or plays audio.

- **The client half — `dsh-realtime-audio-ws/client`.** The browser face of the transport: it opens the
  route's socket, captures the microphone into it at 24 kHz PCM16, and plays what comes back. No client
  services, one file, and it injects nothing.

  `start()` **reports rather than throws** — a refused permission or a missing browser API arrives as
  `{ kind: 'failed', reason }`, because the reason is what tells someone whether to grant something or look
  elsewhere. It refuses outright if the audio graph will not open at 24 kHz rather than streaming at the
  wrong rate, which would arrive at half speed and read as a provider fault.

  Capture uses `ScriptProcessorNode` rather than an `AudioWorklet`: a worklet module must be fetched from a
  `blob:` URL, which a page's Content-Security-Policy can refuse, and the desktop app demonstrably has one.
  Deprecated and higher-latency — a disclosed trade to revisit once that policy has been read.

  There is no UI surface yet; the client publishes itself on `globalThis.__dshRealtimeAudio` with
  `start`/`stop`/`state`.

## [0.2.1] — 2026-10-08

### Fixed

- **`dsh-realtime-replay` was left behind at 0.1.1, which made every install contain two versions of
  the seam.** Its `dsh-realtime: ^0.1.1` requirement is, on a 0.x package, minor-locked — `^0.1.1`
  means `>=0.1.1 <0.2.0` — so it could not see `dsh-realtime@0.2.0`, and the resolved tree carried both.
  Two copies of a service package is the duplicate-instance failure this project has already been bitten
  by: one copy registers, the other is asked. The replay is now 0.2.0 against the 0.2.x seam, and the
  bundle's requirement moves with it.

  Found by **installing** the published bundle, not by reading the repository: every manifest, tag and
  check was correct, and only the resolved dependency tree was wrong.

## [0.2.0] — 2026-10-08

### Added

- **A failure taxonomy on the realtime seam.** `REALTIME_ERROR_CODES` gains `NOT_CONFIGURED`,
  `CREDENTIAL_REJECTED`, `NOT_ENTITLED`, `INSUFFICIENT_CREDIT`, `RATE_LIMITED`, `PROVIDER_TIMEOUT`,
  `NETWORK`, and `RealtimeError` carries an optional structured `detail` —
  `{ remedy?, setting?, retryable?, providerCode? }` — so a consumer can act on a failure rather than
  interpret its prose. Purely additive: `MISSING_CREDENTIAL` remains exported and no existing code
  changed meaning, per the file's own contract.

### Changed

- **An absent credential is `NOT_CONFIGURED`, not `MISSING_CREDENTIAL`.** One code had meant *absent
  or unusable*, which are a setup state and a failure with opposite responses. The error now names
  the setting and carries a remedy written to be relayed verbatim.
- **The provider's own error code is classified, not paraphrased.** It was previously preserved only
  inside the human-readable message, so `invalid_api_key`, `insufficient_quota` and
  `rate_limit_exceeded` all arrived as `PROVIDER_ERROR`. They now map to `CREDENTIAL_REJECTED`,
  `INSUFFICIENT_CREDIT` and `RATE_LIMITED` respectively, each with a remedy and a `retryable` flag.
  An unrecognised code deliberately keeps `PROVIDER_ERROR` — guessing a class is worse than admitting
  we do not know which one it is.
- **A provider that goes silent is `PROVIDER_TIMEOUT`, not `PROVIDER_ERROR`.** An unacknowledged
  append and a reported failure were indistinguishable to a caller branching on `code`.
- **A session opening the provider refused is classified** through the same translator, so a present
  but wrong key surfaces as `CREDENTIAL_REJECTED` rather than a generic failure.
  These were found by installing through the DeepSeek Harness plugin portal and then using it with no
  credential configured. The plugin loaded correctly; how it *failed* was the defect.

### Removed

- **`voice_say`.** It could never succeed. The tool promised unprompted speech and was implemented with
  the delegation-less form of `commentary.append`, which this provider does not acknowledge — so every
  call waited the full acknowledgement bound and then failed, on every fresh session. A tool the model
  will reliably call and that cannot work is worse than no tool, and the bridge already answers
  delegations automatically, so a manual "say this" tool had no remaining job either.

  Unprompted speech is not available in client delegation at all: `response.item.create` requires
  Responses mode, and the delegation mode is fixed at session creation. Delivering it means changing
  how delegations are delivered — an architecture decision, not a tool.

### Changed

- **A delegation-less context append no longer awaits an acknowledgement that cannot arrive.** The
  provider acknowledges an append only when it answers a delegation; a session-wide append is accepted
  in silence. Awaiting an ack for that form burned the whole bound and then reported a timeout about a
  frame the provider had already taken. It now resolves on the write, and the seam documents it as
  best-effort: applied once audio has flowed, at a time this seam cannot confirm.

## [0.1.3]

### Fixed

- **`@deepseek-ai/dsh-tools` is a `dependency`, not a `peerDependency`.** The consumer imports
  `defineTool` from it, and a peer is resolved from the *consumer's* `node_modules`. Under pnpm's strict
  layout a plugin installed into a profile cannot reach a package that only the profile's bundles
  declare — so the import failed and the row could not load. It is now installed into the package's own
  tree, where resolution does not depend on the host's layout. Safe because `defineTool` is a pure
  function returning a plain object: a second copy carries no shared state and no service identity.

  Found by installing through the DeepSeek Harness plugin portal, which runs pnpm. **Every verification
  we had ran npm, and npm installs peers automatically** — so the missing peer was invisible until a
  package manager that does not do that ran the install. Verify with the package manager the consumer
  uses, not the one that is convenient.

## [0.1.2]

### Added

- **`dsh-realtime-agent`** — the consumer the seam was missing. It holds a session, records the
  conversation, and answers what the voice model delegates. A delegation carries metadata only and no
  task text, so the request carries the transcript alongside it: the consumer knows the conversation,
  only the application knows its own state, and the request hands one to the other.

  Responders register on the Cordis bus and are dispatched with `serial` semantics, so several can be
  registered and the first to return a non-empty answer wins. Every other outcome — a decline, a
  responder that throws or rejects, no responder at all, or no answer inside the bound — is delivered
  to the model **out loud** rather than as silence or an invented answer. That is the seam's
  fail-closed invariant made audible.

  Shipped as a third row in the bundle, with `autoStart: false` so mounting the bundle cannot by
  itself open a socket or spend credit.

- **Voice tools** — `voice_start`, `voice_stop` and `voice_say`, so an agent can be heard rather than
  only heard *from*. `voice_say` throws when no session is open, naming the fix: a tool-thrown failure
  is the registry's own failure channel, and reporting it as a returned value would leave the model
  believing it had spoken when nothing was said.

## [0.1.1]

### Fixed

- **Source maps now resolve.** `sourceMap` and `declarationMap` were on, but `files` excluded `*.map`,
  so every published `.js` and `.d.ts` ended with a `sourceMappingURL` pointing at a map that was not
  in the tarball — and those maps referenced `../src/*.ts`, which was not published either. The
  packages now ship `lib` **and** `src`, and expose `./src/*`, so consumer tooling can step into the
  real source instead of following a dead reference.

  Found by installing the published packages from the registry and diffing them against the build.
  Nothing failed to install, typecheck, or run: the references were simply dead, which is exactly the
  class of defect that only an install-and-inspect pass catches.

## [0.1.0]

First release. Verified against the live GPT-Live-1 API rather than against documentation.

### Added

- **`dsh-realtime`** — the realtime capability seam. Registers a `realtime` service with a provider
  registry, per-route adapter registration, and session lifecycle. It deliberately refuses to own
  turn-taking, endpointing, or an auto-answer path for a delegation.
- **`dsh-realtime-openai`** — the GPT-Live-1 adapter, split into wire types, transport, translation
  and the adapter class. Client delegation only; results return through
  `session.commentary.append` (spoken) or `session.thinking.append` (silent).
- **`dsh-realtime-replay`** — a keyless backend that plays a recorded session through the real adapter
  and session, so conformance runs in CI with no credential and no network. The replay server answers
  the client's context appends itself, because a recording cannot contain an answer to a request that
  had not been made when it was recorded.
- **`dsh-openai-live`** — the bundle: a `cordis.patch.yml` mounting the seam and the adapter, plus the
  three packages as dependencies.
- A **protocol drift canary** (`pnpm canary`), scheduled, that asserts the provider's handshake shape
  and — via the vocabulary the endpoint enumerates when it rejects an unknown client event — that
  every client event this project sends is still supported.
- Documentation measured from live sessions: `docs/protocol.md`, `docs/design.md`,
  `docs/decisions.md`, `docs/w1-entitlement-probe.md`, `docs/w1-delegation-envelope.md`.

### Security

- `.gitignore` committed before the first tracked file; the full history is secret-scanned in CI.
- The credential error **names the setting and never the value**. No credential reaches a log, a
  fixture, a commit, or a published tarball.

### Notes

- Verified: `session.input_audio.commit` **does not exist**. Endpointing belongs to the engine, so the
  seam refuses to invent a turn boundary.
- Verified: the two delegation modes are fixed at session creation. `response.item.create` is rejected
  under client delegation, and client delegation has no `response.*` path at all.
- `gpt-realtime` carries a published sunset date; `gpt-live-1` does not.

[Unreleased]: https://github.com/Travizm/dsh-openai-live/compare/v0.2.1...HEAD
[0.2.1]: https://github.com/Travizm/dsh-openai-live/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/Travizm/dsh-openai-live/compare/v0.1.3...v0.2.0
[0.1.3]: https://github.com/Travizm/dsh-openai-live/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/Travizm/dsh-openai-live/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/Travizm/dsh-openai-live/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/Travizm/dsh-openai-live/releases/tag/v0.1.0
