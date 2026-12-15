# VoiceBridge v1.3.0 Specification (Zepp OS)

## 1. Product Goal

VoiceBridge is a fast "voice-first" app for Amazfit smartwatches. On launch it immediately opens voice input, converts speech to text and displays the result on screen. The app then sends the text as a JSON POST to a configurable endpoint. v1.2 adds custom JSON body templates, configurable auth header name and extra headers, platform presets, stricter response validation and automated tests. v1.3 adds quick-entry SecondaryWidget and Shortcut Card (AppWidget) pages plus settings layout polish.

## 2. Scope

### v1.1 includes:
- automatic voice input on app launch,
- transcription or manual text entry,
- text display on the watch screen,
- HTTP POST to the endpoint via phone (BLE proxy),
- endpoint, token, payload key, and sender configuration in Zepp App settings,
- **ARC progress indicator** — spinning arc during HTTP requests, changes color on success/error,
- **Full-screen JSON response viewer** — tap "Show response" to inspect server reply,
- **Collapsible response** — toggle response visibility to keep the success screen clean,
- **Test Connection** — send a test POST from settings and see the HTTP result,
- **Enhanced vibration feedback** — distinct haptic patterns for send start, success, and error,
- **GitHub Actions CI/CD** — automated ZAB build and GitHub Release on tag push.

### v1.2 additions:
- **Custom JSON body template** with `{{text}}`, `{{sender}}`, `{{timestamp}}` placeholders (text/sender JSON-escaped; timestamp Unix seconds),
- **Configurable auth header name** (`auth_header`, default `Authorization`) and **extra headers** (`extra_headers`, one `Name: Value` per line),
- **Platform presets** in settings for n8n, Make, Zapier, Home Assistant, Slack webhook/API, Discord, Telegram, OpenAI Responses/Chat, Claude Messages and Gemini,
- **HTTPS guard** for auth tokens and custom headers,
- **Stricter response handling** — success only on HTTP 2xx; HTTP-200 `ok:false` / `success:false` bodies show an endpoint error,
- **Automated Node tests** with local mock HTTP endpoint coverage.

### v1.3 additions:
- **SecondaryWidget** (`secondary-widget/index.js`) — full-screen quick-entry widget with asset-free microphone graphic and `Tap to dictate`; taps push to `page/index`,
- **AppWidget / Shortcut Card** (`app-widget/index.js`) — compact negative-screen card with microphone circle, title and `Tap to dictate`; taps push to `page/index`,
- **Widget preview** — `assets/gt.r/preview.png` (480×480) and localized preview copies,
- **Settings layout polish** — shorter sections, colored notes and statuses, and simple payload fields hidden while a JSON template is active with a `Use simple JSON payload` switch.

### Does not include:
- message history,
- offline retry queue,
- advanced analytics or telemetry.

## 3. Technical Requirements

- **Platform:** Zepp OS v3 runtime with API_LEVEL `4.0`.
- **UI SDK:** `@zos/ui` with `createKeyboard`, `widget.ARC`, `widget.TEXT`, `widget.BUTTON`.
- **Voice input:** `createKeyboard({ inputType: inputType.VOICE })`.
- **Fallback:** when voice input is unavailable, the app falls back to `inputType.CHAR`.
- **Watch-phone communication:** `@zeppos/zml` (`BasePage`, `BaseSideService`, `BaseApp`).
- **HTTP:** `this.httpRequest()` from `BasePage`, `this.fetch()` from `BaseSideService` (for test connection).
- **HTTP timeout:** 10 seconds.
- **Response rule:** only HTTP 200–299 is success; 3xx/4xx/5xx are errors; JSON `ok:false` or `success:false` with a 2xx status is an endpoint error.
- **Quick-entry pages:** SecondaryWidget and AppWidget use `@zos/router` `push({ url: "page/index" })` on click and do not require extra permissions.
- **ARC animation:** recursive `setTimeout` updating `start_angle`/`end_angle` via `setProperty`, continues spinning for 800ms after success/error with final color.

## 4. Architecture

1. `page/index.js` opens voice input and captures text.
2. `page/index.js` fetches configuration via `this.request({ method: "GET_CONFIG" })`.
3. `app-side/index.js` returns endpoint configuration from `settingsLib`.
4. `page/index.js` performs `this.httpRequest()` with a JSON payload, shows ARC spinner.
5. On success: response body is hidden behind "Show response" toggle; ARC fades green.
6. On error: ARC fades red/orange, "Try again" button appears.
7. `settings/index.js` emits `test_connection_trigger` → `app-side/index.js` handles via `onSettingsChange` → runs `runTestConnection()` → writes result to `test_connection_status`.

