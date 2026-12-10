# On-device speech-to-text

Written 2026-12-10, after the obvious follow-up to `where-the-audio-goes.md`: if the
audio goes to Zepp's cloud, why not just transcribe it on the phone?

## Short answer

**Quality is no longer the gap. Reach is.**

On-device models in 2026 are not the weak cousin of server models any more, and the
measured numbers say so. What kills the idea is not accuracy — it is that Zepp OS gives
this app no hook where an on-device engine could run.

## The quality numbers, honestly

**Apple, iOS 26 `SpeechTranscriber`.** One independent benchmark on LibriSpeech:
**2.12 % WER on clean speech, 4.56 % on noisy**, against **Whisper Small at 3.74 % /
7.95 %** on the same audio ([lyonesse.app](https://lyonesse.app/blog/apple-speech-api-benchmark.html),
[WWDC25 session 277](https://developer.apple.com/videos/play/wwdc2025/277/)). A
different write-up measured a 54 × real-time factor on device
([dev.to](https://dev.to/deskfox/on-device-video-captions-with-speechanalyzer-on-ios-26-what-worked-and-what-didnt-2g65)).
So the best phone recogniser is now **better than a Whisper Small running on a laptop**.
The premise that local is worse is simply out of date for the tier of model a phone can
hold.

**NVIDIA Parakeet TDT 0.6B v3.** 0.6 B parameters, **25 European languages including
Polish**, and **7.31 % WER on Polish FLEURS** (model card:
[`nvidia/parakeet-tdt-0.6b-v3`](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3)).
The int8 encoder is **622 MB**. sherpa-onnx ships prebuilt Android APKs for real-time
recognition of exactly this model family
([sherpa-onnx](https://k2-fsa.github.io/sherpa/onnx/pretrained_models/offline-transducer/nemo-transducer-models.html)),
and Gadgetbridge's own voice bridge transcribes with sherpa-onnx Whisper/Parakeet
**on the phone** ([PR 7233](https://codeberg.org/Freeyourgadget/Gadgetbridge/pulls/7233)).

**whisper.cpp** is the fallback when a smaller footprint matters more than accuracy:
75 MiB (tiny) to 2.9 GiB (large), first-class iOS and Android examples, and a working
real-time stream example (README: [ggml-org/whisper.cpp](https://github.com/ggml-org/whisper.cpp)).

Two things worth saying out loud about those numbers:

- FLEURS is read, clean speech. A café, a fan, or a raised arm all push WER up.
- Polish is a harder language than English on every engine we looked at. 7.31 % is good
  *for Polish*, not a typo.

## Why this still does not help Voice Bridge

Because the audio never reaches anything we control.

```
watch (Opus 0x05) ──BLE──▶ Zepp App ──▶ Zepp's speech service ──▶ text
                                      ▲
                          we have no code here
```

The watch app is UI. The Side Service is **JavaScript running inside the Zepp App**, and
its networking primitive is a `fetch` whose options are only `url`, `method`, `headers`
and `body` ([docs](https://docs.zepp.com/docs/reference/side-service-api/fetch/)). There
is no native runtime to load a 622 MB ONNX encoder into, no microphone permission of our
own, and no way to intercept the system dictation screen that produces the transcript.

Running an ASR model inside that sandbox is theoretically possible — ONNX and Whisper both
compile to WebAssembly — and practically absurd: a 600 MB model shipped inside a watch
companion app, inferring in WASM, on a phone battery, to replace a text field the system
hands us for free.

So the honest list of what exists:

| Route | On-device STT | Who pays | Realistic |
|---|---|---|---|
| Zepp system dictation (today) | no — vendor cloud | Zepp | shipped |
| Zepp "Offline Voice" | yes, but fixed command list | Zepp | not dictation |
| Gadgetbridge + sherpa-onnx | **yes** | user, self-hosted | replaces the Zepp App entirely |
| Our own Recorder → LAN endpoint | no, but audio never leaves home | user | **works, but only for people who run a server** |

Gadgetbridge is the proof that phone-local works, and simultaneously the proof that it
is not a product for normal users: it requires replacing the vendor app, which most people
will not do to fix a watch.

## The option that actually works: stop at the phone's own network

We do not need STT *on the phone*. We need it **off Zepp's servers**, and the user already
owns the machine for that — the Home Assistant host.

```
watch ──Recorder──▶ Opus file ──transfer-file──▶ Side Service ──POST base64──▶
    http://<home-host>:10300/stt ──▶ faster-whisper ──▶ text
```

Everything in that chain is already documented and already scoped for spoken replies:

- `@zos/media` Recorder captures Opus on the watch
  ([Recorder](https://docs.zepp.com/docs/reference/device-app-api/newAPI/media/Recorder/)).
- `@zos/transfer-file` moves the file to the phone
  ([TransferFile](https://docs.zepp.com/docs/reference/device-app-api/newAPI/transfer-file/TransferFile/)).
- Side Service `fetch` posts it — `body` must be a string, so base64. At 16 kHz Opus a
  10 s utterance is a few tens of KB, which base64 inflates by a third and still fits.
- The endpoint is the user's own Whisper: `faster-whisper` in a container, or the Home
  Assistant Whisper add-on (Wyoming), which the owner already runs HA for.

And the quality question dissolves: **the box running faster-whisper is a computer.** It
can hold `large-v3` or Parakeet v3 and do it with no battery concern. "Local STT is worse"
stops being true the moment the local machine is a desktop-class host on the LAN, which
is exactly what a home server is.

## What it costs, plainly

- **Latency:** upload + inference on a home box, roughly 1–3 s for a short utterance.
  Probably faster than Zepp's round trip; certainly more predictable.
- **A server that must be on.** Off-network, dictation stops working. That is a real
  regression against the current always-works-via-cloud behaviour and must be said in the
  same breath as the privacy win.
- **No free system dictation.** The watch keyboard UI, its language handling and its
  "tap once and talk" flow all have to be rebuilt.
- **Maintenance:** we now own a model, a language, and a container.

## Not a product, and this is the important part

This path **cannot be the app's default**. The app's whole shape is: install, paste a
URL, done. It works for someone who has never opened a terminal and never will. Requiring
a Whisper container on the LAN inverts that — it turns a two-minute setup into an evening
project, and it turns "works anywhere with internet" into "works at home".

Onboarding math: maybe one in a hundred users would finish a self-hosted STT setup. The
other ninety-nine would get a worse app than the one they have now — more failures, more
confusing errors, no dictation away from home — in exchange for a privacy property they
never asked for and cannot verify.

So the split is clean:

- **The app keeps Zepp's speech service.** It stays honest about it, in the README and in
  the policy. No privacy claim, ever.
- **The self-hosted build stays a personal branch.** Useful to the owner, useful to the
  handful of users who write "I run HA and I do not want cloud", and honest content for a
  video. Not a feature promised to everyone.

Anything that requires infrastructure is a **power-user mode at best**, gated behind a
setting nobody sees on first run — or it is not in the app at all.

## Verdict

- **"Is phone STT as good as desktop STT?"** No longer a meaningful question. Apple's
  on-device engine beats Whisper Small on a laptop; Parakeet 0.6B does Polish at 7.3 %.
- **"Can Voice Bridge use it?"** No. Not through the Zepp App, and the only route that
  does use it (Gadgetbridge) asks the user to abandon the vendor app.
- **"What do we build instead?"** For the owner: the Recorder path to a **user-owned
  endpoint**, which is the same build already required for spoken replies. For the app:
  nothing — the cloud stays, and the honest sentence stays with it.

The Recorder work is worth doing once, as a personal build: the watch would speak and
listen without the vendor in the middle, and that makes a true story for the channel. It
just must never be sold as the app's privacy story, because it is not a thing the app
does.

## The test, if it ever comes up

Fifteen seconds of work: `faster-whisper` in Docker on the HA host, post a Polish voice
memo to it, compare against the Zepp transcript for the same sentence. If the home box
wins, the argument for the cloud is gone for good.
