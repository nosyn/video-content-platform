import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as amqp from 'amqplib';

@Injectable()
export class RabbitService implements OnModuleInit, OnModuleDestroy {
  private conn: unknown = null;
  private ch: unknown = null;
  private exchange = 'video.topic';
  private url = '';

  constructor(private readonly config: ConfigService) {}

  async onModuleInit() {
    this.url = this.config.get<string>('RABBITMQ_URL') || '';
    this.exchange =
      this.config.get<string>('RABBITMQ_EXCHANGE') || 'video.topic';
    if (!this.url) {
      return;
    }
    const conn = await amqp.connect(this.url);
    const ch = await conn.createChannel();
    await ch.assertExchange(this.exchange, 'topic', { durable: true });
    this.conn = conn;
    this.ch = ch;
  }

  async publish(routingKey: string, payload: unknown) {
    const ch = this.ch as amqp.Channel | null;
    if (!ch || !this.exchange) return false;
    const body = Buffer.from(JSON.stringify(payload));
    return ch.publish(this.exchange, routingKey, body, { persistent: true });
  }

  async onModuleDestroy() {
    const ch = this.ch as amqp.Channel | null;
    const conn = this.conn as unknown as { close: () => Promise<void> } | null;
    try {
      await ch?.close();
    } catch (e) {
      console.warn('RabbitService: error closing channel', e);
    }
    try {
      await conn?.close();
    } catch (e) {
      console.warn('RabbitService: error closing connection', e);
    }
    this.ch = null;
    this.conn = null;
  }
}
