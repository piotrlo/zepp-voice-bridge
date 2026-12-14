import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

import {
  buildHeaders,
  buildPayload,
  buildRequestBody,
  getResponseBodyError,
  getResponseBodyText,
  getResponseStatus,
  isSuccessStatus,
  parseExtraHeaders,
  requiresHttps,
  validateEndpointUrl,
  validateRequestConfig
} from "../page/shared.js"
import { PRESETS, getPreset } from "../settings/presets.js"

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

test("page and app-side shared modules stay identical", () => {
  const pageShared = readFileSync(path.join(rootDir, "page/shared.js"), "utf8")
  const sideShared = readFileSync(path.join(rootDir, "app-side/shared.js"), "utf8")
  assert.equal(pageShared, sideShared)
})

test("buildPayload keeps legacy flat payload behavior", () => {
  assert.deepEqual(buildPayload("Buy milk", {}), { message: "Buy milk" })
  assert.deepEqual(buildPayload("Buy milk", { payload_key: "text" }), { text: "Buy milk" })
  assert.deepEqual(
    buildPayload("Buy milk", {
      payload_key: "text",
      sender_id: "watch-user",
      include_timestamp: true
    }, 1760000000),
    { text: "Buy milk", sender: "watch-user", timestamp: 1760000000 }
  )
  assert.deepEqual(
    buildPayload("Buy milk", {
      payload_key: "  ",
      sender_id: "",
      include_timestamp: false
    }),
    { message: "Buy milk" }
  )
  assert.deepEqual(
    buildRequestBody("Buy milk", { payload_key: "text", include_timestamp: true }, 1760000000),
    JSON.stringify({ text: "Buy milk", timestamp: 1760000000 })
  )
})

test("JSON template escapes text and sender and resolves timestamp", () => {
  const text = 'He said "hi" \\ path\nnext line\tąę'
  const template = '{"q":"{{text}}","s":"{{sender}}","t":{{timestamp}},"nested":{"ok":true}}'
  const config = { body_template: template, sender_id: 'watch "user"' }
  const body = buildRequestBody(text, config, 1760000000)

  assert.deepEqual(JSON.parse(body), {
    q: text,
    s: 'watch "user"',
    t: 1760000000,
    nested: { ok: true }
  })

  const quotedTimestamp = buildRequestBody("x", { body_template: '{"t":"{{timestamp}}"}' }, 1760000000)
  assert.deepEqual(JSON.parse(quotedTimestamp), { t: "1760000000" })

  const bracesInText = buildRequestBody("{{not a placeholder}}", {
    body_template: '{"text":"{{text}}"}'
  })
  assert.deepEqual(JSON.parse(bracesInText), { text: "{{not a placeholder}}" })
})

test("JSON template rejects invalid JSON and bad placeholders", () => {
  assert.throws(() => buildRequestBody("x", { body_template: "{bad" }), /Invalid JSON template/)
  assert.throws(
    () => buildRequestBody("x", { body_template: '{"text":"{{nope}}"}' }),
    /Unknown placeholder \{\{nope\}\}/
  )
  assert.throws(
    () => buildRequestBody("x", { body_template: '{"text":"{{text}"}' }),
    /Invalid placeholder in template/
  )
  assert.throws(
    () => buildRequestBody("Buy milk", { body_template: '{"text":{{text}}}' }),
    /Invalid JSON template/
  )
})

test("buildHeaders supports auth header name and extra headers", () => {
  assert.deepEqual(buildHeaders({}), { "Content-Type": "application/json" })
  assert.deepEqual(buildHeaders({ auth_token: "Bearer abc" }), {
    "Content-Type": "application/json",
    Authorization: "Bearer abc"
  })
  assert.deepEqual(buildHeaders({ auth_header: "x-api-key", auth_token: "secret" }), {
    "Content-Type": "application/json",
    "x-api-key": "secret"
  })
  assert.deepEqual(
    buildHeaders({
      extra_headers: "X-One: a:b\n# comment\n\nX-Two: 2",
      auth_token: "Bearer new"
    }),
    {
      "Content-Type": "application/json",
      "X-One": "a:b",
      "X-Two": "2",
      Authorization: "Bearer new"
    }
  )
  assert.deepEqual(
    buildHeaders({
      extra_headers: "anthropic-version: 2023-06-01",
      auth_header: "x-api-key",
      auth_token: "key"
    }),
    {
      "Content-Type": "application/json",
      "anthropic-version": "2023-06-01",
      "x-api-key": "key"
    }
  )
  assert.deepEqual(
    buildHeaders({ extra_headers: "authorization: old", auth_token: "Bearer new" }),
    {
      "Content-Type": "application/json",
      Authorization: "Bearer new"
    }
  )
})

