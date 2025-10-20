import { join } from 'node:path';

export type ProcessorConfig = {
  storageDir: string;
  rabbit: {
    url: string;
    exchange: string;
    queue: string;
    retryQueue: string;
    dlx: string;
    dlq: string;
    maxRetries: number;
    prefetch: number;
  };
};

export function getConfig(): ProcessorConfig {
  const storageDir =
    process.env.STORAGE_DIR ||
    join(process.cwd(), '..', 'apis', 'storage', 'videos');
  return {
    storageDir,
    rabbit: {
      url: process.env.RABBITMQ_URL || '',
      exchange: process.env.RABBITMQ_EXCHANGE || 'video.topic',
      queue: process.env.RABBITMQ_QUEUE || 'video.process',
      retryQueue: process.env.RABBITMQ_RETRY_QUEUE || 'video.process.retry',
      dlx: process.env.RABBITMQ_DLX || 'video.dlx',
      dlq: process.env.RABBITMQ_DLQ || 'video.process.dlq',
      maxRetries: Number(process.env.RABBITMQ_MAX_RETRIES || 5),
      prefetch: Number(process.env.RABBITMQ_PREFETCH || 1),
    },
  };
}
