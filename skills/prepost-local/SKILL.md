---
name: prepost-local
description: Use when a creator wants to check a local video against their own requirements entirely on their computer, without uploading footage or using the hosted PrePost service.
---

# PrePost on the creator’s computer

Run the terminal CLI on the creator's own offline machine. Do not ask them to paste their video, metadata, questions, transcript or report into chat. Do not use the hosted app, an inference endpoint (including localhost), a remote Mac Studio, or a model-name auto-loader.

From this skill directory, the read-only first step is:

```sh
python3 -B scripts/prepost.py setup
```

No binaries or model weights ship with this skill. With no authenticated artifact lock, setup explains the components and disables copying. Use [owner provisioning and acceptance](OWNER.md) before enabling a kit. Never invent a version, digest or substitute mirror to get past a missing dependency.

Once accepted, use `run` with that lock, its independent digest and kit directory as shown in OWNER.md. The terminal asks for a regular local video, display-only title and description, one question per line, and a **new** local JSON path. For example: “What sponsor name is visible on the opening card?” Nothing is submitted to a service.

Read only the requested answers. A cited time is a place to inspect, not proof that the model interpreted it correctly. A missing citation or insufficient evidence means **cannot verify**. Do not turn missing evidence into “no,” infer camera provenance, or add sentiment, scores or product lists. On a dependency or isolation error, stop; use the local setup instructions rather than a fallback.
