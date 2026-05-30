/**
 * Builds JSON payload for test requests.
 *
 * @param {string} text - Message text to send.
 * @param {{payload_key?: string, sender_id?: string, include_timestamp?: boolean}} config - Endpoint configuration.
 * @returns {Record<string, string|number|boolean>}
 */
export function buildPayload(text, config) {
  const payloadKey = config.payload_key || "message"
  const requestBody = {
    [payloadKey]: text
  }

  if (config.sender_id) {
    requestBody.sender = config.sender_id
  }

  if (config.include_timestamp) {
    requestBody.timestamp = Math.floor(Date.now() / 1000)
  }

  return requestBody
}

/**
 * Builds HTTP headers from configuration.
 *
 * @param {{auth_token?: string}} config - Endpoint configuration.
 * @returns {Record<string, string>}
 */
export function buildHeaders(config) {
  const headers = { "Content-Type": "application/json" }
  if (config.auth_token) {
    headers.Authorization = config.auth_token
  }
  return headers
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
