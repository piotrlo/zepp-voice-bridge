import { BaseSideService, settingsLib } from "@zeppos/zml/base-side"
import {
  buildHeaders,
  buildRequestBody,
  getResponseBodyError,
  getResponseBodyText,
  getResponseStatus,
  isSuccessStatus,
  requiresHttps,
  validateEndpointUrl
} from "./shared.js"

const DEFAULT_CONFIG = {
  endpoint_url: "",
  auth_token: "",
  auth_header: "Authorization",
  extra_headers: "",
  body_template: "",
  payload_key: "message",
  sender_id: "",
  include_timestamp: false
}

const TEST_MESSAGE = "Voice Bridge test"
const HTTP_TEST_TIMEOUT_MS = 10000

/**
 * Trims whitespace from a settings value; empty after trim falls back to default.
 *
 * @param {string|undefined|null} value - Raw value from settingsLib.
 * @param {string} fallback - Default when value is missing or blank.
 * @returns {string}
 */
function trimSetting(value, fallback) {
  if (value == null) {
    return fallback
  }
  const trimmed = String(value).trim()
  return trimmed === "" ? fallback : trimmed
}

/**
 * Builds endpoint configuration from phone settings with fallback defaults.
 *
 * @returns {{endpoint_url: string, auth_token: string, auth_header: string, extra_headers: string, body_template: string, payload_key: string, sender_id: string, include_timestamp: boolean}}
 */
function getConfig() {
  const includeTimestampRaw = settingsLib.getItem("include_timestamp")

  return {
    endpoint_url: trimSetting(settingsLib.getItem("endpoint_url"), DEFAULT_CONFIG.endpoint_url),
    auth_token: trimSetting(settingsLib.getItem("auth_token"), DEFAULT_CONFIG.auth_token),
    auth_header: trimSetting(settingsLib.getItem("auth_header"), DEFAULT_CONFIG.auth_header),
    extra_headers: trimSetting(settingsLib.getItem("extra_headers"), DEFAULT_CONFIG.extra_headers),
    body_template: trimSetting(settingsLib.getItem("body_template"), DEFAULT_CONFIG.body_template),
    payload_key: trimSetting(settingsLib.getItem("payload_key"), DEFAULT_CONFIG.payload_key),
    sender_id: trimSetting(settingsLib.getItem("sender_id"), DEFAULT_CONFIG.sender_id),
    include_timestamp: includeTimestampRaw === "true" || includeTimestampRaw === true
  }
}

/**
 * Persists the latest test connection status for the settings UI.
 *
 * @param {string} message - Human-readable status line.
 * @returns {void}
 */
function setTestConnectionStatus(message) {
  settingsLib.setItem("test_connection_status", message)
}

AppSideService(
  BaseSideService({
    onInit() {},
    testConnectionInFlight: false,
    /**
     * Handles watch requests and returns current VoiceBridge configuration.
     *
     * @param {{method: string}} req - Request descriptor from watch page.
     * @param {(error: null|Error, payload: {result?: string, error?: string}) => void} res - Side-service response callback.
     * @returns {void}
     */
    onRequest(req, res) {
      if (req.method === "GET_CONFIG") {
        res(null, { result: JSON.stringify(getConfig()) })
        return
      }
      res(null, { error: "unknown method" })
    },
    /**
     * Reacts to settings changes, including test connection triggers from the settings page.
     *
     * @param {{key: string, newValue: unknown}} change - Settings storage change event.
     * @returns {void}
     */
    onSettingsChange({ key, newValue }) {
      if (
        key === "endpoint_url" ||
        key === "auth_token" ||
        key === "auth_header" ||
        key === "extra_headers" ||
        key === "body_template" ||
        key === "payload_key" ||
        key === "sender_id" ||
        key === "include_timestamp"
      ) {
        setTestConnectionStatus("")
      }
      if (key === "test_connection_trigger" && newValue) {
        this.runTestConnection()
      }
    },
    /**
     * Sends a sample POST payload to the configured endpoint and stores the result.
     *
     * @returns {Promise<void>}
     */
    async runTestConnection() {
      if (this.testConnectionInFlight) {
        setTestConnectionStatus("Test already running...")
        return
      }

      const config = getConfig()
      const endpoint = validateEndpointUrl(config.endpoint_url)

      if (!endpoint.url) {
        setTestConnectionStatus("Add an endpoint URL first.")
        return
      }

      if (!endpoint.isValid) {
        setTestConnectionStatus("Invalid endpoint URL.")
        return
      }

      if (endpoint.isInsecureHttp && requiresHttps(config)) {
        setTestConnectionStatus("Use HTTPS with auth or custom headers.")
        return
      }

      let requestHeaders
      let requestBody
      try {
        requestHeaders = buildHeaders(config)
        requestBody = buildRequestBody(TEST_MESSAGE, config)
      } catch (error) {
        const message = error && error.message ? error.message : "Invalid configuration"
        setTestConnectionStatus(`Test failed: ${message}`)
        return
      }

      this.testConnectionInFlight = true
      setTestConnectionStatus("Sending test...")

      try {
        const response = await this.fetch({
          url: endpoint.url,
          method: "POST",
          headers: requestHeaders,
          body: requestBody,
          timeout: HTTP_TEST_TIMEOUT_MS
        })

        const statusCode = getResponseStatus(response)
        const bodyError = getResponseBodyError(getResponseBodyText(response))

        if (!isSuccessStatus(statusCode)) {
          setTestConnectionStatus(
            bodyError
              ? `Test failed: HTTP ${statusCode} (${bodyError})`
              : `Test failed: HTTP ${statusCode}`
          )
          return
        }

        if (bodyError) {
          setTestConnectionStatus(`Test failed: HTTP ${statusCode} (${bodyError})`)
          return
        }

        setTestConnectionStatus(`Test OK: HTTP ${statusCode}`)
      } catch (error) {
        const statusCode = error && typeof error.status === "number" ? error.status : null
        if (statusCode) {
          const bodyError = getResponseBodyError(getResponseBodyText(error))
          setTestConnectionStatus(
            bodyError
              ? `Test failed: HTTP ${statusCode} (${bodyError})`
              : `Test failed: HTTP ${statusCode}`
          )
          return
        }
        setTestConnectionStatus("Test failed: no connection")
      } finally {
        this.testConnectionInFlight = false
      }
    },
    onRun() {},
    onDestroy() {}
  })
)
