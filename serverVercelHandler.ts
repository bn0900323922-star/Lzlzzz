import type { IncomingMessage, ServerResponse } from 'http';
import { createApiApp } from './serverApiRouter';

type ExpressHandler = ReturnType<typeof createApiApp>;

let cachedApp: ExpressHandler | null = null;
let initError: Error | null = null;

function getApp(): ExpressHandler {
  if (cachedApp) return cachedApp;
  if (initError) throw initError;
  try {
    cachedApp = createApiApp();
    return cachedApp;
  } catch (err) {
    initError = err instanceof Error ? err : new Error(String(err || 'Server initialization failed'));
    throw initError;
  }
}

function normalizeVercelRequestUrl(req: IncomingMessage): void {
  const rawUrl = req.url || '/';
  const [pathnamePart, searchPart = ''] = rawUrl.split('?');
  const params = new URLSearchParams(searchPart);
  const rewrittenPath = params.get('__vercel_path');

  if (rewrittenPath !== null) {
    params.delete('__vercel_path');
    const cleanSub = rewrittenPath.replace(/^\/+/, '');
    const restSearch = params.toString();
    req.url = `/api${cleanSub ? `/${cleanSub}` : ''}${restSearch ? `?${restSearch}` : ''}`;
    return;
  }

  if (!pathnamePart.startsWith('/api')) {
    req.url = `/api${pathnamePart.startsWith('/') ? pathnamePart : `/${pathnamePart}`}${
      searchPart ? `?${searchPart}` : ''
    }`;
  }
}

function sendJsonError(res: ServerResponse, status: number, message: string): void {
  if (res.headersSent || res.writableEnded) return;
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(
    JSON.stringify({
      ok: false,
      code: 'server_error',
      error: message,
      message,
    })
  );
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  try {
    normalizeVercelRequestUrl(req);
    const app = getApp();

    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        res.off('finish', done);
        res.off('close', done);
        res.off('error', onResError);
        resolve();
      };
      const onResError = () => {
        done();
      };

      res.on('finish', done);
      res.on('close', done);
      res.on('error', onResError);

      try {
        (app as unknown as (
          r: IncomingMessage,
          w: ServerResponse,
          next: (err?: unknown) => void
        ) => void)(req, res, (err?: unknown) => {
          if (err) {
            const msg = err instanceof Error ? err.message : String(err || '服务器处理异常');
            sendJsonError(res, 500, msg);
          } else if (!res.headersSent && !res.writableEnded) {
            sendJsonError(res, 404, `未找到 API 路由：${req.url || '/'}`);
          }
          done();
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err || '服务器执行异常');
        sendJsonError(res, 500, msg);
        done();
      }
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err || 'API 代理服务启动失败');
    sendJsonError(res, 500, msg);
  }
}
