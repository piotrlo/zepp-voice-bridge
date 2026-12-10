# Dictation on the watch — what it actually does

Measured on the device by the owner, 2026-12-10. This file exists because a
literature-based estimate got it wrong.

## The observation

- A dictation of **several minutes** went through. There is no 15-second cap on the
  dictionary screen that the app opens via `createKeyboard({ inputType: VOICE })`.
- The recording **stops when speech stops**. Keeping the sentence going keeps the
  session alive; a pause ends it.
- Transcription happens **on the watch screen, after the recording**, and takes
  roughly as long as the recording itself.

## What I got wrong

The 15 s figure came from Gadgetbridge's black-box capture of the same watch
([issue 7559](https://codeberg.org/Freeyourgadget/Gadgetbridge/issues/7559)), which
measured the **assistant/Flow** voice path stopping at ~15.3 s. I assumed it was the
same budget as the mini program's dictation screen because both use the same
microphone stack. The owner's direct test falsifies that assumption: the two paths
have different budgets.

Rule for this repo: a measurement from the device beats a measurement from a
neighbouring subsystem. When they disagree, the device wins and the file changes.

## What the real constraint is

Not recording length — **the wait**.

1. Transcription is roughly proportional to speech. Two minutes of talking means
   roughly two minutes of watching a progress state on a watch with your arm up.
2. The app never calls `setScreenKeep`, so the screen sleeps during that wait. Zepp OS
   exits a mini program ~10 s after the screen sleeps
   ([hmApp.setScreenKeep](https://docs.zepp.com/docs/reference/device-app-api/hmApp/setScreenKeep/)).
   A multi-minute transcription is therefore a very good way to have the app killed
   before the text ever arrives.
3. The HTTP request only starts after transcription returns, and it has its own 10 s
   budget. So the total wait is transcription + request, and only the second half is
   protected by `HTTP_TIMEOUT_MS`.

## What to measure next

The numbers the video needs, none of which are known yet:

| Question | Why it matters |
|---|---|
| Seconds of speech vs seconds of transcription | decides whether the watch can ever be a dictaphone |
| Does the transcribed text arrive complete, or truncated? | a silent truncation would be worse than a limit |
| Does the screen sleep during transcription, and does the app survive it? | decides whether `setScreenKeep` is a bug fix or a feature |
| Is transcription linear or does it batch? | 3 minutes may be 30 s or 3 minutes |

Until these are answered, do not put a length number in any script.

## Consequence for the film

The "one sentence" framing is still right, but for the honest reason: **the watch is
for the thought that has to be captured now**, and the long version belongs to the
phone. The reason is the wait and the raised arm, not a hard limit.

Say it that way in the video. "It can record for minutes; I just can't stand there
holding my wrist up while it transcribes" is both true and more interesting than a
speculation about a cap.
