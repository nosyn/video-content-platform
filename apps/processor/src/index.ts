import { PrismaClient } from '@prisma/client';
import { execa } from 'execa';
import { join } from 'node:path';
import { existsSync, mkdirSync } from 'node:fs';
import * as amqp from 'amqplib';
import type { ConsumeMessage } from 'amqplib';
import { getConfig } from './config';

const prisma = new PrismaClient();
const cfg = getConfig();
const STORAGE_DIR = cfg.storageDir;
// Outputs will be inside STORAGE_DIR/{id}/processed

async function generateThumbnail(inputPath: string, outputPath: string) {
  // Picks a frame at 00:00:02
  await execa('ffmpeg', [
    '-y',
    '-i',
    inputPath,
    '-ss',
    '00:00:02',
    '-vframes',
    '1',
    '-vf',
    'scale=320:-1',
    outputPath,
  ]);
}

async function generateHls(inputPath: string, outDir: string) {
  await execa('ffmpeg', [
    '-y',
    '-i',
    inputPath,
    '-codec:V',
    'libx264',
    '-codec:a',
    'aac',
    '-start_number',
    '0',
    '-hls_time',
    '4',
    '-hls_list_size',
    '0',
    '-f',
    'hls',
    join(outDir, 'index.m3u8'),
  ]);
}

async function loop() {
  console.log('Video processor started 🚀🚀🚀');
  console.log(`Storage directory: ${STORAGE_DIR}`);

  const RABBITMQ_URL = cfg.rabbit.url;
  if (RABBITMQ_URL) {
    await startRabbitConsumer();
    return;
  }
  throw new Error('RABBITMQ_URL is not set. Processor requires RabbitMQ.');
}

loop().catch((e) => {
  console.error(e);
  process.exit(1);
});

// RabbitMQ integration
async function startRabbitConsumer() {
  const { url, exchange, queue, retryQueue, dlx, dlq, maxRetries, prefetch } =
    cfg.rabbit;

  console.log('[RabbitMQ] Connecting...');
  const conn = await amqp.connect(url as any);
  const ch = await conn.createChannel();
  await ch.prefetch(prefetch);

  // Exchanges
  await ch.assertExchange(exchange, 'topic', { durable: true });
  await ch.assertExchange(dlx, 'direct', { durable: true });

  // Queues
  await ch.assertQueue(queue, {
    durable: true,
    arguments: {
      'x-dead-letter-exchange': dlx,
      'x-dead-letter-routing-key': dlq,
    },
  });
  await ch.assertQueue(retryQueue, {
    durable: true,
    arguments: {
      // After TTL, message goes back to main exchange/queue
      'x-dead-letter-exchange': exchange,
      'x-dead-letter-routing-key': queue,
      'x-message-ttl': 10000, // 10s delay before retry
    },
  });
  await ch.assertQueue(dlq, { durable: true });

  // Bindings
  await ch.bindQueue(queue, exchange, queue);
  await ch.bindQueue(dlq, dlx, dlq);

  console.log('[RabbitMQ] Waiting for messages on', queue);
  ch.consume(
    queue,
    async (msg: ConsumeMessage | null) => {
      if (!msg) return;
      const content = msg.content.toString('utf8');
      let payload: { videoId: string };
      try {
        payload = JSON.parse(content);
      } catch (e) {
        console.error('[RabbitMQ] Invalid JSON payload, NACK to DLQ:', content);
        ch.nack(msg, false, false);
        return;
      }

      const retryCount = Number(
        (msg.properties.headers?.['x-retry'] as any) ?? 0
      );
      try {
        console.log(
          `[RabbitMQ] Received job videoId=${payload.videoId} deliveryTag=${msg.fields?.deliveryTag} retry=${retryCount}`
        );
        const startedAt = Date.now();
        await processVideoById(payload.videoId);
        const tookMs = Date.now() - startedAt;
        ch.ack(msg);
        console.log(
          `[RabbitMQ] Processed videoId=${payload.videoId} successfully in ${tookMs}ms`
        );
      } catch (e) {
        console.error(`[RabbitMQ] Error processing ${payload.videoId}:`, e);
        if (retryCount < maxRetries) {
          // Publish to retry queue with incremented header
          ch.publish('', retryQueue, Buffer.from(JSON.stringify(payload)), {
            persistent: true,
            headers: { 'x-retry': retryCount + 1 },
          });
          ch.ack(msg);
          console.log(
            `[RabbitMQ] Scheduled retry #${retryCount + 1} for ${payload.videoId}`
          );
        } else {
          console.error(
            `[RabbitMQ] Max retries reached for ${payload.videoId}, sending to DLQ`
          );
          ch.nack(msg, false, false);
        }
      }
    },
    { noAck: false }
  );
}

async function processVideoById(id: string) {
  console.log(`[Processor] Starting processing for video ${id}`);
  const video = await prisma.video.findUnique({ where: { id } });
  if (!video) throw new Error('Video not found');
  const baseDir = join(STORAGE_DIR, video.id);
  const inputPath = join(baseDir, video.filename);
  const processedDir = join(baseDir, 'processed');
  const hlsOut = join(processedDir, 'hls');
  if (!existsSync(hlsOut)) mkdirSync(hlsOut, { recursive: true });
  const thumbPath = join(baseDir, 'thumbnail.jpg');

  console.log(`[Processor] -> VALIDATING inputs for ${id}`);
  await prisma.video.update({
    where: { id: video.id },
    data: { status: 'PROCESSING', processingStep: 'VALIDATING' as any },
  });
  await new Promise((r) => setTimeout(r, 500));
  console.log(`[Processor] -> TRANSCODING start for ${id}`);
  await prisma.video.update({
    where: { id: video.id },
    data: { processingStep: 'TRANSCODING' as any },
  });
  console.log(`[Processor]    generating thumbnail at ${thumbPath}`);
  await generateThumbnail(inputPath, thumbPath);
  console.log(`[Processor]    generating HLS at ${hlsOut}`);
  await generateHls(inputPath, hlsOut);
  console.log(`[Processor] -> METADATA update for ${id}`);
  await prisma.video.update({
    where: { id: video.id },
    data: { processingStep: 'METADATA' as any },
  });
  await new Promise((r) => setTimeout(r, 300));
  const finalThumbUrl = `/assets/${video.id}/thumbnail.jpg`;
  const finalHlsPath = `/assets/${video.id}/processed/hls/index.m3u8`;
  console.log(
    `[Processor] -> FINALIZING ${id} status=READY thumbnail=${finalThumbUrl} hls=${finalHlsPath}`
  );
  await prisma.video.update({
    where: { id: video.id },
    data: {
      status: 'READY',
      processingStep: null,
      thumbnailUrl: finalThumbUrl,
      hlsPath: finalHlsPath,
    },
  });
  console.log(`[Processor] Completed processing for video ${id}`);
}
