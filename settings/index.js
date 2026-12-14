import { buildHeaders, buildRequestBody, validateEndpointUrl } from "../page/shared.js"
import { PRESETS, getPreset } from "./presets.js"

/**
 * Shared section style for visual grouping in settings.
 */
const SECTION_STYLE = {
  marginBottom: "16px"
}

/**
 * Intro and section description text style.
 */
const HEADER_TEXT_STYLE = {
  fontSize: "13px",
  color: "#4b5563",
  lineHeight: "18px",
  marginBottom: "8px"
}

/**
 * Secondary helper text style for less prominent information.
 */
const FOOTER_TEXT_STYLE = {
  fontSize: "11px",
  color: "#9ca3af",
  lineHeight: "16px",
  marginTop: "4px"
}

/**
 * Warning style for insecure HTTP endpoint URLs and invalid configuration.
 */
const WARNING_STYLE = {
  fontSize: "12px",
  color: "#c2410c",
  lineHeight: "18px",
  marginTop: "8px",
  marginBottom: "4px"
}

/**
 * Text input label style for stronger hierarchy.
 */
const INPUT_LABEL_STYLE = {
  fontSize: "14px",
  fontWeight: "bold"
}

/**
 * Text input sublabel style for descriptions below fields.
 */
const INPUT_SUB_STYLE = {
  fontSize: "11px",
  color: "#9ca3af",
  lineHeight: "16px"
}

/**
 * Status text style for test connection results.
 */
const TEST_STATUS_STYLE = {
  fontSize: "12px",
  color: "#4b5563",
  lineHeight: "18px",
  marginTop: "8px"
}

/**
 * Returns true when the endpoint URL uses plain HTTP (not HTTPS).
 *
 * @param {string} url - Endpoint URL from settings storage.
 * @returns {boolean}
 */
function isInsecureHttpUrl(url) {
  return String(url || "")
    .trim()
    .toLowerCase()
    .startsWith("http://")
}

/**
 * Reads the current configuration from SettingsStorage for validation and warnings.
 *
 * @param {{getItem: (key: string) => unknown}} settingsStorage - Zepp settings storage.
 * @returns {object}
 */
function readStoredConfig(settingsStorage) {
  const includeTimestampRaw = settingsStorage.getItem("include_timestamp")
  return {
    endpoint_url: String(settingsStorage.getItem("endpoint_url") || "").trim(),
    auth_token: String(settingsStorage.getItem("auth_token") || "").trim(),
    auth_header: String(settingsStorage.getItem("auth_header") || "").trim(),
    extra_headers: String(settingsStorage.getItem("extra_headers") || ""),
    body_template: String(settingsStorage.getItem("body_template") || ""),
    payload_key: String(settingsStorage.getItem("payload_key") || "").trim(),
    sender_id: String(settingsStorage.getItem("sender_id") || "").trim(),
    include_timestamp: includeTimestampRaw === "true" || includeTimestampRaw === true
  }
}

/**
 * Returns header validation error text, or an empty string.
 *
 * @param {object} config - Current configuration.
 * @returns {string}
 */
function getHeadersError(config) {
  try {
    buildHeaders(config)
    return ""
  } catch (error) {
    return error && error.message ? error.message : "Invalid headers"
  }
}

/**
 * Returns JSON template validation error text, or an empty string.
 *
 * @param {object} config - Current configuration.
 * @returns {string}
 */
function getTemplateError(config) {
  try {
    buildRequestBody("test", config)
    return ""
  } catch (error) {
    return error && error.message ? error.message : "Invalid JSON template"
  }
}

/**
 * Returns true when a template is empty or uses the {{text}} placeholder.
 *
 * @param {string} template - Raw body template.
 * @returns {boolean}
 */
function templateUsesTextPlaceholder(template) {
  const trimmed = String(template || "").trim()
  return !trimmed || /\{\{\s*text\s*\}\}/i.test(trimmed)
}

/**
 * Returns true when auth or extra headers need HTTPS.
 *
 * @param {object} config - Current configuration.
 * @returns {boolean}
 */
function hasSecretHeaders(config) {
  return Boolean(String(config.auth_token || "").trim() || String(config.extra_headers || "").trim())
}

/**
 * Clears stale test connection status after configuration changes.
 *
 * @param {{setItem: (key: string, value: unknown) => void}} settingsStorage - Zepp settings storage.
 * @returns {void}
 */
function clearTestConnectionStatus(settingsStorage) {
  settingsStorage.setItem("test_connection_status", "")
}

/**
 * Applies a platform preset to SettingsStorage. Auth Value is cleared so a
 * secret from the previous endpoint is never sent to a new destination.
 *
 * @param {{setItem: (key: string, value: unknown) => void}} settingsStorage - Zepp settings storage.
 * @param {string} presetId - Selected preset id or "custom".
 * @returns {void}
 */
