# Where the audio goes

Answered 2026-12-10. This exists because a real user asked in public and never got an
answer, and because the channel cannot claim privacy without knowing this.

## Verdict

**The audio leaves the phone. The watch does no transcription at all.**

Confidence splits in two, and the split matters:

- **High confidence** that the watch only captures and streams Opus. It never runs
  speech recognition.
- **Medium confidence** on the exact vendor on the other end. The Zepp Flow assistant is
  officially OpenAI GPT-4o based; the dictation screen is very likely the same service,
  but no packet capture of that path has been published.

## The evidence, strongest first

**1. Vendor's own app policy says it collects voice.**

> "**To Provide Voice Related Service**: When you use off-line or on-line voice assistant
> function, such as Alexa, **we will collect your voice request**, for the purpose of
> carrying out your orders."
>
> — Zepp App Privacy Policy, <https://upload-cdn.zepp.com/tposts/8192>

That is a direct statement from the policy that governs the app, not a forum opinion.

**2. Reverse-engineered on this class of hardware.** Gadgetbridge captured the Amazfit
Active 2 microphone protocol: the watch sends `0x05` frames (Opus, 16 kHz, mono) to the
phone and expects `0x07` (transcript text) back
([issue 7559](https://codeberg.org/Freeyourgadget/Gadgetbridge/issues/7559)). Under
Gadgetbridge, with no transcription service on the phone, the watch answers *"sorry,
didn't get your request"* — the maintainer had to add a phone-side voice service that
runs Whisper or Parakeet **on the phone**
([PR 7233](https://codeberg.org/Freeyourgadget/Gadgetbridge/pulls/7233)). If the
firmware could transcribe, that workaround would not exist.

**3. The assistant is a cloud model.** Zepp OS 4 integrated OpenAI's GPT-4o into Zepp
Flow ([press release](https://www.zepp.com/press-release/zepp-health-introduces-zepp-os-4-redefining-wearable-intelligence-by-integrating-openais-gpt-4o-into-its-amazfit-smartwatches)).

**4. Amazfit requires a connected phone for exactly this.** "Zepp Flow™ speech-to-text
message replies currently require connection to an Android phone"
([product page](https://us.amazfit.com/collections/amazfit-ring-earbuds/products/amazfit-up)).
A feature that worked on-device would not need that wording.

**5. The store label contradicts the policy.** Google Play Data Safety for the Zepp app
declares under audio only *"Music files · Optional"* — no "Voice or sound recordings"
(<https://play.google.com/store/apps/datasafety?id=com.huami.watch.hmwatchmanager>).
Either the label is incomplete or the "collect" in the policy means transient processing.
Both are worth knowing; neither is our call to resolve.

## What is NOT the same thing

**"Offline Voice"** is a separate on-watch command matcher with a fixed command list
([manual](https://manual-cdn.zepp.com/uploads/doc/20230918/169499988437.pdf)). It is not
dictation, it does not take free text, and it does not touch this app. Do not let the two
get conflated in a video — that confusion is exactly how a privacy claim becomes a lie.

## What this means for Voice Bridge

- **The text is yours.** It goes only to the endpoint the user typed in. That part of the
  privacy policy is true and unaffected.
- **The audio is not.** Before the app ever receives a string, the sentence has passed
  through Zepp's speech service. The app never sees audio, which is why the current
  policy is technically accurate — and incomplete.

For a user with a "no cloud" rule at work, the honest answer is: **do not use it.** There
is no setting that changes this.

## The only path that would fix it

Record Opus with `@zos/media` Recorder, transfer via `@zos/transfer-file`, and let the
Side Service POST the audio to an endpoint **the user chooses** — their own Whisper, their
own server. That is what every community project on this platform already does
(`amazfit_audio_recorder` → Cloudflare Workers AI, `bip6-ideas` → whisper.cpp).

It costs: a paid or self-hosted STT, extra latency, and the loss of the free system
dictation. It buys: **audio that never touches Zepp.** For a user who already runs their
own server, that is the whole product.

**But it cannot be the app's default.** The app is install-and-paste-a-URL; a LAN Whisper
is an evening project, and most users would end up with a worse app for a privacy property
they never asked for. So this stays a personal build and, at most, an opt-in mode for
people who already have the infrastructure — never the default, and never the story the
app tells about itself. Reasoning in full: `on-device-stt.md`.

That is the same Recorder path already assessed for spoken replies
(`audio-reply-feasibility.md`). One build, two features: the watch would both speak and
listen without the vendor in the middle.

Do not expect the *phone* to do this transcription instead. On-device STT is good enough
in 2026, but Zepp OS exposes no place to run it — see `on-device-stt.md` for the numbers
and the architecture that closes the door.

## The test that would settle the phone leg

Keep Bluetooth on, phone in airplane mode with Wi-Fi off, dictate into this app:
error → cloud confirmed; text appears → phone-local and this document is wrong. PCAPdroid
on Android answers the vendor question by showing the SNI of the POST that carries the
audio.

## Proposed wording for `PRIVACY_POLICY.md`

Not applied — the policy is public and the owner decides. The current text says
transcription is "performed by the Zepp OS system keyboard" and stops there. One added
sentence would make it both true and complete:

> Speech-to-text is performed by Zepp's system voice service, not by Voice Bridge. Your
> audio is handled by Zepp according to their privacy policy; Voice Bridge only ever
> receives the resulting text. If your use requires that audio never leave your device,
> this app cannot meet that requirement.
