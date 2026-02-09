import express from 'express';
import {
  createRealtimeSession,
  saveAudioTranscription,
} from '../../controllers/v1/realtimeController.js';

const router = express.Router();

// POST /api/v1/realtime/session - Get ephemeral client secret for WebRTC session
// Headers: X-Session-Id (required)
router.post('/session', createRealtimeSession);

// POST /api/v1/realtime/transcriptions/:sessionId - Save audio transcription
router.post('/transcriptions/:sessionId', saveAudioTranscription);

export default router;
