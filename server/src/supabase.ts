import { verifyAuth } from '@supabase/server/core';
import type { FastifyRequest } from 'fastify';
import { config } from './config';

export async function verifyUserAuth(req: FastifyRequest) {
  if (!config.supabaseUrl || !req.headers.authorization) return null;

  try {
    const webReq = new Request(`http://${req.hostname}${req.url}`, {
      method: req.method,
      headers: req.headers as Record<string, string>,
    });

    const { data, error } = await verifyAuth(webReq, {
      auth: 'user',
      env: {
        url: config.supabaseUrl,
        ...(config.supabaseJwksUrl ? { jwks: new URL(config.supabaseJwksUrl) } : {}),
        ...(config.supabasePublishableKey ? { publishableKeys: { default: config.supabasePublishableKey } } : {}),
        ...(config.supabaseSecretKey ? { secretKeys: { default: config.supabaseSecretKey } } : {}),
      },
    });

    if (error || !data) return null;
    return data.userClaims;
  } catch {
    return null;
  }
}
