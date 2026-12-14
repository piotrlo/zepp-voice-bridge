/**
 * Quick presets shown in the Zepp App settings screen. Applying a preset
 * writes these fields to SettingsStorage and clears the auth token so a secret
 * from a previous endpoint is never sent to a new destination.
 */
export const PRESETS = [
  {
    id: "n8n",
    name: "n8n Webhook",
    description: "Paste your n8n production Webhook URL. Sends simple JSON: {\"message\":\"...\"}.",
    endpoint_url: "",
    body_template: "",
    payload_key: "message",
    sender_id: "",
    include_timestamp: false,
    auth_header: "Authorization",
    extra_headers: ""
  },
  {
    id: "make",
    name: "Make Custom Webhook",
    description: "Paste your Make Custom webhook URL. Auth header is x-make-apikey; enter your API key as Auth Value if enabled.",
    endpoint_url: "",
    body_template: "",
    payload_key: "message",
    sender_id: "",
    include_timestamp: false,
    auth_header: "x-make-apikey",
    extra_headers: ""
  },
  {
    id: "zapier",
    name: "Zapier Catch Hook",
    description: "Paste your Zapier Catch Hook URL. Sends simple JSON: {\"message\":\"...\"}.",
    endpoint_url: "",
    body_template: "",
    payload_key: "message",
    sender_id: "",
    include_timestamp: false,
    auth_header: "Authorization",
    extra_headers: ""
  },
  {
    id: "home_assistant",
    name: "Home Assistant Webhook",
    description: "Paste https://<your-ha>/api/webhook/<id> reachable from your phone. HA may return HTTP 200 even if the automation fails.",
    endpoint_url: "",
    body_template: "",
    payload_key: "message",
    sender_id: "",
    include_timestamp: false,
    auth_header: "Authorization",
    extra_headers: ""
  },
  {
    id: "slack_webhook",
    name: "Slack Incoming Webhook",
    description: "Paste your Slack Incoming Webhook URL. Body: {\"text\":\"...\"}; no auth header needed.",
    endpoint_url: "",
    body_template: "{\n  \"text\": \"{{text}}\"\n}",
    payload_key: "message",
    sender_id: "",
    include_timestamp: false,
    auth_header: "Authorization",
    extra_headers: ""
  },
  {
    id: "slack_bot",
    name: "Slack Bot API",
    description: "Set Auth Value to Bearer xoxb-... and replace YOUR_CHANNEL_ID. Response {\"ok\":false} is shown as an error.",
    endpoint_url: "https://slack.com/api/chat.postMessage",
    body_template: "{\n  \"channel\": \"YOUR_CHANNEL_ID\",\n  \"text\": \"{{text}}\"\n}",
    payload_key: "message",
    sender_id: "",
    include_timestamp: false,
    auth_header: "Authorization",
    extra_headers: ""
  },
  {
    id: "discord",
    name: "Discord Webhook",
    description: "Paste your Discord webhook URL. Body: {\"content\":\"...\"}; add ?wait=true to the URL for delivery confirmation.",
    endpoint_url: "",
    body_template: "{\n  \"content\": \"{{text}}\"\n}",
    payload_key: "message",
    sender_id: "",
    include_timestamp: false,
    auth_header: "Authorization",
    extra_headers: ""
  },
  {
    id: "telegram",
    name: "Telegram Bot",
    description: "Replace YOUR_BOT_TOKEN in the URL and YOUR_CHAT_ID in the body. The token is stored in the URL; HTTPS only.",
    endpoint_url: "https://api.telegram.org/botYOUR_BOT_TOKEN/sendMessage",
    body_template: "{\n  \"chat_id\": \"YOUR_CHAT_ID\",\n  \"text\": \"{{text}}\"\n}",
    payload_key: "message",
    sender_id: "",
    include_timestamp: false,
    auth_header: "Authorization",
    extra_headers: ""
  },
  {
    id: "openai_responses",
    name: "OpenAI Responses",
    description: "Set Auth Value to Bearer sk-... and replace YOUR_MODEL with a model available to your account.",
    endpoint_url: "https://api.openai.com/v1/responses",
    body_template: "{\n  \"model\": \"YOUR_MODEL\",\n  \"input\": \"{{text}}\"\n}",
    payload_key: "message",
    sender_id: "",
    include_timestamp: false,
    auth_header: "Authorization",
    extra_headers: ""
  },
  {
    id: "openai_chat",
    name: "OpenAI Chat Completions",
    description: "Set Auth Value to Bearer sk-... and replace YOUR_MODEL. OpenAI recommends Responses for new projects.",
    endpoint_url: "https://api.openai.com/v1/chat/completions",
    body_template: "{\n  \"model\": \"YOUR_MODEL\",\n  \"messages\": [\n    {\n      \"role\": \"user\",\n      \"content\": \"{{text}}\"\n    }\n  ]\n}",
    payload_key: "message",
    sender_id: "",
    include_timestamp: false,
    auth_header: "Authorization",
    extra_headers: ""
  },
  {
    id: "claude",
    name: "Claude Messages",
    description: "Set Auth Value to your Anthropic API key and replace YOUR_MODEL. The anthropic-version header is preset.",
    endpoint_url: "https://api.anthropic.com/v1/messages",
    body_template: "{\n  \"model\": \"YOUR_MODEL\",\n  \"max_tokens\": 1024,\n  \"messages\": [\n    {\n      \"role\": \"user\",\n      \"content\": \"{{text}}\"\n    }\n  ]\n}",
    payload_key: "message",
    sender_id: "",
    include_timestamp: false,
    auth_header: "x-api-key",
    extra_headers: "anthropic-version: 2023-06-01"
  },
  {
    id: "gemini",
    name: "Google Gemini",
    description: "Set Auth Value to your Google AI Studio API key and replace YOUR_MODEL in the URL.",
    endpoint_url: "https://generativelanguage.googleapis.com/v1beta/models/YOUR_MODEL:generateContent",
    body_template: "{\n  \"contents\": [\n    {\n      \"parts\": [\n        {\n          \"text\": \"{{text}}\"\n        }\n      ]\n    }\n  ]\n}",
    payload_key: "message",
    sender_id: "",
    include_timestamp: false,
    auth_header: "x-goog-api-key",
    extra_headers: ""
  }
]

/**
 * Returns a preset by id or null.
 *
 * @param {string} presetId - Stored preset id.
 * @returns {object|null}
 */
export function getPreset(presetId) {
  return PRESETS.find((preset) => preset.id === presetId) || null
}
