import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleNodeProxyRequest } from '../server/proxyCore';

export default async function handler(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse,
): Promise<void> {
  await handleNodeProxyRequest(req, res, false);
}
