import {
  createWidget,
  widget,
  align,
  text_style,
  event,
  getAppWidgetSize,
  setAppWidgetSize
} from "@zos/ui"
import { push } from "@zos/router"

const COLOR = {
  BG: 0x10151f,
  BRAND: 0x2d7dff,
  WHITE: 0xffffff,
  MUTED: 0x9aa4b2
}

/**
 * Opens the main Voice Bridge page from the shortcut card.
 *
 * @returns {void}
 */
function openApp() {
  try {
    push({ url: "page/index" })
  } catch (error) {
    // The app still opens from the app list if the router is unavailable.
  }
}

/**
 * Makes a card widget tappable and returns it.
 *
 * @param {object} widgetInstance - Widget created by createWidget.
 * @returns {object}
 */
function clickable(widgetInstance) {
  try {
    widgetInstance.addEventListener(event.CLICK_UP, openApp)
  } catch (error) {
    // Ignore widgets that do not support click events.
  }
  return widgetInstance
}

AppWidget({
  build() {
    try {
      const fallbackSize = { w: 360, h: 200, margin: 0, radius: 32 }
      let size = fallbackSize
      try {
        size = getAppWidgetSize() || fallbackSize
      } catch (error) {
        size = fallbackSize
      }

      const w = size.w || fallbackSize.w
      const margin = size.margin || 0
      const radius = size.radius || fallbackSize.radius
      const defaultHeight = size.h || fallbackSize.h
      const cardH = Math.max(120, Math.round(defaultHeight * 0.65))

      try {
        setAppWidgetSize({ h: cardH })
      } catch (error) {
        // Keep the system height if this firmware ignores the size call.
      }

      const height = Math.min(cardH, defaultHeight)
      const add = (type, props) => clickable(createWidget(type, props))

      add(widget.FILL_RECT, {
        x: margin,
        y: 0,
        w,
        h: height,
        radius,
        color: COLOR.BG
      })

      const circleSize = Math.round(height * 0.58)
      const circleX = margin + Math.round(height * 0.14)
      const circleY = Math.round((height - circleSize) / 2)

      add(widget.FILL_RECT, {
        x: circleX,
        y: circleY,
        w: circleSize,
        h: circleSize,
        radius: Math.round(circleSize / 2),
        color: COLOR.BRAND
      })

      const micW = Math.round(circleSize * 0.22)
      const micH = Math.round(circleSize * 0.36)
      const micX = circleX + Math.round((circleSize - micW) / 2)
      const micY = circleY + Math.round(circleSize * 0.16)

      add(widget.FILL_RECT, {
        x: micX,
        y: micY,
        w: micW,
        h: micH,
        radius: Math.round(micW / 2),
        color: COLOR.WHITE
      })
      add(widget.FILL_RECT, {
        x: micX + Math.round(micW / 2) - Math.max(1, Math.round(circleSize * 0.025)),
        y: micY + micH - Math.round(circleSize * 0.02),
        w: Math.max(2, Math.round(circleSize * 0.05)),
        h: Math.round(circleSize * 0.12),
        radius: Math.max(1, Math.round(circleSize * 0.025)),
        color: COLOR.WHITE
      })
      add(widget.FILL_RECT, {
        x: micX - Math.round(circleSize * 0.06),
        y: micY + micH + Math.round(circleSize * 0.08),
        w: micW + Math.round(circleSize * 0.12),
        h: Math.max(2, Math.round(circleSize * 0.05)),
        radius: Math.max(1, Math.round(circleSize * 0.025)),
        color: COLOR.WHITE
      })

      const textX = circleX + circleSize + Math.round(height * 0.12)
      const textW = Math.max(40, margin + w - Math.round(height * 0.12) - textX)

      add(widget.TEXT, {
        x: textX,
        y: Math.round(height * 0.25),
        w: textW,
        h: Math.round(height * 0.28),
        text: "Voice Bridge",
        text_size: Math.round(height * 0.16),
        color: COLOR.WHITE,
        align_h: align.LEFT,
        align_v: align.CENTER_V,
        text_style: text_style.ELLIPSIS
      })

      add(widget.TEXT, {
        x: textX,
        y: Math.round(height * 0.53),
        w: textW,
        h: Math.round(height * 0.22),
        text: "Tap to dictate",
        text_size: Math.round(height * 0.12),
        color: COLOR.MUTED,
        align_h: align.LEFT,
        align_v: align.CENTER_V,
        text_style: text_style.ELLIPSIS
      })
    } catch (error) {
      // Leave an empty card rather than crashing the watch UI.
    }
  }
})