function applyPreset(settingsStorage, presetId) {
  const preset = getPreset(presetId)
  if (!preset) {
    settingsStorage.setItem("preset_id", presetId)
    return
  }

  settingsStorage.setItem("endpoint_url", preset.endpoint_url)
  settingsStorage.setItem("body_template", preset.body_template)
  settingsStorage.setItem("payload_key", preset.payload_key)
  settingsStorage.setItem("sender_id", preset.sender_id)
  settingsStorage.setItem("include_timestamp", Boolean(preset.include_timestamp))
  settingsStorage.setItem("auth_header", preset.auth_header)
  settingsStorage.setItem("auth_token", "")
  settingsStorage.setItem("extra_headers", preset.extra_headers)
  settingsStorage.setItem("preset_id", presetId)
  clearTestConnectionStatus(settingsStorage)
}

/**
 * Renders application settings for Voice Bridge.
 *
 * @returns {void}
 */
AppSettingsPage({
  build(props) {
    const config = readStoredConfig(props.settingsStorage)
    const endpointUrl = config.endpoint_url
    const endpointCheck = validateEndpointUrl(endpointUrl)
    const showHttpWarning = isInsecureHttpUrl(endpointUrl)
    const showSecretsHttpWarning = showHttpWarning && hasSecretHeaders(config)
    const endpointError = endpointUrl && !endpointCheck.isValid ? "Invalid endpoint URL." : ""
    const headersError = getHeadersError(config)
    const templateError = getTemplateError(config)
    const showMissingTextNote =
      !templateError && !templateUsesTextPlaceholder(config.body_template)
    const selectedPresetId = String(props.settingsStorage.getItem("preset_id") || "custom")
    const selectedPreset = getPreset(selectedPresetId)
    const testStatus = String(props.settingsStorage.getItem("test_connection_status") || "").trim()

    return Section({}, [
      Section(
        {
          title: "⚡ Preset",
          style: SECTION_STYLE
        },
        [
          Text(
            {
              paragraph: true,
              style: HEADER_TEXT_STYLE
            },
            "Fill endpoint, headers and body for a platform. Presets clear Auth Value so re-enter your secret after choosing."
          ),
          Select({
            label: "Quick setup",
            title: "Choose preset",
            value: selectedPresetId,
            options: [
              { name: "Custom / manual", value: "custom" },
              ...PRESETS.map((preset) => ({ name: preset.name, value: preset.id }))
            ],
            onChange(value) {
              applyPreset(props.settingsStorage, String(value || "custom"))
            }
          }),
          ...(selectedPreset
            ? [
                Text(
                  {
                    paragraph: true,
                    style: HEADER_TEXT_STYLE
                  },
                  selectedPreset.description
                )
              ]
            : [])
        ]
      ),
      Section(
        {
          title: "📍 Endpoint",
          style: SECTION_STYLE
        },
        [
          Text(
            {
              paragraph: true,
              style: HEADER_TEXT_STYLE
            },
            "Where to send your voice transcript."
          ),
          TextInput({
            label: "Endpoint URL",
            settingsKey: "endpoint_url",
            placeholder: "https://example.com/webhook",
            sublabel: "HTTPS required in production",
            labelStyle: INPUT_LABEL_STYLE,
            subStyle: INPUT_SUB_STYLE,
            onChange() {
              clearTestConnectionStatus(props.settingsStorage)
            }
          }),
          ...(showHttpWarning
            ? [
                Text(
                  {
                    paragraph: true,
                    style: WARNING_STYLE
                  },
                  "⚠️ HTTP is not encrypted"
                )
              ]
            : []),
          ...(showSecretsHttpWarning
            ? [
                Text(
                  {
                    paragraph: true,
                    style: WARNING_STYLE
                  },
                  "⚠️ Plain HTTP cannot send auth or custom headers"
                )
              ]
            : []),
          ...(endpointError
            ? [
                Text(
                  {
                    paragraph: true,
                    style: WARNING_STYLE
                  },
                  `⚠️ ${endpointError}`
                )
              ]
            : []),
          TextInput({
            label: "Auth Header Name",
            settingsKey: "auth_header",
            placeholder: "Authorization",
            sublabel: "Header that carries Auth Value (default Authorization)",
            labelStyle: INPUT_LABEL_STYLE,
            subStyle: INPUT_SUB_STYLE,
            onChange() {
              clearTestConnectionStatus(props.settingsStorage)
            }
          }),
          TextInput({
            label: "Auth Value",
            settingsKey: "auth_token",
            placeholder: "Bearer your-token or raw API key",
            sublabel: "Full header value (e.g. Bearer sk-... or x-api-key value). HTTPS only",
            labelStyle: INPUT_LABEL_STYLE,
            subStyle: INPUT_SUB_STYLE,
            onChange() {
              clearTestConnectionStatus(props.settingsStorage)
            }
          }),
          TextInput({
            label: "Extra Headers",
            settingsKey: "extra_headers",
            multiline: true,
            rows: 3,
            placeholder: "anthropic-version: 2023-06-01",
            sublabel: "Optional. One Name: Value per line. Blank lines and # comments ignored. HTTPS only",
            labelStyle: INPUT_LABEL_STYLE,
            subStyle: INPUT_SUB_STYLE,
            onChange() {
              clearTestConnectionStatus(props.settingsStorage)
            }
          }),
          ...(headersError
            ? [
                Text(
                  {
                    paragraph: true,
                    style: WARNING_STYLE
                  },
                  `⚠️ ${headersError}`
                )
              ]
            : [])
        ]
      ),
      Section(
        {
          title: "📦 Payload",
          style: SECTION_STYLE
        },
        [
          Text(
            {
              paragraph: true,
              style: HEADER_TEXT_STYLE
            },
            "Customize the JSON body sent to your endpoint."
          ),
          TextInput({
            label: "JSON Template",
            settingsKey: "body_template",
            multiline: true,
            rows: 5,
            placeholder: "{\"message\":\"{{text}}\"}",
            sublabel: "Optional. Overrides simple fields below when non-empty",
            labelStyle: INPUT_LABEL_STYLE,
            subStyle: INPUT_SUB_STYLE,
            onChange() {
              clearTestConnectionStatus(props.settingsStorage)
            }
          }),
          ...(templateError
            ? [
                Text(
                  {
                    paragraph: true,
                    style: WARNING_STYLE
                  },
                  `⚠️ ${templateError}`
                )
              ]
            : []),
          ...(showMissingTextNote
            ? [
                Text(
                  {
                    paragraph: true,
                    style: WARNING_STYLE
                  },
                  "⚠️ Template does not use {{text}}"
                )
              ]
            : []),
          Text(
            {
              paragraph: true,
              style: FOOTER_TEXT_STYLE
            },
            "Placeholders: {{text}}, {{sender}}, {{timestamp}}. Wrap text/sender in quotes; timestamp is Unix seconds."
          ),
          Text(
            {
              paragraph: true,
              style: HEADER_TEXT_STYLE
            },
            "Simple payload (used when JSON Template is empty):"
          ),
          TextInput({
            label: "JSON Key",
            settingsKey: "payload_key",
            placeholder: "message",
            sublabel: "Field name for the transcribed text",
            labelStyle: INPUT_LABEL_STYLE,
            subStyle: INPUT_SUB_STYLE,
            onChange() {
              clearTestConnectionStatus(props.settingsStorage)
            }
          }),
          TextInput({
            label: "Sender ID",
            settingsKey: "sender_id",
            placeholder: "watch-user",
            sublabel: "Optional label identifying the sender; also fills {{sender}}",
            labelStyle: INPUT_LABEL_STYLE,
            subStyle: INPUT_SUB_STYLE,
            onChange() {
              clearTestConnectionStatus(props.settingsStorage)
            }
          }),
          Toggle({
            label: "Include Timestamp",
            settingsKey: "include_timestamp"
          }),
          Text(
            {
              paragraph: true,
              style: FOOTER_TEXT_STYLE
            },
            "Adds Unix timestamp (seconds) to simple payloads. {{timestamp}} always resolves in templates."
          )
        ]
      ),
      Section(
        {
          title: "🧪 Test Connection",
          style: SECTION_STYLE
        },
        [
          Text(
            {
              paragraph: true,
              style: HEADER_TEXT_STYLE
            },
            "Send a real test POST from the phone. On Slack, Telegram or AI APIs this posts a message or may cost a request."
          ),
          Button({
            label: "Send Test POST",
            style: {
              fontSize: "14px",
              borderRadius: "8px",
              background: "#2d7dff",
              color: "#ffffff"
            },
            onClick() {
              props.settingsStorage.setItem("test_connection_status", "Sending test...")
              props.settingsStorage.setItem("test_connection_trigger", String(Date.now()))
            }
          }),
          ...(testStatus
            ? [
                Text(
                  {
                    paragraph: true,
                    style: TEST_STATUS_STYLE
                  },
                  testStatus
                )
              ]
            : []),
          Text(
            {
              paragraph: true,
              style: FOOTER_TEXT_STYLE
            },
            "Reopen Voice Bridge on the watch after saving settings."
          )
        ]
      )
    ])
  }
})
