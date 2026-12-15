# Quick entry points — Voice Bridge 1.3.0

Voice Bridge 1.3 adds two optional launchers so you do not have to open the app list or rely on a double-press shortcut.

## Widget (SecondaryWidget)

The widget is the full-screen page reached by swiping left from the watchface.

- Add it on the watch: **Settings → Preferences → Widget → Add** (wording varies by firmware/model).
- The widget shows a microphone graphic and **Tap to dictate**. Tapping anywhere on it opens the main Voice Bridge page, which loads settings and opens voice input.
- The widget uses the app's blue `#2d7dff` accent and dark `#10151f` background; the preview image is `assets/gt.r/preview.png` (480×480).
- Not every watch supports SecondaryWidget. Check the device list / watch settings; on unsupported models the widget simply will not be offered.

## Shortcut Card (AppWidget)

The shortcut card is a card on the negative screen reached by swiping right from the watchface.

- Add it on the watch: scroll to the bottom of the negative screen → settings icon → add **Voice Bridge** (wording varies by firmware/model).
- The card shows a small microphone circle, **Voice Bridge** and **Tap to dictate**. Tapping anywhere on the card opens the main page.
- Card height is reduced from the system default to a compact height while staying within the system limits.
- Availability depends on the watch/firmware and on whether shortcut cards support third-party cards.

## Hardware button shortcuts

These are system settings, not app code:

- On Amazfit Active 2 (Round/Square): **Settings → Preferences → Shortcut Buttons** lets you change the lower button action and the long-press action of the top button. Pick **Voice Bridge** there if available.
- Many other Amazfit watches have a configurable **Long Press Side Button** or quick-start app setting.
- The app list icon is always available as a fallback.

## What 1.3 does not do

- It cannot auto-start the Zepp OS dictation microphone. The system voice keyboard still needs one tap on its microphone button; `createKeyboard` has no auto-start option.
- It does not record audio itself or send audio to an external STT service.

## Testing checklist for 1.3.0

1. Install the 1.3.0 build on the watch and open the app from the app list — existing send flow still works.
2. Open settings in Zepp App: new layout renders, preset selection works, validation warnings show, and **Use simple JSON payload** reveals the simple fields when a template is active.
3. Add the Voice Bridge widget, swipe left from the watchface, tap it, and confirm the main page opens and voice input appears.
4. Add the Voice Bridge shortcut card on the negative screen, tap it, and confirm the main page opens.
5. Check that changing settings and running Test Connection still works after the widget/card pages were opened.
