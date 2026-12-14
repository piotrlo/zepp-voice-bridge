const PLACEHOLDER_PATTERN = /\{\{\s*([^{}]*?)\s*\}\}/g
const ALLOWED_PLACEHOLDERS = {
  text: true,
  sender: true,
  timestamp: true
}
const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/

/**
 * Escapes a value for insertion inside a JSON string literal.
 *
 * @param {unknown} value - Raw string content.
 * @returns {string}
 */
function escapeJsonStringContent(value) {
  return JSON.stringify(String(value == null ? "" : value)).slice(1, -1)
}

/**
 * Builds the simple flat JSON payload (legacy mode, used without a template).
 *
 * @param {string} text - Message text to send.
 * @param {{payload_key?: string, sender_id?: string, include_timestamp?: boolean}} config - Endpoint configuration.
 * @param {number} [nowSeconds] - Optional Unix timestamp for deterministic tests.
 * @returns {Record<string, string|number|boolean>}
 */
export function buildPayload(text, config = {}, nowSeconds) {
  const payloadKey = String(config.payload_key || "").trim() || "message"
  const requestBody = {
    [payloadKey]: text
  }

  if (config.sender_id) {
    requestBody.sender = config.sender_id
  }

  if (config.include_timestamp) {
    requestBody.timestamp =
      typeof nowSeconds === "number" ? nowSeconds : Math.floor(Date.now() / 1000)
  }

  return requestBody
}

/**
 * Replaces template placeholders. Text and sender are JSON-escaped string
 * contents (they must sit inside quotes); timestamp is digits (valid inside or
 * outside quotes).
 *
 * @param {string} template - User JSON template.
 * @param {string} text - Transcribed text.
 * @param {{sender_id?: string}} config - Endpoint configuration.
 * @param {number} [nowSeconds] - Optional Unix timestamp.
 * @returns {string}
 */
function renderJsonTemplate(template, text, config, nowSeconds) {
  const timestamp =
    typeof nowSeconds === "number" ? nowSeconds : Math.floor(Date.now() / 1000)
  const values = {
    text: escapeJsonStringContent(text),
    sender: escapeJsonStringContent(config.sender_id || ""),
    timestamp: String(timestamp)
  }

  let unknownKey = ""
  template.replace(PLACEHOLDER_PATTERN, (match, rawKey) => {
    const key = String(rawKey).trim().toLowerCase()
    if (!ALLOWED_PLACEHOLDERS[key] && !unknownKey) {
      unknownKey = String(rawKey).trim()
    }
    return match
  })
  if (unknownKey) {
    throw new Error(`Unknown placeholder {{${unknownKey}}}`)
  }

  const leftover = template.replace(PLACEHOLDER_PATTERN, "")
  if (leftover.includes("{{")) {
    throw new Error("Invalid placeholder in template")
  }

  return template.replace(PLACEHOLDER_PATTERN, (match, rawKey) => {
    const key = String(rawKey).trim().toLowerCase()
    return values[key]
  })
}

/**
 * Builds the final request body string. A non-empty body_template overrides the
 * simple payload fields; an empty template keeps the legacy flat JSON payload.
 *
 * Placeholders: {{text}}, {{sender}}, {{timestamp}}.
 *
 * @param {string} text - Message text to send.
 * @param {{payload_key?: string, sender_id?: string, include_timestamp?: boolean, body_template?: string}} config - Endpoint configuration.
 * @param {number} [nowSeconds] - Optional Unix timestamp for deterministic tests.
 * @returns {string}
 */
export function buildRequestBody(text, config = {}, nowSeconds) {
  const template = String(config.body_template || "").trim()
  if (!template) {
    return JSON.stringify(buildPayload(text, config, nowSeconds))
  }

  const rendered = renderJsonTemplate(template, text, config, nowSeconds)
  try {
    JSON.parse(rendered)
  } catch {
    throw new Error("Invalid JSON template")
  }
  return rendered
}

/**
 * Parses extra headers from "Name: Value" lines. Blank lines and # comments
 * are ignored. Content-Type is reserved because the body is always JSON.
 *
 * @param {string|undefined} raw - Raw extra_headers setting.
 * @returns {Record<string, string>}
 */
export function parseExtraHeaders(raw) {
  const headers = {}
  const lines = String(raw || "").split(/\r?\n/)

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line || line.startsWith("#")) {
      continue
    }

    const colonIndex = line.indexOf(":")
    if (colonIndex <= 0) {
      throw new Error("Invalid extra header (use Name: Value)")
    }

    const name = line.slice(0, colonIndex).trim()
    const value = line.slice(colonIndex + 1).trim()
    if (!HEADER_NAME_PATTERN.test(name)) {
      throw new Error(`Invalid header name: ${name}`)
    }
    if (/[\r\n\u0000]/.test(value)) {
      throw new Error("Invalid header value")
    }
    if (name.toLowerCase() === "content-type") {
      throw new Error("Content-Type is set automatically")
    }

    for (const existingName of Object.keys(headers)) {
      if (existingName.toLowerCase() === name.toLowerCase()) {
        delete headers[existingName]
      }
    }
    headers[name] = value
  }

  return headers
}

