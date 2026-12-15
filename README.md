# Voice Bridge

A Zepp OS app that lets you dictate a message on your Amazfit watch and send it as a JSON POST to an HTTPS endpoint you configure.

## What It Does

You speak into the watch, the text is transcribed by Zepp OS, and the app sends it through the paired phone to your endpoint. You can use the simple flat JSON body or a custom JSON template, and configure the auth header name plus extra headers.

Platform presets fill the documented request shape for **n8n**, **Make**, **Zapier**, **Home Assistant**, **Slack Incoming Webhooks**, **Slack Bot API**, **Discord webhooks**, **Telegram Bot API**, **OpenAI Responses/Chat**, **Claude Messages** and **Google Gemini**. Presets are convenience templates, not live-account verification; see [docs/integrations-audit.md](docs/integrations-audit.md) for requirements and caveats.

Other endpoints work if they accept a JSON POST; use a custom template and headers when the service needs them.

## Screenshots

<p align="center">
  <img src="screenshots/screenshot-2.png" width="200" alt="Voice input">
  <img src="screenshots/screenshot-1.png" width="200" alt="Transcription">
  <img src="screenshots/screenshot-3.png" width="200" alt="Sent">
</p>

## How It Works

```
Voice Input → Transcription → JSON POST → Your Endpoint
  (watch)      (Zepp OS STT)   (via phone)   (anywhere)
```

The watch captures speech, Zepp OS converts it to text, and the app sends it through BLE to the paired phone, which delivers the HTTP request.

## Setup

1. Install Voice Bridge on your Amazfit watch
2. Open the app settings in the Zepp App on your phone
3. Optionally choose a **Quick setup** preset, then enter your endpoint URL and secret value
4. Launch Voice Bridge on the watch and start talking

Presets fill fields and clear **Auth Value** so a secret from a previous endpoint is not sent to the new destination. Re-enter your token or API key after selecting a preset. For webhook platforms the endpoint URL is also cleared because each webhook has its own URL.

> **Tip:** Assign Voice Bridge to a hardware shortcut (e.g. double-press the bottom button), a widget left of the watchface, or a shortcut card on the negative screen. See [Quick entry points](docs/quick-entry.md).

## Quick Entry Points

- **Widget (SecondaryWidget):** swipe left from the watchface → **Tap to dictate**. Add it in the watch settings under Preferences → Widget (where supported).
- **Shortcut Card (AppWidget):** swipe right from the watchface (negative screen) → **Voice Bridge / Tap to dictate**. Add it from the negative screen settings.
- **Hardware buttons:** configure the lower button or long-press side button in watch settings where supported.
- **App list:** always available as a fallback.

Tapping the widget or card opens the main Voice Bridge page and starts the normal voice input flow. The Zepp OS voice keyboard still requires one tap on its microphone button; see [docs/quick-entry.md](docs/quick-entry.md) for details and the testing checklist.

## Configuration

| Setting | Description |
|---------|-------------|
| **Quick setup** | Optional platform preset that fills endpoint, headers and body |
| **Endpoint URL** | Your webhook or API endpoint |
| **Auth Header Name** | Header that carries the auth value; default `Authorization` |
| **Auth Value** | Full header value (`Bearer xxx`, `Basic yyy`, or a raw API key). HTTPS only |
| **Extra Headers** | Optional `Name: Value` lines; blank lines and `#` comments ignored. HTTPS only |
| **JSON Template** | Optional JSON body template; when non-empty it overrides the simple payload fields |
| **JSON Key** | Field name for the transcript in the simple payload (default `message`) |
| **Sender ID** | Optional sender label in the simple payload and `{{sender}}` placeholder |
| **Include Timestamp** | Adds Unix seconds to the simple payload |

Choosing a preset or editing connection, template or payload fields clears the previous **Test Connection** status.

## Request Format

### Simple payload

Used when **JSON Template** is empty:

```json
{
  "message": "Buy milk and bread",
  "sender": "watch-user",
  "timestamp": 1717000000
}
```

`message` is replaceable via **JSON Key**. `sender` and `timestamp` are optional.

### JSON template

Placeholders:

- `{{text}}` — transcript, JSON-escaped; keep it inside quotes: `"{{text}}"`
- `{{sender}}` — Sender ID, JSON-escaped; keep it inside quotes: `"{{sender}}"`
- `{{timestamp}}` — Unix seconds; works inside or outside quotes

Example for Slack:

```json
{
  "text": "{{text}}"
}
```

The final body must be valid JSON. The settings screen and the watch show a configuration error for invalid JSON, unknown placeholders or invalid header lines.

### Headers

`Content-Type: application/json` is always added. Custom headers use one `Name: Value` per line:

```text
anthropic-version: 2023-06-01
```

`Content-Type` cannot be overridden. `Auth Value` is sent under `Auth Header Name`, which defaults to `Authorization`.

## HTTP Response Semantics

The watch treats delivery as **successful** only for HTTP **2xx** statuses. **1xx**, **3xx**, **4xx** and **5xx** statuses show an error. If the runtime omits `status`, the app assumes **200**.

HTTP-200 bodies that report failure with `{"ok": false, ...}` or `{"success": false, ...}` (for example Slack API and Telegram Bot API) are shown as **Endpoint error** with the server message, not as **Sent**.