test("header validation rejects malformed or reserved headers without leaking values", () => {
  assert.deepEqual(parseExtraHeaders("X-Test:  value with spaces  "), { "X-Test": "value with spaces" })
  assert.throws(() => parseExtraHeaders("Missing colon secret-value"), (error) => {
    assert.match(error.message, /Invalid extra header/)
    assert.doesNotMatch(error.message, /secret-value/)
    return true
  })
  assert.throws(() => parseExtraHeaders("Bad Name: value"), /Invalid header name/)
  assert.throws(() => parseExtraHeaders("Content-Type: text/plain"), /Content-Type is set automatically/)
  assert.throws(() => buildHeaders({ auth_header: "Bad Name", auth_token: "x" }), /Invalid auth header name/)
  assert.throws(
    () => buildHeaders({ auth_header: "Content-Type", auth_token: "x" }),
    /Auth header cannot be Content-Type/
  )
})

test("requiresHttps flags auth tokens and custom headers", () => {
  assert.equal(requiresHttps({}), false)
  assert.equal(requiresHttps({ auth_token: "   " }), false)
  assert.equal(requiresHttps({ auth_token: "Bearer x" }), true)
  assert.equal(requiresHttps({ extra_headers: "anthropic-version: 2023-06-01" }), true)
})

test("validateRequestConfig reports first configuration problem", () => {
  assert.equal(validateRequestConfig({}), "")
  assert.match(validateRequestConfig({ extra_headers: "Broken" }), /Invalid extra header/)
  assert.match(validateRequestConfig({ body_template: "{bad" }), /Invalid JSON template/)
  assert.match(validateRequestConfig({ body_template: '{"x":"{{wat}}"}' }), /Unknown placeholder/)
})

test("validateEndpointUrl accepts http/https and rejects malformed URLs", () => {
  assert.deepEqual(validateEndpointUrl("https://example.com/webhook?x=1"), {
    isValid: true,
    url: "https://example.com/webhook?x=1",
    isInsecureHttp: false
  })
  assert.deepEqual(validateEndpointUrl("http://example.com/hook"), {
    isValid: true,
    url: "http://example.com/hook",
    isInsecureHttp: true
  })
  assert.equal(validateEndpointUrl("https://[::1]:8443/x").isValid, true)
  assert.equal(validateEndpointUrl("https://example.com/a b").isValid, false)
  assert.equal(validateEndpointUrl("ftp://example.com/x").isValid, false)
  assert.equal(validateEndpointUrl("").isValid, false)
})

test("response helpers handle 2xx, 3xx and HTTP-200 error bodies", () => {
  assert.equal(getResponseStatus({}), 200)
  assert.equal(getResponseStatus({ status: 204 }), 204)
  assert.equal(isSuccessStatus(200), true)
  assert.equal(isSuccessStatus(204), true)
  assert.equal(isSuccessStatus(299), true)
  assert.equal(isSuccessStatus(300), false)
  assert.equal(isSuccessStatus(302), false)
  assert.equal(isSuccessStatus(401), false)
  assert.equal(isSuccessStatus(500), false)

  assert.equal(getResponseBodyText({ body: '{"ok":true}' }), '{"ok":true}')
  assert.equal(getResponseBodyText({ body: { ok: true } }), '{"ok":true}')
  assert.equal(getResponseBodyText({}), "")

  assert.equal(getResponseBodyError('{"ok":false,"error":"invalid_auth"}'), "invalid_auth")
  assert.equal(
    getResponseBodyError('{"ok":false,"description":"Bad Request: chat not found"}'),
    "Bad Request: chat not found"
  )
  assert.equal(getResponseBodyError('{"success":false,"message":"nope"}'), "nope")
  assert.equal(getResponseBodyError('{"ok":true}'), "")
  assert.equal(getResponseBodyError('{"result":{"ok":false}}'), "")
  assert.equal(getResponseBodyError("plain text"), "")
  assert.equal(getResponseBodyError("[1,2]"), "")
  assert.equal(getResponseBodyError(""), "")
})

