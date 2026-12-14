# Integration audit — Voice Bridge 1.2.0

Updated 2026-12-15 for `zepp-voice-bridge` 1.2.0. The original v1.1 audit
found that direct OpenAI/Claude/Gemini, Slack bot and Telegram calls needed a
custom JSON body or custom headers. v1.2 adds:

- `body_template` with `{{text}}`, `{{sender}}`, `{{timestamp}}` placeholders
  (text and sender are JSON-escaped string contents; timestamp is Unix seconds),
- `auth_header` (default `Authorization`) plus multiline `extra_headers`
  (`Name: Value`, comments with `#`, `Content-Type` reserved),
- platform presets in the settings screen,
- stricter response handling: only HTTP 2xx is success; `ok:false` and
  `success:false` in HTTP-200 JSON bodies are shown as endpoint errors,
- HTTPS required whenever an auth value or extra header is configured.

## Verification status

- Unit tests: `npm test` covers payloads, templates, escaping, header parsing,
  validation, response helpers and every preset.
- Local mock endpoints: the test suite sends every preset request to a local
  HTTP mock server and checks method, headers, body and response parsing.
- Not verified here: live third-party accounts, real watch hardware, and
  provider model names. Presets use `YOUR_MODEL` / token placeholders so the
  user replaces them with values available to their account.
- Presets clear **Auth Value** so a secret from a previous endpoint is never
  sent to a new destination. Webhook presets also clear **Endpoint URL** because
  each webhook has its own URL. Re-enter secrets after selecting a preset.

## Compatibility matrix

| Platform | Request requirements | v1.2 support | Notes |
| --- | --- | --- | --- |
| **n8n Webhook** | `POST` JSON, any shape; body under `body`. Auth: None, Basic Auth, Header Auth, JWT Auth, or n8n user OAuth. | **Yes** | Preset uses simple JSON (`{"message":"…"}`). Type `Basic …` or `Bearer …` as Auth Value. For Header Auth, set Auth Header Name to the header configured in n8n. Use the production URL; the test URL only listens while armed. |
| **Make — Custom webhook** | `POST` JSON; optional API-key auth expects header `x-make-apikey`. | **Yes** | Preset sets Auth Header Name to `x-make-apikey`; enter the API key as Auth Value if enabled. Leave empty if authentication is off. |
| **Zapier — Catch Hook / Catch Raw Hook** | `POST` JSON; secret is in the webhook URL; returns 200. | **Yes** | Preset uses simple JSON (`message`). Map the field in the next step. Webhooks by Zapier is a paid feature; the URL returns 404 while the Zap is off. |
| **Home Assistant — Webhook trigger** | `POST` JSON to `/api/webhook/<id>`; payload under `trigger.json.<field>`. | **Yes** | Works with `{{ trigger.json.message }}`. The webhook must be reachable from the phone (`local_only` is on by default: use Home Assistant Link/Nabu Casa or an HTTPS tunnel). Home Assistant may answer HTTP 200 even when a webhook is rejected or an automation fails, so **Sent** only proves HTTP delivery. |
| **Slack — Incoming Webhook** | `POST` JSON with at least `{"text":"…"}` to a secret URL; returns 200. | **Yes** | Preset uses `{"text":"{{text}}"}`; no auth value needed. |
| **Slack — Web API `chat.postMessage`** | `Authorization: Bearer <token>`, JSON with required `channel` and `text`; returns HTTP 200 with `{"ok":false,"error":"…"}` on failure. | **Yes** | Preset sets endpoint `https://slack.com/api/chat.postMessage`, template with `YOUR_CHANNEL_ID` and `text`, and expects Auth Value `Bearer xoxb-…`. HTTP-200 `ok:false` is shown as an endpoint error. |
| **Discord — Execute Webhook** | `POST` JSON with `content` (max 2000 chars) to the secret webhook URL; returns 204 by default. | **Yes** | Preset uses `{"content":"{{text}}"}`. Add `?wait=true` to the URL for delivery confirmation. 204 is treated as success. |
| **Discord — Bot API (`POST /channels/{id}/messages`)** | `Authorization: Bot <token>`, JSON with `content`; channel ID in the URL. | **Yes, custom setup** | Put the channel ID in Endpoint URL, Auth Value `Bot …`, Auth Header Name `Authorization`, and use the Discord template with `content`. Not live-tested. |
| **Telegram Bot API — `sendMessage`** | `POST https://api.telegram.org/bot<token>/sendMessage` with required `chat_id` and `text`. | **Yes** | Preset puts the bot token in the URL path and `chat_id` in the JSON body. Replace `YOUR_BOT_TOKEN` and `YOUR_CHAT_ID`. The token is stored in the Endpoint URL setting; use HTTPS. Telegram's `{"ok":false}` bodies and 4xx statuses are shown as errors. Not live-tested against a real bot. |
| **OpenAI — Responses** | `Authorization: Bearer <key>`, JSON with `model` and `input`. | **Yes** | Preset sets endpoint `https://api.openai.com/v1/responses`; enter `Bearer sk-…` as Auth Value and replace `YOUR_MODEL`. Not live-tested; model availability depends on the account. |
| **OpenAI — Chat Completions** | `Authorization: Bearer <key>`, JSON with `model` and `messages` array. | **Yes** | Preset sets endpoint `https://api.openai.com/v1/chat/completions`, `messages` template and `Bearer sk-…` guidance. Not live-tested. |
| **Anthropic Claude — Messages** | `x-api-key` (or Bearer) plus `anthropic-version` header; JSON with `model`, `max_tokens` and `messages` array. | **Yes** | Preset sets Auth Header Name `x-api-key`, extra header `anthropic-version: 2023-06-01`, template with `max_tokens` and `messages`, and replace `YOUR_MODEL`. Not live-tested. |
| **Google Gemini — `generateContent`** | API key in `x-goog-api-key` (or query); JSON with `contents` array / `parts`. | **Yes** | Preset sets Auth Header Name `x-goog-api-key`, endpoint with `YOUR_MODEL:generateContent`, and `contents` template. Not live-tested. |
| **Custom API** | `POST` with a JSON body and optional auth/custom headers. | **Yes (POST JSON only)** | Simple JSON or custom template and headers. Other HTTP methods, form bodies, multipart and redirects are not supported; 3xx is an error. HTTP-200 body failures are detected only for `ok:false` / `success:false`. |

