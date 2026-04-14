import type { FastifyPluginAsync, FastifyReply } from 'fastify';
import { ZodError } from 'zod';

import {
  atualizarUsuarioSchema,
  criarUsuarioSchema,
  listarUsuariosQuerySchema,
  usuarioIdSchema,
} from '../../domains/usuarios/usuario.schemas';
import {
  atualizarUsuario,
  buscarUsuarioPorId,
  criarUsuario,
  deletarUsuario,
  listarUsuarios,
} from '../../domains/usuarios/usuario.service';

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

const usuariosRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post('/', async (request, reply) => {
    try {
      const body = criarUsuarioSchema.parse(request.body);
      const usuario = await criarUsuario(body);

      return reply.status(201).send(usuario);
    } catch (error) {
      return handleRouteError(error, reply);
    }
  });

  fastify.get('/', async (request, reply) => {
    try {
      const query = listarUsuariosQuerySchema.parse(request.query ?? {});
      const usuarios = await listarUsuarios(query);

      return reply.send(usuarios);
    } catch (error) {
      return handleRouteError(error, reply);
    }
  });

  fastify.get('/:id', async (request, reply) => {
    try {
      const params = usuarioIdSchema.parse(request.params);
      const usuario = await buscarUsuarioPorId(params.id);

      if (!usuario) {
        return reply.status(404).send({ message: 'Usuário não encontrado.' });
      }

      return reply.send(usuario);
    } catch (error) {
      return handleRouteError(error, reply);
    }
  });

  fastify.patch('/:id', async (request, reply) => {
    try {
      const params = usuarioIdSchema.parse(request.params);
      const body = atualizarUsuarioSchema.parse(request.body);
      const usuario = await atualizarUsuario(params.id, body);

      if (!usuario) {
        return reply.status(404).send({ message: 'Usuário não encontrado.' });
      }

      return reply.send(usuario);
    } catch (error) {
      return handleRouteError(error, reply);
    }
  });

  fastify.delete('/:id', async (request, reply) => {
    try {
      const params = usuarioIdSchema.parse(request.params);
      const usuario = await deletarUsuario(params.id);

      if (!usuario) {
        return reply.status(404).send({ message: 'Usuário não encontrado.' });
      }

      return reply.send(usuario);
    } catch (error) {
      return handleRouteError(error, reply);
    }
  });
};

export default usuariosRoutes;
