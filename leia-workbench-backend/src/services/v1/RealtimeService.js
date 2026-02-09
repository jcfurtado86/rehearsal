import SessionRepository from '../../repositories/v1/SessionRepository.js';
import ReplicationService from './ReplicationService.js';
import logger from '../../utils/logger.js';

class RealtimeService {
  /**
   * Create a Realtime session by generating an ephemeral client secret
   * GA API uses /v1/realtime/client_secrets endpoint
   */
  async createRealtimeSession(sessionId) {
    logger.info(`Creating Realtime session for session ${sessionId}`);

    const session = await SessionRepository.findById(sessionId);
    if (!session) {
      const error = new Error('Session not found');
      error.statusCode = 404;
      throw error;
    }

    const leia = await ReplicationService.findLeia(session.replication, session.leia);
    if (!leia) {
      const error = new Error('Leia not found');
      error.statusCode = 404;
      throw error;
    }

    const runnerConfiguration = leia.runnerConfiguration || {};
    if (!runnerConfiguration.audioMode || runnerConfiguration.audioMode !== 'realtime') {
      const error = new Error('Audio mode is not enabled for this LEIA');
      error.statusCode = 403;
      throw error;
    }

    const realtimeConfig = runnerConfiguration.realtimeConfig || {};

    const personaSpec = leia.leia?.spec?.persona?.spec || {};
    const problemSpec = leia.leia?.spec?.problem?.spec || {};
    const behaviourSpec = leia.leia?.spec?.behaviour?.spec || {};

    let instructions = realtimeConfig.instructions;
    if (!instructions) {
      const instructionParts = [];

      instructionParts.push('REQUISITO CRÍTICO DE IDIOMA:');
      instructionParts.push('- Você DEVE falar APENAS em Português Brasileiro em todos os momentos.');
      instructionParts.push('- TODAS as suas respostas DEVEM ser em Português Brasileiro.');
      instructionParts.push('- Mesmo que o usuário fale em outro idioma, responda em Português Brasileiro.');
      instructionParts.push('- As transcrições serão em Português Brasileiro.\n');

      instructionParts.push('=== PERSONA ===');
      if (personaSpec.fullName) {
        instructionParts.push(`Full Name: ${personaSpec.fullName}`);
      }
      if (personaSpec.firstName) {
        instructionParts.push(`First Name: ${personaSpec.firstName}`);
      }
      if (personaSpec.description) {
        instructionParts.push(`Description: ${personaSpec.description}`);
      }
      if (personaSpec.personality) {
        instructionParts.push(`Personality: ${personaSpec.personality}`);
      }
      if (personaSpec.subjectPronoum) {
        instructionParts.push(`Subject Pronoun: ${personaSpec.subjectPronoum}`);
      }
      if (personaSpec.objectPronoum) {
        instructionParts.push(`Object Pronoun: ${personaSpec.objectPronoum}`);
      }
      if (personaSpec.possesivePronoum) {
        instructionParts.push(`Possessive Pronoun: ${personaSpec.possesivePronoum}`);
      }
      if (personaSpec.possesiveAdjective) {
        instructionParts.push(`Possessive Adjective: ${personaSpec.possesiveAdjective}`);
      }

      Object.keys(personaSpec).forEach((key) => {
        if (
          ![
            'fullName',
            'firstName',
            'description',
            'personality',
            'subjectPronoum',
            'objectPronoum',
            'possesivePronoum',
            'possesiveAdjective',
          ].includes(key) &&
          personaSpec[key]
        ) {
          instructionParts.push(`${key}: ${personaSpec[key]}`);
        }
      });

      instructionParts.push('\n=== PROBLEM/CONTEXT ===');
      if (problemSpec.description) {
        instructionParts.push(`Description: ${problemSpec.description}`);
      }
      if (problemSpec.personaBackground) {
        instructionParts.push(`Persona Background: ${problemSpec.personaBackground}`);
      }
      if (problemSpec.details) {
        instructionParts.push(`Details: ${problemSpec.details}`);
      }
      if (problemSpec.process && Array.isArray(problemSpec.process) && problemSpec.process.length > 0) {
        instructionParts.push(`Process: ${problemSpec.process.join(', ')}`);
      }

      Object.keys(problemSpec).forEach((key) => {
        if (
          ![
            'description',
            'personaBackground',
            'details',
            'solution',
            'solutionFormat',
            'process',
            'extends',
            'overrides',
            'constrainedTo',
          ].includes(key) &&
          problemSpec[key] &&
          typeof problemSpec[key] !== 'object'
        ) {
          instructionParts.push(`${key}: ${problemSpec[key]}`);
        }
      });

      instructionParts.push('\n=== BEHAVIOR ===');
      if (behaviourSpec.description) {
        instructionParts.push(`Description: ${behaviourSpec.description}`);
      }
      if (behaviourSpec.role) {
        instructionParts.push(`Role: ${behaviourSpec.role}`);
      }
      if (behaviourSpec.character) {
        instructionParts.push(`Character: ${behaviourSpec.character}`);
      }
      if (behaviourSpec.process && Array.isArray(behaviourSpec.process) && behaviourSpec.process.length > 0) {
        instructionParts.push(`Process: ${behaviourSpec.process.join(', ')}`);
      }

      Object.keys(behaviourSpec).forEach((key) => {
        if (!['description', 'role', 'character', 'process'].includes(key) && behaviourSpec[key]) {
          if (typeof behaviourSpec[key] === 'object') {
            instructionParts.push(`${key}: ${JSON.stringify(behaviourSpec[key])}`);
          } else {
            instructionParts.push(`${key}: ${behaviourSpec[key]}`);
          }
        }
      });

      instructions = instructionParts.filter((part) => part.trim() !== '').join('\n');
    }

    // GA API session configuration structure
    const sessionConfig = {
      session: {
        type: 'realtime',
        model: realtimeConfig.model || 'gpt-realtime',
        instructions: instructions || 'CRÍTICO: Você DEVE falar APENAS em Português Brasileiro em todos os momentos. TODAS as suas respostas DEVEM ser em Português Brasileiro.',
        audio: {
          input: {
            transcription: {
              model: 'whisper-1',
              language: 'pt',
            },
            turn_detection: realtimeConfig.turnDetection || {
              type: 'server_vad',
              threshold: 0.5,
              prefix_padding_ms: 300,
              silence_duration_ms: 500,
            },
          },
          output: {
            voice: realtimeConfig.voice || 'marin',
          },
        },
      },
    };

    logger.info(`Realtime GA session config: ${JSON.stringify(sessionConfig)}`);

    try {
      // GA API: Get ephemeral client secret
      const response = await fetch('https://api.openai.com/v1/realtime/client_secrets', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(sessionConfig),
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error(`OpenAI Realtime API error: ${response.status} - ${errorText}`);
        throw new Error(`OpenAI Realtime API error: ${response.status}`);
      }

      const data = await response.json();
      logger.info(`Realtime ephemeral key created successfully for session ${sessionId}`);

      // Return ephemeral key and session config for frontend
      return {
        clientSecret: data.value,
        sessionConfig: sessionConfig.session,
      };
    } catch (error) {
      logger.error(`Failed to create Realtime session: ${error.message}`);
      throw error;
    }
  }
}

export default new RealtimeService();
