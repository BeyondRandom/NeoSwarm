---
name: neoswarm
description: Show the current local Codex project and reviewed workspace artifacts in NeoSwarm.
---

# NeoSwarm

When the user asks to show work in NeoSwarm, use the local NeoSwarm MCP
tools if available. Register only the current thread using its actual
CODEX_THREAD_ID, a short display name and its working folder. Omit the seed
to keep the building stable. If the ID is unavailable, do not guess one.

The harbor observes Codex automatically. Continue the requested work in
Codex even if the optional display integration is unavailable.

Use record_artifact only for a finished, reviewed deliverable in this
workspace. Supply the current thread ID and a workspace-relative path.
Never include credentials, private chat transcripts or unrelated files.