| Condition | Watch UI |
|-----------|----------|
| HTTP 2xx, no body-level failure | **Sent** (green), short vibration |
| HTTP 3xx | **Error 3xx** (orange), Try again |
| HTTP 4xx | **Error 4xx** (red), Try again |
| HTTP 5xx | **Error 5xx** (orange), Try again |
| HTTP 2xx with `ok:false` / `success:false` | **Endpoint error**, server message, Try again |
| Network failure / timeout | **No connection**, code `NET` |

- **Request timeout:** 10 seconds (`HTTP_TIMEOUT_MS` in `page/index.js`).
- **Transport:** JSON POST goes through the paired phone (BLE). Use **HTTPS** on your endpoint. Plain **HTTP** is allowed only without auth or custom headers and is shown with a security warning in Zepp App settings.
- **Home Assistant:** it may answer HTTP 200 even when a webhook is rejected or an automation fails, so **Sent** only means Home Assistant accepted the HTTP request.
- **Telegram:** the bot token is part of the URL path and is stored in the Endpoint URL setting. Use HTTPS.

## Troubleshooting

### Every send fails with `HTTP: -` even though the URL works elsewhere

The settings you enter in the Zepp App are synced to the watch over the phone, and sometimes that sync does not happen — the watch keeps running with an empty endpoint.

Reported by a user on an **Amazfit Balance 2** with Android: in the Zepp App, open **app list management**, remove an app you don't use, and change the order of the list. That forces the apps to re-sync with the watch, after which the settings arrive and requests start working.

Also worth checking before you blame the network:

- **Test Connection** in the settings screen sends a real POST from the phone, not from the watch. On Slack, Telegram or AI APIs this can post a visible message or cost a request. If it succeeds, the URL, headers and body are fine and the problem is the phone → watch hop; if it fails, fix the endpoint first.
- Reopen the mini program on the watch after saving settings — an instance already running keeps the old values.
- If **Test Connection** reports a header error or a template error, check the settings warnings and remove invalid `Name: Value` lines or fix the JSON template.

### Widget or shortcut card does not appear

- Some watches do not support SecondaryWidget. Check the watch settings or device specification.
- Add the widget manually: **Settings → Preferences → Widget → Add** (wording varies).
- Add the shortcut card from the bottom of the negative screen: settings icon → add **Voice Bridge**.
- Update or reinstall the app after upgrading; visibility of widgets and shortcut cards is controlled by the watch firmware.

## ZAB Package Validation

After `bun run build`, verify the `.zab` archive before sideload or store upload:

```bash
./verify-zab.sh dist/1106856-Voice_Bridge-*.zab
```

The script fails if `manifest.json` or `assets/icon.png` (124×124 device menu icon) is missing inside the package.

## Tests

```bash
npm test
```

The suite checks legacy payloads, JSON templates and escaping, header parsing/validation, URL and response helpers, all presets, widget/card registration and preview dimensions, and sends preset requests to a local mock HTTP server. It does not test live third-party accounts or watch hardware.

## What's New in v1.3

| Feature | Description |
|---------|-------------|
| **Quick-entry widget** | SecondaryWidget with microphone graphic and "Tap to dictate" that opens the main page |
| **Shortcut card** | AppWidget card on the negative screen that opens the main page |
| **Settings layout polish** | Shorter sections, colored preset/mode notes, status-colored Test Connection result, and simple payload fields hidden while a JSON template is active |
| **Simple payload switch** | "Use simple JSON payload" button clears the template and restores the simple fields |

## What's New in v1.2

| Feature | Description |
|---------|-------------|
| **Custom JSON body template** | `{{text}}`, `{{sender}}`, `{{timestamp}}` placeholders with client-side validation |
| **Custom header name and extra headers** | `Auth Header Name` plus multiline `Name: Value` extra headers for Make, Claude, Gemini, Slack bot and custom APIs |
| **Platform presets** | Quick setup for n8n, Make, Zapier, Home Assistant, Slack webhook/API, Discord, Telegram, OpenAI, Claude and Gemini |
| **Stricter response handling** | Only HTTP 2xx counts as success; HTTP-200 `ok:false` / `success:false` bodies show an endpoint error |
| **Safer presets** | Selecting a preset clears the auth secret and webhook endpoint URL to avoid sending old credentials to a new target |
| **HTTPS guard** | Plain HTTP is refused when auth or extra headers are configured |
| **Automated tests** | Node test suite with local mock endpoint coverage |

v1.1 added the ARC progress indicator, full-screen response viewer, redesigned settings, Test Connection and vibration patterns.

## Requirements

- Amazfit watch running **Zepp OS 4.0+** (API Level 4.0)
- Zepp App on paired phone
- Tested on: Amazfit Active 2 NFC (v1.1); v1.2 and v1.3 have local automated tests only; v1.3 awaits watch testing

## Release Process

```bash
# After merging to main:
git tag v1.3.0 -m "Voice Bridge 1.3.0"
git push origin v1.3.0
# GitHub Actions builds the package and creates a Release automatically
```

See [RELEASE.md](RELEASE.md) for the release checklist.

## Privacy

No analytics, no tracking, no telemetry. All data goes directly to the endpoint you configure. See [Privacy Policy](PRIVACY_POLICY.md).

## License

MIT
