# Voice Bridge

A simple Zepp OS app that lets you dictate a message on your Amazfit watch and send it as a JSON webhook to any endpoint you want.

## What It Does

You speak into the watch, the text gets transcribed, and the app sends it as an HTTP POST to a URL you configure — that's it.

Works with anything that accepts a webhook: **n8n**, **Zapier**, **Make**, **Home Assistant**, **OpenAI**, **Claude**, **Slack bots**, or your own API.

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
3. Set your **Endpoint URL** and optional **Authorization** header
4. Launch Voice Bridge on the watch and start talking

> **Tip:** Assign Voice Bridge to a hardware shortcut (e.g. double-press the bottom button). This way you can quickly capture a thought on the go — press, speak, done.

## Configuration

| Setting | Description |
|---------|-------------|
| **Endpoint URL** | Your webhook or API endpoint |
| **Authorization** | Full auth header value (`Bearer xxx`, `Basic yyy`, or empty) |
| **JSON Key** | Field name for the text payload (default: `message`) |
| **Sender ID** | Optional sender label in the payload |

## Request Format

```json
{
  "message": "Buy milk and bread",
  "sender": "watch-user"
}
```

Both the field name and sender are configurable.

## HTTP response semantics

The watch treats a delivery as **successful** when the HTTP status code is **less than 400** (any **2xx** or **3xx**). Codes **4xx** and **5xx** show an error on screen with the status code. If the runtime omits `status`, the app assumes **200** (success).

| Condition | Watch UI |
|-----------|----------|
| Status &lt; 400 | **Sent** (green), short vibration |
| Status ≥ 400 | **Error {code}** (4xx red / 5xx orange), Try again |
| No status in response | Treated as **200** (success) |
| Network failure / timeout | **No connection**, code `NET` |
| Non-standard body with `"ok":true` or `runid` (no status) | **Sent**, code `UNK` (heuristic) |

- **Request timeout:** 10 seconds (`HTTP_TIMEOUT_MS` in `page/index.js`).
- **Transport:** JSON POST goes through the paired phone (BLE). Use **HTTPS** on your endpoint; the app does not add encryption beyond TLS on the URL you configure. Plain **HTTP** is allowed but shown with a security warning in Zepp App settings.

## Troubleshooting

### Every send fails with `HTTP: -` even though the URL works elsewhere

The settings you enter in the Zepp App are synced to the watch over the phone, and
sometimes that sync does not happen — the watch keeps running with an empty endpoint.

Reported by a user on an **Amazfit Balance 2** with Android: in the Zepp App, open **app
list management**, remove an app you don't use, and change the order of the list. That
forces the apps to re-sync with the watch, after which the settings arrive and requests
start working.

Also worth checking before you blame the network:

- **Test Connection** in the settings screen sends a real POST from the phone, not from the
  watch. If it succeeds, the URL and auth header are fine and the problem is the phone →
  watch hop; if it fails, fix the endpoint first.
- Reopen the mini program on the watch after saving settings — an instance already running
  keeps the old values.

## ZAB package validation

After `bun run build`, verify the `.zab` archive before sideload or store upload:

```bash
./verify-zab.sh dist/1106856-Voice_Bridge-*.zab
```

The script fails if `manifest.json` or `assets/icon.png` (124×124 device menu icon) is missing inside the package.

## What's New in v1.1

| Feature | Description |
|---------|-------------|
| **ARC progress indicator** | Animated spinning arc during HTTP requests, changes color on success/error |
| **Full-screen response viewer** | Tap "Show response" to see the full server reply as formatted JSON |
| **Redesigned settings** | Clearer sections with emoji headers, better spacing, concise labels |
| **Test Connection** | Send a test POST directly from settings and see the result |
| **Enhanced vibration** | Distinct haptic patterns for send start, success, and error |
| **GitHub Actions release** | Automated ZAB build and GitHub Release on tag push |

## Requirements

- Amazfit watch running **Zepp OS 3.0+** (API Level 4.0)
- Zepp App on paired phone
- Tested on: Amazfit Active 2 NFC

## Release Process

```bash
# After merging to main:
git tag v1.1.0 -m "Voice Bridge 1.1.0"
git push origin v1.1.0
# GitHub Actions builds the package and creates a Release automatically
```

See [RELEASE.md](IDEAS/RELEASE.md) for the full release checklist.

## Privacy

No analytics, no tracking, no telemetry. All data goes directly to the endpoint you configure. See [Privacy Policy](PRIVACY_POLICY.md).

## License

MIT