test("presets are valid and use HTTPS endpoints", () => {
  assert.equal(PRESETS.length >= 10, true)
  assert.equal(new Set(PRESETS.map((preset) => preset.id)).size, PRESETS.length)
  assert.equal(getPreset("nope"), null)

  for (const preset of PRESETS) {
    assert.equal(typeof preset.name, "string")
    assert.equal(typeof preset.description, "string")
    if (preset.endpoint_url) {
      const endpoint = validateEndpointUrl(preset.endpoint_url)
      assert.equal(endpoint.isValid, true, `${preset.id} endpoint valid`)
      assert.equal(endpoint.isInsecureHttp, false, `${preset.id} uses HTTPS`)
    }

    const config = {
      endpoint_url: preset.endpoint_url,
      auth_token: "test-secret",
      auth_header: preset.auth_header,
      extra_headers: preset.extra_headers,
      body_template: preset.body_template,
      payload_key: preset.payload_key,
      sender_id: preset.sender_id,
      include_timestamp: preset.include_timestamp
    }
    assert.equal(validateRequestConfig(config), "", `${preset.id} config valid`)

    const body = buildRequestBody("Buy milk", config, 1760000000)
    const parsed = JSON.parse(body)
    if (preset.body_template) {
      assert.ok(preset.body_template.includes("{{text}}"), `${preset.id} uses text placeholder`)
      assert.equal(JSON.stringify(parsed).includes("Buy milk"), true)
    } else {
      assert.equal(parsed.message, "Buy milk")
    }
  }
})

test("provider presets produce the documented request shapes", () => {
  const buildPresetConfig = (id) => {
    const preset = getPreset(id)
    return {
      auth_token: "test-secret",
      auth_header: preset.auth_header,
      extra_headers: preset.extra_headers,
      body_template: preset.body_template,
      payload_key: preset.payload_key,
      sender_id: preset.sender_id,
      include_timestamp: preset.include_timestamp
    }
  }

  const slack = JSON.parse(buildRequestBody("Hello", buildPresetConfig("slack_webhook")))
  assert.deepEqual(slack, { text: "Hello" })

  const discord = JSON.parse(buildRequestBody("Hello", buildPresetConfig("discord")))
  assert.deepEqual(discord, { content: "Hello" })

  const telegram = JSON.parse(buildRequestBody("Hello", buildPresetConfig("telegram")))
  assert.deepEqual(telegram, { chat_id: "YOUR_CHAT_ID", text: "Hello" })

  const openai = JSON.parse(buildRequestBody("Hello", buildPresetConfig("openai_responses")))
  assert.deepEqual(openai, { model: "YOUR_MODEL", input: "Hello" })

  const openaiChat = JSON.parse(buildRequestBody("Hello", buildPresetConfig("openai_chat")))
  assert.deepEqual(openaiChat, {
    model: "YOUR_MODEL",
    messages: [{ role: "user", content: "Hello" }]
  })

  const claudeConfig = buildPresetConfig("claude")
  const claude = JSON.parse(buildRequestBody("Hello", claudeConfig))
  assert.deepEqual(claude, {
    model: "YOUR_MODEL",
    max_tokens: 1024,
    messages: [{ role: "user", content: "Hello" }]
  })
  assert.deepEqual(buildHeaders(claudeConfig), {
    "Content-Type": "application/json",
    "anthropic-version": "2023-06-01",
    "x-api-key": "test-secret"
  })

  const geminiConfig = buildPresetConfig("gemini")
  const gemini = JSON.parse(buildRequestBody("Hello", geminiConfig))
  assert.deepEqual(gemini, {
    contents: [{ parts: [{ text: "Hello" }] }]
  })
  assert.equal(buildHeaders(geminiConfig)["x-goog-api-key"], "test-secret")

  const slackBotConfig = buildPresetConfig("slack_bot")
  const slackBot = JSON.parse(buildRequestBody("Hello", slackBotConfig))
  assert.deepEqual(slackBot, { channel: "YOUR_CHANNEL_ID", text: "Hello" })

  const makeConfig = buildPresetConfig("make")
  assert.equal(buildHeaders(makeConfig)["x-make-apikey"], "test-secret")
})
