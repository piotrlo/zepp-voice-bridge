# Voice replies on the watch — feasibility

Checked 2026-12-10 against the official Zepp OS reference (`docs.zepp.com`), for
Amazfit Active 2 NFC, API level 4.0. Sources at the bottom.

**Verdict: possible, on a documented path.** The watch can play spoken replies from
its own speaker. The limits are architectural, not hardware.

## What is settled

| Question | Answer | Source |
|---|---|---|
| Is there a media player? | Yes, `@zos/media` `create(id.PLAYER)`: `setSource`, `prepare`, `start`, `pause`, `resume`, `stop`, `setVolume`. API 3.0, no permission. MP3 and Opus. | [Player](https://docs.zepp.com/docs/reference/device-app-api/newAPI/media/Player/) |
| Does it have a speaker? | Yes — `Mic: Support`, `Speaker: Support` on the Active 2 spec sheet; Zepp Flow already speaks through it. | [Amazfit Active](https://www.amazfit.com/products/amazfit-active) |
| Can a third-party app read incoming phone notifications? | **No.** `@zos/notification` is write-only: `notify`, `cancel`, `getAllNotifications` (own notifications only). | [notify](https://docs.zepp.com/docs/reference/device-app-api/newAPI/notification/notify/) |
| Can the phone push data to the app? | Yes — `@zos/ble` `createConnect` / `send`, or the `MessageBuilder` pattern over Side Service `messaging.peerSocket`. Binary only. | [bluetooth-communication](https://docs.zepp.com/docs/guides/best-practice/bluetooth-communication/) |
| Can the device download a file itself? | **No documented way.** No downloader module. `fetch` exists only in the Side Service (phone). | [side-service fetch](https://docs.zepp.com/docs/reference/side-service-api/fetch/) |
| Can the device write binary locally? | Yes — `@zos/fs` `writeFileSync({ path, data: ArrayBuffer })`, `openSync` + `writeSync`. API 2.0. | [fs](https://docs.zepp.com/docs/reference/device-app-api/newAPI/fs/) |
| Is there a base64 helper? | **No.** `@zos/utils` has only `bufferToString` / `stringToBuffer` (API 4.0). Base64 must be decoded by hand. | [utils](https://docs.zepp.com/docs/reference/device-app-api/newAPI/utils/) |

## The path the platform intends

Zepp OS 3.0 release notes describe exactly this use case: *"download the audio file
and transfer it to your watch […] for music playback"*
([new-features-30](https://docs.zepp.com/docs/guides/version-info/new-features-30/)).
The chain is:

1. **Side Service** (phone, `app-side/`) does `fetch()` on the reply URL, gets the MP3.
2. **`@zos/transfer-file`** moves it: `new TransferFile().getInbox()`, listen for
   `NEWFILE`, then `getNextFile()` → `FileObject.filePath` with
   `readyState === 'transferred'`
   ([transfer-file](https://docs.zepp.com/docs/reference/device-app-api/newAPI/transfer-file/)).
3. **`@zos/media`** plays `data://<path>`.

No base64, no manual fs write — TransferFile handles the bytes. That removes the one
risk I flagged earlier.

### The phone is a pipe, not a synthesiser

Worth writing down because it is an easy wrong turn: **the phone never generates the
voice.** On-device TTS (Android `TextToSpeech`, iOS `AVSpeechSynthesizer`) exists and is
serviceable, but it sounds like a navigation prompt and it would be a second, worse voice
in a product whose whole point is that the narrator is good.

The audio is synthesised wherever the agent runs — Cartesia on the Mac, in our case — and
the phone only downloads and forwards a file. The reply quality is therefore decided by
the endpoint, exactly like the request side. Same principle both ways: the watch is a
sensor and a speaker, the phone is a cable, and the intelligence lives where you put it.

## Consequences for the app

- **The transport already exists.** The app already receives the reply body and
  renders it (`showSendSuccessScreen` → `getFullResponseBody` → "Show response").
  Audio adds a step after the response arrives, not a new channel.
- **Conversation state does not need a history screen.** The payload already carries
  `sender_id`, so the endpoint keeps the thread per sender and the watch stays
  stateless. The "no history on the watch" claim (ledger #4) survives.
- **The app must be running.** There is no documented system-level wake or queue for
  a device app. BLE delivery only lands while the page is alive. So a reply arrives
  as a result of a send, not as an unsolicited push. Acceptable: it is a conversation.
- **Cost:** one feature release, not a patch. Download in Side Service, TransferFile
  inbox handling, player state machine (waiting / speaking / done), and failure paths
  when the file never arrives. Roughly a day plus on-device testing.

## The finding that matters for 1.1.1

`httpRequest` — the only way this app talks to an endpoint — **is absent from the
official API reference entirely.** It is not in the module list
([llms.txt](https://docs.zepp.com/llms.txt): alarm, app-access, app-service, app, ble,
crypto, device, display, fs, global, i18n, interaction, media, notification, page,
router, sensor, settings, share-storage, storage, timer, transfer-file, ui*, user,
utils) and no documented binary or status-code contract exists for it.

That is a plausible root cause for ledger #10 — "if the runtime drops the status code,
the app reports success anyway". We built the success check on an undocumented global
and then blamed the runtime when it behaved in an undocumented way. Worth checking
before writing that line into the release notes as a platform limitation.