## 5. User Configuration (Zepp App)

The user provides the following in the app settings:
- `endpoint_url` – webhook or API endpoint URL,
- `auth_token` – full auth header value (e.g. `Bearer xxx`, `Basic yyy`, or raw API key). Empty = no auth header,
- `auth_header` – header name that carries `auth_token` (default `Authorization`),
- `extra_headers` – optional multiline `Name: Value` headers (blank lines and `#` comments ignored; `Content-Type` reserved),
- `body_template` – optional JSON body template; non-empty template overrides the simple payload fields,
- `payload_key` – JSON field name for the simple text payload (e.g. `message`),
- `sender_id` – optional sender identifier (simple payload and `{{sender}}`),
- `include_timestamp` – boolean toggle to add Unix timestamp to simple payloads,
- `preset_id` – last selected platform preset in settings (UI convenience only).

Settings sections (v1.3):
- **⚡ Quick Setup** — platform selector; applying a preset fills fields and clears `auth_token` (and webhook endpoint URL),
- **🔗 Connection** — URL, Auth Value, Auth Header Name, Extra Headers + HTTPS warnings,
- **📝 Message Body** — mode label, multiline JSON Template with validation, footer help, and either the `Use simple JSON payload` switch (template active) or simple JSON Key / Sender ID / Timestamp fields (template empty),
- **🧪 Test Connection** — "Send Test POST" (real request) with color-coded status including HTTP-200 body errors.

## 6. Request Format

Default request:

```json
{
  "message": "Buy milk and bread",
  "sender": "watch-user",
  "timestamp": 1717000000
}
```

`message` is replaceable via `payload_key`.
The `sender` field is optional and only included when `sender_id` is set.
`timestamp` is only included when `include_timestamp` is enabled.

Template request (when `body_template` is non-empty): placeholders `{{text}}` and `{{sender}}` are inserted as JSON-escaped string contents (inside quotes), `{{timestamp}}` as Unix seconds. The rendered body must parse as JSON; unknown placeholders and invalid header lines fail before sending with a configuration error.

Headers: `Content-Type: application/json` is always added; `auth_token` is sent under `auth_header`; parsed `extra_headers` are added. Plain HTTP is refused when `auth_token` or `extra_headers` are configured.

## 7. User Flow (v1.2)

1. User launches VoiceBridge.
2. App loads config from phone → shows "Setup Required" if no endpoint.
3. App immediately opens voice input.
4. User speaks or types text.
5. App displays the transcription on screen.
6. App shows spinning ARC indicator and sends JSON POST.
7. On success: green ARC (800ms spin), "Sent" status, HTTP code.
8. Optional: tap "Show response" → full-screen formatted JSON body → tap "↩ Hide" to return.
9. On error: red/orange ARC, error code, "Try again" button.
10. Repeat or dictate again as needed.

## 8. PoC Acceptance Criteria

- App installs via QR (`zeus preview`) in developer mode.
- On launch it immediately opens voice input.
- Transcribed text is visible on the watch screen.
- ARC spinner animates during HTTP request.
- With a valid endpoint configuration, an HTTP POST is executed.
- "Show response" displays server reply as formatted JSON.
- When voice input is unavailable, the app falls back to text keyboard.
- Test Connection in settings sends a POST and shows the HTTP status or endpoint error.
- Invalid JSON template, unknown placeholder or invalid extra header shows a configuration error instead of sending.
- HTTP 3xx/4xx/5xx and HTTP-200 `ok:false`/`success:false` bodies show errors; only HTTP 2xx success shows **Sent**.
- Automated `npm test` passes for payload/template/header/response helpers, presets, local mock endpoints, widget registration and preview dimensions.
- Widget and shortcut card are registered in `app.json` and tapping either opens `page/index`.

## 9. Risks and Limitations

- Voice input may depend on region and firmware.
- No watch-phone connection blocks `httpRequest`.
- Invalid endpoint or token configuration results in `Error` status.
- Side service must be running for Test Connection to work.
- No offline queue — failed requests are lost unless the user taps "Try again".

## 10. Development Setup

1. `bun install`
2. `zeus preview`
3. Scan QR in the Zepp App (Developer Mode enabled)
4. Install on watch and run end-to-end test

## 11. Release Process

```bash
# After merging to main:
git tag v1.2.0 -m "Voice Bridge 1.2.0"
git push origin v1.2.0
# GitHub Actions (release.yml) runs tests, builds ZAB and creates GitHub Release
```

Download the `.zab` from the Release and upload to the Zepp Developer Console.
