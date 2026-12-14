import test from "node:test"
import assert from "node:assert/strict"
import http from "node:http"

import {
  buildHeaders,
  buildRequestBody,
  getResponseBodyError,
  getResponseBodyText,
  getResponseStatus,
  isSuccessStatus
} from "../page/shared.js"
import { PRESETS } from "../settings/presets.js"

/**
 * Sends an HTTP POST to a local mock endpoint.
 *
 * @param {number} port - Local server port.
 * @param {string} pathName - Request path.
 * @param {Record<string, string>} headers - Request headers.
 * @param {string} body - JSON body.
 * @returns {Promise<{status: number, headers: object, body: string}>}
 */
function postToMock(port, pathName, headers, body) {
  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path: pathName,
        method: "POST",
        headers
      },
      (response) => {
        const chunks = []
        response.on("data", (chunk) => chunks.push(chunk))
        response.on("end", () => {
          resolve({
            status: response.statusCode,
            headers: response.headers,
            body: Buffer.concat(chunks).toString("utf8")
          })
        })
      }
    )
    request.on("error", reject)
    request.end(body)
  })
}

test("presets deliver expected requests to local mock endpoints", async (t) => {
  const received = []
  const server = http.createServer((request, response) => {
    const chunks = []
    request.on("data", (chunk) => chunks.push(chunk))
    request.on("end", () => {
      const body = Buffer.concat(chunks).toString("utf8")
      received.push({
        method: request.method,
        url: request.url,
        headers: request.headers,
        body
      })

      if (request.url === "/no-content") {
        response.writeHead(204)
        response.end()
        return
      }
      if (request.url === "/redirect") {
        response.writeHead(302, { Location: "/ok" })
        response.end()
        return
      }
      if (request.url === "/slack-fail") {
        response.writeHead(200, { "Content-Type": "application/json" })
        response.end('{"ok":false,"error":"invalid_auth"}')
        return
      }
      if (request.url === "/telegram-fail") {
        response.writeHead(401, { "Content-Type": "application/json" })
        response.end('{"ok":false,"description":"Unauthorized"}')
        return
      }

      response.writeHead(200, { "Content-Type": "application/json" })
      response.end('{"ok":true}')
    })
  })

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  t.after(() => new Promise((resolve) => server.close(resolve)))
  const port = server.address().port

  for (const preset of PRESETS) {
    const config = {
      auth_token: "test-secret",
      auth_header: preset.auth_header,
      extra_headers: preset.extra_headers,
      body_template: preset.body_template,
      payload_key: preset.payload_key,
      sender_id: preset.sender_id,
      include_timestamp: preset.include_timestamp
    }
    const headers = buildHeaders(config)
    const body = buildRequestBody("Buy milk", config, 1760000000)
    const pathName = `/preset-${preset.id}`

    await postToMock(port, pathName, headers, body)

    const last = received[received.length - 1]
    assert.equal(last.method, "POST")
    assert.equal(last.url, pathName)
    assert.equal(last.headers["content-type"], "application/json")
    assert.equal(last.body, body)

    const parsed = JSON.parse(last.body)
    if (preset.body_template) {
      assert.equal(JSON.stringify(parsed).includes("Buy milk"), true, preset.id)
    } else {
      assert.deepEqual(parsed, { message: "Buy milk" }, preset.id)
    }

    if (preset.id === "make") {
      assert.equal(last.headers["x-make-apikey"], "test-secret")
    }
    if (preset.id === "claude") {
      assert.equal(last.headers["x-api-key"], "test-secret")
      assert.equal(last.headers["anthropic-version"], "2023-06-01")
    }
    if (preset.id === "gemini") {
      assert.equal(last.headers["x-goog-api-key"], "test-secret")
    }
    if (preset.id === "slack_bot") {
      assert.equal(last.headers.authorization, "test-secret")
    }
  }

  const okResponse = await postToMock(port, "/ok", { "Content-Type": "application/json" }, "{}")
  assert.equal(isSuccessStatus(getResponseStatus(okResponse)), true)
  assert.equal(getResponseBodyError(getResponseBodyText(okResponse)), "")

  const noContentResponse = await postToMock(
    port,
    "/no-content",
    { "Content-Type": "application/json" },
    "{}"
  )
  assert.equal(noContentResponse.status, 204)
  assert.equal(isSuccessStatus(getResponseStatus(noContentResponse)), true)
  assert.equal(getResponseBodyError(getResponseBodyText(noContentResponse)), "")

  const redirectResponse = await postToMock(
    port,
    "/redirect",
    { "Content-Type": "application/json" },
    "{}"
  )
  assert.equal(redirectResponse.status, 302)
  assert.equal(isSuccessStatus(getResponseStatus(redirectResponse)), false)

  const slackFailResponse = await postToMock(
    port,
    "/slack-fail",
    { "Content-Type": "application/json" },
    "{}"
  )
  assert.equal(slackFailResponse.status, 200)
  assert.equal(isSuccessStatus(getResponseStatus(slackFailResponse)), true)
  assert.equal(
    getResponseBodyError(getResponseBodyText(slackFailResponse)),
    "invalid_auth"
  )

  const telegramFailResponse = await postToMock(
    port,
    "/telegram-fail",
    { "Content-Type": "application/json" },
    "{}"
  )
  assert.equal(telegramFailResponse.status, 401)
  assert.equal(isSuccessStatus(getResponseStatus(telegramFailResponse)), false)
  assert.equal(
    getResponseBodyError(getResponseBodyText(telegramFailResponse)),
    "Unauthorized"
  )
})
