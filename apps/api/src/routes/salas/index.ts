import type { FastifyPluginAsync, FastifyReply } from 'fastify';
import { ZodError } from 'zod';

import {
  atualizarSalaSchema,
  criarSalaSchema,
  listarSalasQuerySchema,
  salaIdSchema,
} from '../../domains/salas/sala.schemas';
import {
  atualizarSala,
  buscarSalaPorId,
  criarSala,
  deletarSala,
  listarSalas,
} from '../../domains/salas/sala.service';

type PgError = {
  code?: string;
  detail?: string;
  message: string;
};

function isPgError(error: unknown): error is PgError {
  return typeof error === 'object' && error !== null && 'message' in error;
}

function handleRouteError(error: unknown, reply: FastifyReply): FastifyReply {
  if (error instanceof ZodError) {
    return reply.status(400).send({ message: 'Dados inválidos.', issues: error.issues });
  }

  if (isPgError(error)) {
    if (error.code === '23505') {
      return reply.status(409).send({ message: 'Registro duplicado.', detail: error.detail });
    }

    if (error.code === '23503') {
      return reply.status(409).send({ message: 'Violação de integridade referencial.', detail: error.detail });
    }

    if (error.code === '23502') {
      return reply.status(400).send({ message: 'Campo obrigatório ausente.', detail: error.detail });
    }
  }

  throw error;
}

const salasRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post('/', async (request, reply) => {
    try {
      const body = criarSalaSchema.parse(request.body);
      const sala = await criarSala(body);

      return reply.status(201).send(sala);
    } catch (error) {
      return handleRouteError(error, reply);
    }
  });

  fastify.get('/', async (request, reply) => {
    try {
      const query = listarSalasQuerySchema.parse(request.query ?? {});
      const salas = await listarSalas(query);

      return reply.send(salas);
    } catch (error) {
      return handleRouteError(error, reply);
    }
  });

  fastify.get('/:id', async (request, reply) => {
    try {
      const params = salaIdSchema.parse(request.params);
      const sala = await buscarSalaPorId(params.id);

      if (!sala) {
        return reply.status(404).send({ message: 'Sala não encontrada.' });
      }

      return reply.send(sala);
    } catch (error) {
      return handleRouteError(error, reply);
    }
  });

  fastify.patch('/:id', async (request, reply) => {
    try {
      const params = salaIdSchema.parse(request.params);
      const body = atualizarSalaSchema.parse(request.body);
      const sala = await atualizarSala(params.id, body);

      if (!sala) {
        return reply.status(404).send({ message: 'Sala não encontrada.' });
      }

      return reply.send(sala);
    } catch (error) {
      return handleRouteError(error, reply);
    }
  });

  fastify.delete('/:id', async (request, reply) => {
    try {
      const params = salaIdSchema.parse(request.params);
      const sala = await deletarSala(params.id);

      if (!sala) {
        return reply.status(404).send({ message: 'Sala não encontrada.' });
      }

      return reply.send(sala);
    } catch (error) {
      return handleRouteError(error, reply);
    }
  });
};

export default salasRoutes;