/**
 * Builds HTTP headers from configuration: JSON content type, optional extra
 * headers, and an auth header whose name defaults to Authorization.
 *
 * @param {{auth_header?: string, auth_token?: string, extra_headers?: string}} config - Endpoint configuration.
 * @returns {Record<string, string>}
 */
export function buildHeaders(config = {}) {
  const headers = { "Content-Type": "application/json" }

  const extras = parseExtraHeaders(config.extra_headers)
  for (const [name, value] of Object.entries(extras)) {
    headers[name] = value
  }

  const authToken = String(config.auth_token || "").trim()
  if (authToken) {
    const authHeaderName = String(config.auth_header || "").trim() || "Authorization"
    if (!HEADER_NAME_PATTERN.test(authHeaderName)) {
      throw new Error("Invalid auth header name")
    }
    if (authHeaderName.toLowerCase() === "content-type") {
      throw new Error("Auth header cannot be Content-Type")
    }
    for (const existingName of Object.keys(headers)) {
      if (existingName.toLowerCase() === authHeaderName.toLowerCase()) {
        delete headers[existingName]
      }
    }
    headers[authHeaderName] = authToken
  }

  return headers
}

/**
 * Returns true when the configuration carries secrets or custom headers that
 * must not be sent over plain HTTP.
 *
 * @param {{auth_token?: string, extra_headers?: string}} config - Endpoint configuration.
 * @returns {boolean}
 */
export function requiresHttps(config = {}) {
  return Boolean(
    String(config.auth_token || "").trim() || String(config.extra_headers || "").trim()
  )
}

/**
 * Validates headers and body configuration, returning an empty string when OK.
 *
 * @param {object} config - Endpoint configuration.
 * @returns {string}
 */
export function validateRequestConfig(config = {}) {
  try {
    buildHeaders(config)
  } catch (error) {
    return error && error.message ? error.message : "Invalid headers"
  }
  try {
    buildRequestBody("test", config)
  } catch (error) {
    return error && error.message ? error.message : "Invalid JSON template"
  }
  return ""
}

/**
 * Extracts host from URL authority, including optional credentials and ports.
 *
 * @param {string} authority - URL authority section after protocol.
 * @returns {string}
 */
function getAuthorityHost(authority) {
  const hostWithPort = String(authority || "").split("@").pop() || ""
  if (hostWithPort.startsWith("[")) {
    const closingBracketIndex = hostWithPort.indexOf("]")
    return closingBracketIndex > 1 ? hostWithPort.slice(1, closingBracketIndex) : ""
  }
  return hostWithPort.split(":")[0].trim()
}

/**
 * Validates endpoint URL syntax, protocol and host.
 *
 * @param {string} endpointUrl - Endpoint URL from settings.
 * @returns {{isValid: boolean, url: string, isInsecureHttp: boolean}}
 */
export function validateEndpointUrl(endpointUrl) {
  const url = String(endpointUrl || "").trim()
  const match = url.match(/^(https?):\/\/([^/?#\s]+)([/?#]|$)/i)
  if (!url || /\s/.test(url) || !match) {
    return {
      isValid: false,
      url,
      isInsecureHttp: false
    }
  }

  const protocol = match[1].toLowerCase()
  const host = getAuthorityHost(match[2])

  return {
    isValid: Boolean(host),
    url,
    isInsecureHttp: protocol === "http"
  }
}

/**
 * Returns HTTP status from a runtime response, assuming 200 when absent.
 *
 * @param {object} response - Runtime response object.
 * @returns {number}
 */
export function getResponseStatus(response) {
  return response && typeof response.status === "number" ? response.status : 200
}

/**
 * Returns true only for HTTP 2xx statuses.
 *
 * @param {number} statusCode - HTTP status code.
 * @returns {boolean}
 */
export function isSuccessStatus(statusCode) {
  return typeof statusCode === "number" && statusCode >= 200 && statusCode < 300
}

/**
 * Extracts the response body as text.
 *
 * @param {object} response - Runtime response object.
 * @returns {string}
 */
export function getResponseBodyText(response) {
  if (!response || response.body == null || response.body === "") {
    return ""
  }
  return typeof response.body === "string" ? response.body : JSON.stringify(response.body)
}

/**
 * Detects common HTTP-200 error bodies such as Slack/Telegram {"ok":false} and
 * {"success":false}. Returns a short server message or an empty string.
 *
 * @param {string} bodyText - Response body as text.
 * @returns {string}
 */
export function getResponseBodyError(bodyText) {
  if (!bodyText) {
    return ""
  }

  let parsed
  try {
    parsed = JSON.parse(bodyText)
  } catch {
    return ""
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return ""
  }

  if (parsed.ok !== false && parsed.success !== false) {
    return ""
  }

  if (typeof parsed.error === "string" && parsed.error) {
    return parsed.error
  }
  if (
    parsed.error &&
    typeof parsed.error === "object" &&
    typeof parsed.error.message === "string" &&
    parsed.error.message
  ) {
    return parsed.error.message
  }
  if (typeof parsed.description === "string" && parsed.description) {
    return parsed.description
  }
  if (typeof parsed.message === "string" && parsed.message) {
    return parsed.message
  }
  return "Endpoint reported failure"
}