Official references used:

- n8n Webhook node and credentials:
  <https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook>,
  <https://docs.n8n.io/integrations/builtin/credentials/webhook>
- Make webhooks: <https://help.make.com/webhooks>, <https://apps.make.com/gateway>
- Zapier webhooks: <https://help.zapier.com/hc/en-us/articles/51051555581581-How-webhooks-work-in-Zapier>,
  <https://help.zapier.com/hc/en-us/articles/8496288690317-Trigger-Classic-Zaps-from-webhooks>
- Home Assistant webhook trigger: <https://www.home-assistant.io/triggers/webhook/>
- Slack incoming webhooks: <https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks/>
- Slack `chat.postMessage`: <https://docs.slack.dev/reference/methods/chat.postMessage>
- Discord Execute Webhook: <https://docs.discord.com/developers/resources/webhook>
- Telegram Bot API: <https://core.telegram.org/bots/api>,
  <https://core.telegram.org/bots/api/methods/sendmessage>
- OpenAI API overview and text generation:
  <https://developers.openai.com/api/reference/overview/>,
  <https://developers.openai.com/api/docs/guides/text>
- Claude API overview and Messages:
  <https://platform.claude.com/docs/en/api/overview>,
  <https://platform.claude.com/docs/en/api/messages>
- Gemini `generateContent`:
  <https://ai.google.dev/gemini-api/docs/generate-content/text-generation>,
  <https://aistudio.google.com/api-reference/generate-content/generate-content>

## Remaining limits

- **HTTP-200 error bodies:** only `ok:false` / `success:false` objects are
  detected. Plain-text warnings, `{"error":"…"}` without those flags, and Home
  Assistant's unconditional 200 responses are not treated as failures.
- **Redirects:** 3xx is an error; redirects are not followed by the app logic.
- **Response viewer:** full response bodies remain available for successful
  responses; error states show a short server message and status code.
- **Secret handling:** auth values and extra headers require HTTPS. Telegram's
  bot token is part of the URL path by API design and is stored in the endpoint
  setting. Presets clear the auth value to prevent cross-endpoint leaks.
- **Test Connection:** sends a real request; Slack, Telegram and AI endpoints
  may post a visible message or incur a call cost.
- **Body formats:** JSON only; form encoding, multipart uploads, custom HTTP
  methods and signing schemes are not supported.
