# AGENTS.md - LEIA AI Agents Documentation

## Overview
In the LEIA system, **Agents** (referred to as **LEIAs**) are AI entities designed to interact with users in controlled experimental environments. Each agent is a combination of identity, behavior, and situational context, executed through an LLM-powered runner service.

The system is designed to facilitate research on human-AI interaction by allowing researchers to create highly specific agent configurations and observe how participants interact with them.

---

## Component Architecture

An Agent (LEIA) is defined by three core components:

1.  **Persona**: 
    *   **Definition**: The identity and profile of the AI.
    *   **Data**: Name, age, profession, background story, and personality traits.
    *   **Example**: "Carlos Silva", a leigo (layman) client who wants to build a recipe-sharing app.

2.  **Behaviour**:
    *   **Definition**: The communication style and "how" the AI speaks.
    *   **Data**: Tone (technical, polite, aggressive), response length, and specific interaction rules.
    *   **Example**: "Polite but technically naive," frequently asking for clarifications.

3.  **Problem (Scenario)**:
    *   **Definition**: The goal or situation the agent is currently in.
    *   **Data**: The specific task the participant needs to perform with the agent.
    *   **Example**: "Initial requirements elicitation for a mobile app project."

---

## Infrastructure Flow

The agent lifecycle involves multiple services:

### 1. Designer (Catalog Management)
*   **Designer Backend**: Manages the database of Personas, Behaviours, and Problems.
*   **Designer Frontend**: Provides a UI for researchers to create and combine these components into a "LEIA Template."
*   **Documentation**: Swagger is available at `http://localhost:3001/docs`.

### 2. Workbench (Execution & Research)
*   **Workbench Backend**: Manages **Experiments** and **Replications**. An experiment uses a LEIA Template to create active sessions.
*   **Workbench Frontend** (`leia-workbench-frontend`): The primary interface for participants. It handles:
    *   Chat interaction.
    *   3D Avatar rendering.
    *   Real-time Lip-Sync via WebRTC audio streams.
*   **Lip-Sync**: Uses the `wawa-lipsync` library to map audio features to visemes (visual mouth movements) in real-time.

### 3. Runner (AI Core)
*   **Service**: `leia-runner`.
*   **Function**: Acts as a bridge between the Workbench and the LLM (e.g., OpenAI, Ollama).
*   **Realtime Capabilities**: Supports `audioMode: "realtime"` using models like `gpt-realtime`.
*   **VAD (Voice Activity Detection)**: Implements `server_vad` with configurable thresholds and silence durations for natural turn-taking.
*   **API**:
    *   `POST /api/v1/leias`: Creates a session instance with specific Persona/Behaviour/Problem.
    *   `POST /api/v1/leias/:sessionId/messages`: Sends user input and receives AI responses.
*   **Documentation**: Swagger is available at `http://localhost:5000/docs`.

---

## Technical Details

### Prompt Engineering
Agents rely on a dynamic prompt construction system. The final prompt sent to the LLM is typically a concatenation of:
*   The **Persona** systemic instructions (Bio, Personality).
*   The **Behaviour** modifiers (Role, Style).
*   The **Problem** context (Task, Background).
*   **Realtime Instructions**: Specific rules for voice interaction (e.g., "avoid technical jargon," "ask for clarification").
*   Conversation history.

### Audio & Animation
The `leia-workbench-frontend` integrates a 3D avatar that responds to the AI's "voice."
*   **TTS (Text-to-Speech)**: Handled by the backend/runner (e.g., Kokoro TTS or OpenAI Realtime).
*   **Streaming**: Audio is streamed using WebRTC MediaStreams.
*   **Lipsync Manager**: Uses a composition pattern to support both standard HTML audio and WebRTC MediaStreams. It analyzes frequency bands and spectral centroids to determine visemes in real-time.

### Deployment & Testing
A `seed_dev_data.js` script is provided in the `/scripts` directory to automatically populate the system with a sample agent (e.g., "Paulo Souza") and configure a ready-to-test experiment.

---

## Default Frontend
For developers working on this project, the **Workbench Frontend** (`leia-workbench-frontend`) is the primary focus for refining agent interactions, UI/UX, and performance.

### Setup for Agents
1.  Ensure `.env` includes `OPENAI_API_KEY` or appropriate local LLM configuration.
2.  Run the infrastructure using `docker-compose up -d`.
3.  Access the **Designer** to create your first Persona.
4.  Configure an **Experiment** in the **Workbench** to test the agent.
