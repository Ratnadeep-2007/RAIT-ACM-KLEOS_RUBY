# Lumina.ai — Multi-User Shared AI Architecture Design

This document details the architectural strategies, implementation paths, pros & cons, and latency characteristics of integrating a **single shared AI instance** in a multi-user Stream Video classroom.

---

## 1. How to Implement a Shared AI Instance

There are two primary models for building a single shared AI tutor in a multi-user meeting:

### Approach A: The Server-Side Bot (Recommended / Production Standard)
Instead of running the AI code in one of the client's browsers, the AI is a standalone service (running in the cloud) that joins the meeting.

```
┌─────────────────┐       ┌────────────────────┐       ┌─────────────────────┐
│ Student Speaks  │ ────► │ Stream SFU Server  │ ────► │ Server-Side AI Bot  │
└─────────────────┘       └────────────────────┘       └──────────┬──────────┘
                                                                  │ (STT -> Gemini -> TTS)
                                                                  ▼
┌─────────────────┐       ┌────────────────────┐       ┌─────────────────────┐
│ Students Hear   │ ◄──── │ Stream SFU Server  │ ◄──── │ Publish Audio Stream│
└─────────────────┘       └────────────────────┘       └─────────────────────┘
```

1. **Bot Spawning**: When a classroom meeting starts or becomes active, your backend API spawns a background process (e.g., a lightweight container/script) that logs in to Stream with `user_id: "ai-tutor"` and joins the call.
2. **Audio Subscription**: The bot subscribes to the mixed audio stream of the call.
3. **Voice Activity Detection (VAD)**: The bot uses a VAD algorithm to determine when a participant has finished speaking.
4. **AI Generation & Publishing**:
   - The captured user audio chunk is transcribed via Deepgram's Speech-to-Text.
   - The transcript is processed by the Gemini API (`models/gemini-3.5-flash`).
   - The text reply is synthesised to audio bytes using Deepgram TTS (`aura-asteria-en`).
   - The bot publishes this audio stream back to the call so all participants hear it.

---

### Approach B: Host-Delegated Client-Side Agent (Easier Implementation)
You run the AI loop on the client side, but restrict it so that **only the meeting creator/host** coordinates the connection.

```
┌─────────────────┐       ┌────────────────────┐       ┌─────────────────────┐
│ Student Speaks  │ ────► │ Stream SFU Server  │ ────► │ Host Browser Client │
└─────────────────┘       └────────────────────┘       └──────────┬──────────┘
                                                                  │ (STT -> Gemini -> TTS)
                                                                  ▼
┌─────────────────┐       ┌────────────────────┐       ┌─────────────────────┐
│ Students Hear   │ ◄──── │ Stream SFU Server  │ ◄──── │ Host Publishes Audio│
└─────────────────┘       └────────────────────┘       └─────────────────────┘
```

1. **Role Restriction**: In [call-active.tsx](file:///C:/RD_PROJECT/negerti-in/src/modules/call/ui/components/call-active.tsx), ensure only the host's client initializes the [useDeepgramAgent](file:///C:/RD_PROJECT/negerti-in/src/modules/call/hooks/use-deepgram-agent.ts) hook.
2. **Virtual Participant**: Only the host logs the AI virtual participant into the Stream call.
3. **Call Audio Capture**: The host's client captures the incoming mixed call audio (which contains the student's voice), routes it to the Deepgram WebSocket, feeds the response to Gemini, and plays the decoded audio buffer into the virtual participant's published stream.

---

## 2. Pros and Cons Matrix

| Feature | Pros (+) | Cons (-) |
| :--- | :--- | :--- |
| **Classroom Synergy** | **High.** Students can hear each other's questions and the AI's responses. They can collaborate and build on each other's ideas, mirroring a physical classroom. | **Turn Contention.** If multiple students talk at once, the AI gets mixed audio. You must implement a "hand-raise" or turn-taking queue in the UI. |
| **Whiteboard Sync** | **Consistent.** The AI draws on one Excalidraw canvas, and it updates for everyone in real time. | **State Complexity.** Requires syncing the canvas state debounces across multiple clients. |
| **API Costs** | **Low.** Only 1 active stream of LLM (Gemini) and TTS (Deepgram) is running for the whole room, keeping token costs down. | **N/A** |
| **System Overhead** | **Low for Clients.** Students only download/upload standard audio/video, without running heavy local processing. | **High Server Setup.** Running WebRTC bots server-side requires cloud infrastructure management. |

---

## 3. Latency Analysis

Implementing a shared AI instance introduces a small amount of network latency compared to running a private client-side agent.

### Latency Components (Where does the time go?)

```
[User Speaks] ──► [Network Transit 1] ──► [AI Processing (STT + LLM + TTS)] ──► [Network Transit 2] ──► [Hear AI Output]
```

| Step | Personal AI (Separate Instances) | Shared AI (Shared Instance) | Rationale |
| :--- | :--- | :--- | :--- |
| **1. Audio Upload** | ~50ms | ~250ms | In Shared AI, audio must travel over the internet to the Stream server, and then download to the host/bot. |
| **2. AI Processing** | ~900ms | ~900ms | STT transcription, Gemini reasoning, and TTS generation (identical for both). |
| **3. Audio Download** | ~50ms | ~250ms | The generated AI audio must be published back to Stream and downloaded by the students. |
| **Total Latency** | **~1.0s – 1.2s** (Near-instant) | **~1.4s – 1.8s** (Conversational) | Network routing hops add about **300ms - 500ms** of overhead to a shared instance. |

### How to Keep Latency Under 1.8 Seconds:
1. **TTS Streaming (Chaining)**: Instead of waiting for Gemini to generate a full response, feed Gemini's output stream token-by-token into Deepgram TTS so audio starts generating immediately.
2. **Server Placement**: If using the Server-side Bot, host it in the same region as your Stream video server (e.g., US-East) to minimize the network transit times.
3. **Response Length Constraints**: Keep the AI's responses concise (1-2 sentences). Shorter text means faster TTS audio processing.
