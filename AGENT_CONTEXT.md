# Voice Bridge – Agent Context

## Project Overview

Voice Bridge is a Zepp OS smartwatch app that captures voice input (speech-to-text), displays the transcription, and sends it as a JSON POST to a configurable webhook endpoint. Built for Amazfit watches running Zepp OS 4.0+ with API_LEVEL 4.0.

- **App ID:** 1106856
- **App Name:** Voice Bridge
- **Repo:** https://github.com/piotrlo/zepp-voice-bridge (public — the store requires a public privacy-policy URL)
- **Tasks:** planning and task status live in Pracownia. Do not create a second backlog in this public repository or in the retired private backlog.
- **Author:** Piotr Loch
- **Status:** v1.2.0 submitted to Zepp Store review on 2026-12-15 (`dist/1106856-Voice_Bridge-1.2.0-20261215002318.zab`); v1.1.0 is approved in the store. v1.3.0 is on branch `feat/v1.3-quick-entry` for watch testing; not submitted to the store.
- **CI/CD:** GitHub Actions workflow (`.github/workflows/release.yml`) — runs `npm test`, builds ZAB on push/tag and creates GitHub Release on tag push.

## Tech Stack

| Component | Technology |
|-----------|-----------|
| Runtime | Zepp OS v3, API_LEVEL 4.0 |
| Communication | `@zeppos/zml` (BaseApp, BasePage, BaseSideService) |
| Voice Input | `createKeyboard({ inputType: inputType.VOICE })` from `@zos/ui` |
| HTTP | `this.httpRequest()` via ZML BLE proxy (phone-side) |
| Config storage | `settingsLib` from `@zeppos/zml/base-side` |
| Build tool | `zeus-cli` (`npx zeus preview` / `npx zeus build`) |
| Package manager | `bun` (preferred) or `npm` with Node.js 20 via `nvm` |
| Design baseline | 336px (round screen), all coords wrapped in `px()` |

## File Structure

```
zepp-voice-bridge/
├── .github/workflows/
│   └── release.yml          # GitHub Actions: tests + build on push, Release on tag push
├── app.js                  # BaseApp wrapper – BLE init
├── app.json                # Manifest: appId 1106856, API 4.0, target "gt" (round)
├── package.json            # @zeppos/zml ^0.0.41, zeus-cli
├── icon.png                # Store icon 240x240
├── SPECIFICATION.md         # PoC spec (English)
├── PRIVACY_POLICY.md        # Privacy policy for Zepp App Store
├── verify-zab.sh           # ZAB package validation script
├── .gitignore
├── page/
│   └── index.js            # Main UI: voice input → ARC spinner → response viewer
├── secondary-widget/
│   └── index.js            # Quick-entry widget (full screen, tap → page/index)
├── app-widget/
│   └── index.js            # Negative-screen shortcut card (tap → page/index)
├── app-side/
│   └── index.js            # Side service: GET_CONFIG + test connection handler
├── settings/
│   ├── index.js            # Companion settings UI (presets, endpoint, headers, template, simple payload, test)
│   └── presets.js          # Platform preset definitions
├── tests/
│   ├── shared.test.mjs     # Unit tests for payload/template/headers/response helpers/presets
│   ├── mock-endpoints.test.mjs # Local mock HTTP endpoint delivery tests
│   └── quick-entry.test.mjs # Widget/card registration and preview checks
├── docs/
│   └── quick-entry.md      # Entry points and 1.3 testing checklist
├── screenshots/             # App Store screenshots (360×360, circular)
├── assets/
│   ├── icon.png
│   └── gt.r/
│       └── icon.png
└── IDEAS/                   # Local dev plans (outside repo, not in git)

## Architecture Flow

```
[Watch page/index.js]
    │
    ├── createKeyboard(VOICE) → STT transcription
    ├── this.request("GET_CONFIG") ──BLE──► [Phone app-side/index.js]
    │                                           └── settingsLib → returns config JSON
    └── this.httpRequest(POST) ──BLE proxy──► [External webhook endpoint]
