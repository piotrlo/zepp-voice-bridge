import { createWidget, widget, align, text_style, event } from "@zos/ui"
import { push } from "@zos/router"
import { px } from "@zos/utils"

const COLOR = {
  BG: 0x10151f,
  BRAND: 0x2d7dff,
  WHITE: 0xffffff,
  MUTED: 0x9aa4b2
}

/**
 * Opens the main Voice Bridge page. Any tap on the widget is forwarded here.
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
 * Makes a widget tappable and returns it.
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

SecondaryWidget({
  build() {
    try {
      const add = (type, props) => clickable(createWidget(type, props))

      add(widget.FILL_RECT, {
        x: 0,
        y: 0,
        w: px(336),
        h: px(336),
        color: COLOR.BG
      })

      add(widget.TEXT, {
        x: px(60),
        y: px(64),
        w: px(216),
        h: px(28),
        text: "VOICE BRIDGE",
        text_size: px(16),
        color: COLOR.MUTED,
        align_h: align.CENTER_H,
        align_v: align.CENTER_V,
        text_style: text_style.NONE
      })

      add(widget.FILL_RECT, {
        x: px(103),
        y: px(102),
        w: px(130),
        h: px(130),
        radius: px(65),
        color: COLOR.BRAND
      })

      // Microphone glyph drawn with simple shapes so no extra assets are needed.
      add(widget.FILL_RECT, {
        x: px(151),
        y: px(127),
        w: px(34),
        h: px(58),
        radius: px(17),
        color: COLOR.WHITE
      })
      add(widget.FILL_RECT, {
        x: px(164),
        y: px(186),
        w: px(8),
        h: px(20),
        radius: px(4),
        color: COLOR.WHITE
      })
      add(widget.FILL_RECT, {
        x: px(145),
        y: px(204),
        w: px(46),
        h: px(8),
        radius: px(4),
        color: COLOR.WHITE
      })

      add(widget.TEXT, {
        x: px(36),
        y: px(250),
        w: px(264),
        h: px(34),
        text: "Tap to dictate",
        text_size: px(24),
        color: COLOR.WHITE,
        align_h: align.CENTER_H,
        align_v: align.CENTER_V,
        text_style: text_style.NONE
      })

      add(widget.TEXT, {
        x: px(50),
        y: px(286),
        w: px(236),
        h: px(24),
        text: "Voice Bridge",
        text_size: px(16),
        color: COLOR.MUTED,
        align_h: align.CENTER_H,
        align_v: align.CENTER_V,
        text_style: text_style.NONE
      })
    } catch (error) {
      // Leave an empty widget rather than crashing the watch UI.
    }
  }
})
