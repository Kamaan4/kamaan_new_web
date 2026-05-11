import type { Request, Response } from 'express';
import { config } from './config.js';

export function applyJsonCors(res: Response, methods: string, headers = 'Content-Type, Authorization'): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', config.corsOrigin);
  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader('Access-Control-Allow-Headers', headers);
}

export function handleOptions(req: Request, res: Response, methods: string, headers?: string): boolean {
  if (req.method === 'OPTIONS') {
    applyJsonCors(res, methods, headers ?? 'Content-Type, Authorization');
    res.status(204).end();
    return true;
  }
  return false;
}
