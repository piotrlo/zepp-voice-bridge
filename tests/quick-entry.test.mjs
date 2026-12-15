import test from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync, statSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

test("app.json registers the widget and shortcut card modules", () => {
  const appJson = JSON.parse(readFileSync(path.join(rootDir, "app.json"), "utf8"))
  const moduleConfig = appJson.targets.gt.module

  assert.equal(appJson.app.version.name, "1.3.0")
  assert.equal(appJson.app.version.code, 4)

  const appWidget = moduleConfig["app-widget"].widgets[0]
  const secondaryWidget = moduleConfig["secondary-widget"].widgets[0]

  assert.equal(appWidget.path, "app-widget/index")
  assert.equal(appWidget.runtime.type, "js")
  assert.equal(appWidget.icon, "icon.png")

  assert.equal(secondaryWidget.path, "secondary-widget/index")
  assert.equal(secondaryWidget.runtime.type, "js")
  assert.equal(secondaryWidget.icon, "icon.png")
  assert.equal(secondaryWidget.preview, "preview.png")

  for (const relPath of [
    `${appWidget.path}.js`,
    `${secondaryWidget.path}.js`,
    "assets/gt.r/preview.png"
  ]) {
    const fullPath = path.join(rootDir, relPath)
    assert.equal(existsSync(fullPath), true, `${relPath} exists`)
    assert.ok(statSync(fullPath).size > 0, `${relPath} is not empty`)
  }
})

test("widget preview is a 480x480 PNG", () => {
  const png = readFileSync(path.join(rootDir, "assets/gt.r/preview.png"))
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a")
  assert.equal(png.readUInt32BE(16), 480)
  assert.equal(png.readUInt32BE(20), 480)
})

test("widget entry files route taps to the main page", () => {
  for (const relPath of ["secondary-widget/index.js", "app-widget/index.js"]) {
    const source = readFileSync(path.join(rootDir, relPath), "utf8")
    assert.match(source, /push\(\{\s*url:\s*"page\/index"\s*\}\)/)
    assert.match(source, /CLICK_UP/)
  }
})
