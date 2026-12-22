# Voice Bridge

Zepp OS voice dictation and webhook delivery. Start with `AGENT_CONTEXT.md` for the code map and `README.md` for setup; compare version claims with the current branch and manifest.

- Tasks and acceptance criteria live in Pracownia, not in this public repository's issues or a separate backlog.
- On the quick-entry branch, read `docs/quick-entry.md` for widget entry. On the async-reply branch, also read `docs/hermes-voice-replies.md`. These documents and features may be absent from `main`; check the selected branch rather than assuming they have been released.
- Run `npm test` and `npm run build` for code changes. Check package scripts before changing dependencies.
- A successful local build does not prove watch installation, microphone behavior, BLE transfer, spoken playback or store approval. Record these checks separately.
- Never infer the published version from a branch, tag or local package. Store submissions and device installation need explicit approval.
- Preserve the existing webhook flow when changing async replies. Do not commit endpoint credentials, recordings or private task descriptions.
- Versioned documentation, code and commit subjects are English.