```

## Key Design Decisions

### Auth header name and value
`auth_header` defaults to `Authorization`; `auth_token` accepts the **full header value** (e.g. `Bearer xxx`, `Basic yyy`, or a raw API key). No prefix is hardcoded. If empty, the auth header is omitted. `extra_headers` adds `Name: Value` lines for headers such as `x-make-apikey`, `x-goog-api-key` and `anthropic-version`. Plain HTTP is refused when auth or extra headers are configured.

### JSON body template
`body_template` optionally overrides the legacy flat payload. Placeholders are `{{text}}` and `{{sender}}` (JSON-escaped string contents, inside quotes) and `{{timestamp}}` (Unix seconds). The rendered body must parse as JSON before sending; invalid placeholders/headers show a config error on watch and in settings.

### Response semantics
Only HTTP 2xx is success; 1xx/3xx/4xx/5xx are errors. HTTP-200 bodies with JSON `ok:false` or `success:false` (Slack, Telegram) show an endpoint error with the server message. Presets clear `auth_token` and webhook endpoint URLs to avoid sending secrets to a different destination.

### Screen adaptation
All widget coordinates and sizes use `px()` from `@zos/utils` based on `designWidth: 336`. This auto-scales to different round screen devices.

### Error handling for HTTP responses
The app distinguishes HTTP failures (3xx/4xx/5xx), body-level failures on HTTP 2xx, configuration errors, and connection errors. Status color and text communicate whether the failure is authorization/request related, server related, configuration related, or connectivity related.

### Quick entry
1.3 registers a SecondaryWidget (full-screen quick-entry widget left of watchface) and an AppWidget (negative-screen shortcut card). Both use `push({ url: "page/index" })` on tap; the main page then loads config and opens voice input. The widget preview is `assets/gt.r/preview.png`. See `docs/quick-entry.md`. Auto-starting Zepp OS dictation microphone is not possible; `createKeyboard` has no auto-start option.

### No hardcoded credentials
Default config in `app-side/index.js` has empty `endpoint_url` and `auth_token`. User must configure via Zepp App settings.

## Build & Deploy

```bash
# Install dependencies
bun install

# Preview on watch (generates QR code)
npx zeus preview --target "Amazfit Active 2 NFC (Round)"

# Build ZAB package for store submission
npx zeus build
```

**Node.js requirement:** zeus-cli needs Node.js 20 (use `nvm use 20` if needed). esbuild version conflicts may occur with newer Node versions.

**Device target names:** Use exact target from `zeus preview` list. For Amazfit Active 2 NFC, it's `"Amazfit Active 2 NFC (Round)"`.

## Known Issues & Learnings

1. **Voice input requires one tap** – `inputType.VOICE` opens the microphone screen but user must tap the mic button to start recording. There's no API to auto-start recording.
2. **BLE channel congestion** – During data sync, installing the app may fail with "bluetooth channel not available". Fix: wait for sync to finish, keep Zepp App in foreground.
3. **vibrate() in openVoiceInput breaks keyboard** – Adding `vibrate()` before `createKeyboard()` prevents the keyboard from appearing. Vibration works fine after HTTP response.
4. **httpRequest error handling** – ZML proxy behavior can vary by endpoint response format. Timeout is set to 10s and UI now separates HTTP errors from connectivity errors.
5. **Icon size** – Zeus build warns if icon is not 124x124. Store requires separate 240x240 icon.
6. **Button positioning** – Round watch screens clip content at edges. In v1.1, `Try again` appears at `y: px(178)` only for failures and `Repeat` moves to `y: px(248)` when both are visible. All positioning must use `px()`.

## Historical delivery checklist

The checklist below describes the recorded implementation session, not the current task queue. Read Pracownia and verify the current branch before resuming.

- [ ] Wait for Zepp Store review of v1.2.0 (submitted 2026-12-15)
- [ ] Test v1.3.0 on watch from branch `feat/v1.3-quick-entry` (widget/card entry, settings layout, existing send flow)
- [ ] After successful watch test: submit v1.3.0 to Zepp Store
- [ ] Optional: test presets on live accounts
- [ ] Future: OfflineQueue (persistent buffer), Multi-endpoint profiles, Complication trigger

### Completed

- [x] v1.2.0: JSON body templates, custom auth header name and extra headers, platform presets, stricter response handling, password-safe presets, tests with local mock endpoints
- [x] v1.2.0 package submitted to Zepp Store review (2026-12-15)
- [x] v1.3.0 branch: SecondaryWidget quick-entry widget, AppWidget shortcut card, preview image, settings layout polish, quick-entry tests and docs
- [x] v1.1.0 release: ARC spinner, full-screen response, settings redesign, test connection
- [x] GitHub Actions: automated ZAB build and Release on tag push
- [x] Enhanced vibration patterns for send/success/error
- [x] Device testing on Amazfit Active 2 NFC (real screenshots captured)
- [x] Privacy policy (PRIVACY_POLICY.md) - public on GitHub

## Useful Documentation Links

- [SYSTEM_KEYBOARD API](https://docs.zepp.com/docs/reference/device-app-api/newAPI/ui/widget/SYSTEM_KEYBOARD/)
- [Keyboard API](https://docs.zepp.com/docs/reference/device-app-api/newAPI/ui/keyboard/)
- [Screen Adaptation](https://docs.zepp.com/docs/guides/framework/device/screen-adaption/)
- [Flex Layout](https://docs.zepp.com/docs/guides/framework/device/layout/)
- [Preview on Watch](https://docs.zepp.com/docs/guides/quick-start/preview/)
- [App Submission](https://docs.zepp.com/docs/distribute/)
- [Paid Apps / Monetization](https://docs.zepp.com/docs/guides/faq/paid-app/)
- [HTTP-Buttons reference app](https://github.com/giovaboy/ZeppOS-HTTP-Buttons)
