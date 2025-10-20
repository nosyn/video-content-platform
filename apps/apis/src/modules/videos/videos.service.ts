import { Injectable } from '@nestjs/common';
import {
  existsSync,
  mkdirSync,
  createReadStream,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RabbitService } from '../rabbit/rabbit.service';
import { Inject } from '@nestjs/common';

export type VideoMeta = {
  id: string;
  originalName: string; // title
  filename: string;
  size: number;
  createdAt: string;
  status?: string;
  processingStep?: 'VALIDATING' | 'TRANSCODING' | 'METADATA' | null;
  thumbnailUrl?: string | null;
  hlsPath?: string | null;
  isPublic?: boolean;
  views?: number;
  owner?: { id: string; name: string | null; email: string };
};

type DbVideo = {
  id: string;
  title: string;
  filename: string;
  size: number;
  createdAt: Date;
  status: string;
  isPublic: boolean;
  thumbnailUrl?: string | null;
  hlsPath?: string | null;
  owner?: { id: string; name: string | null; email: string } | null;
  views?: number | null;
  processingStep?: VideoMeta['processingStep'];
};
type DbComment = {
  id: string;
  content: string;
  createdAt: Date;
  author: { id: string; name: string | null; email: string };
};

@Injectable()
export class VideosService {
  private storageDir = join(process.cwd(), 'storage', 'videos');

  constructor(
    private prisma: PrismaService,
    @Inject('CacheService')
    private cache: {
      get: <T>(k: string) => Promise<T | null>;
      set: (k: string, v: unknown, ttl?: number) => Promise<void>;
      del: (k: string) => Promise<void>;
    },
    private rabbit: RabbitService
  ) {
    if (!existsSync(this.storageDir)) {
      mkdirSync(this.storageDir, { recursive: true });
    }
  }

  async list(
    search?: string,
    take?: number,
    skip?: number
  ): Promise<VideoMeta[]> {
    const rows = await this.prisma.video.findMany({
      where: {
        isPublic: true,
        status: 'READY',
        ...(search
          ? {
              OR: [
                { title: { contains: search, mode: 'insensitive' } },
                {
                  owner: {
                    is: { name: { contains: search, mode: 'insensitive' } },
                  },
                },
                {
                  owner: {
                    is: { email: { contains: search, mode: 'insensitive' } },
                  },
                },
              ],
            }
          : {}),
      },
      include: { owner: true },
      orderBy: { createdAt: 'desc' },
      take: typeof take === 'number' ? take : undefined,
      skip: typeof skip === 'number' ? skip : undefined,
    });
    return rows.map((r: DbVideo) => ({
      id: r.id,
      originalName: r.title,
      filename: r.filename,
      size: r.size,
      createdAt: r.createdAt.toISOString(),
      status: r.status,
      processingStep:
        (r as unknown as { processingStep?: VideoMeta['processingStep'] })
          .processingStep ?? null,
      thumbnailUrl: r.thumbnailUrl ?? null,
      hlsPath: r.hlsPath ?? null,
      isPublic: r.isPublic,
      views: (r as unknown as { views?: number }).views ?? 0,
      owner: r.owner
        ? { id: r.owner.id, name: r.owner.name, email: r.owner.email }
        : undefined,
    }));
  }

  async listByOwner(
    ownerId: string,
    search?: string,
    take?: number,
    skip?: number
  ): Promise<VideoMeta[]> {
    const rows = await this.prisma.video.findMany({
      where: {
        ownerId,
        ...(search
          ? {
              title: { contains: search, mode: 'insensitive' },
            }
          : {}),
      },
      include: { owner: true },
      orderBy: { createdAt: 'desc' },
      take: typeof take === 'number' ? take : undefined,
      skip: typeof skip === 'number' ? skip : undefined,
    });
    return rows.map((r: DbVideo) => ({
      id: r.id,
      originalName: r.title,
      filename: r.filename,
      size: r.size,
      createdAt: r.createdAt.toISOString(),
      status: r.status,
      processingStep:
        (r as unknown as { processingStep?: VideoMeta['processingStep'] })
          .processingStep ?? null,
      thumbnailUrl: r.thumbnailUrl ?? null,
      hlsPath: r.hlsPath ?? null,
      isPublic: r.isPublic,
      views: (r as unknown as { views?: number }).views ?? 0,
      owner: r.owner
        ? { id: r.owner.id, name: r.owner.name, email: r.owner.email }
        : undefined,
    }));
  }

  async updateVisibility(id: string, ownerId: string, isPublic: boolean) {
    return await this.prisma.video.update({
      where: { id, ownerId },
      data: { isPublic },
    });
  }

  async getById(id: string): Promise<VideoMeta | null> {
    const cacheKey = `video:${id}`;
    const cached = await this.cache.get<VideoMeta>(cacheKey);
    if (cached) return cached;
    const r = await this.prisma.video.findUnique({
      where: { id },
      include: { owner: true },
    });
    if (!r) return null;
    const result = {
      id: r.id,
      originalName: r.title,
      filename: r.filename,
      size: r.size,
      createdAt: r.createdAt.toISOString(),
      status: r.status,
      processingStep:
        (r as unknown as { processingStep?: VideoMeta['processingStep'] })
          .processingStep ?? null,
      thumbnailUrl: r.thumbnailUrl ?? null,
      hlsPath: r.hlsPath ?? null,
      isPublic: r.isPublic,
      views: (r as unknown as { views?: number }).views ?? 0,
      owner: r.owner
        ? { id: r.owner.id, name: r.owner.name, email: r.owner.email }
        : undefined,
    };
    await this.cache.set(cacheKey, result, 60);
    return result;
  }

  async getByTitle(filename: string): Promise<VideoMeta | null> {
    const r = await this.prisma.video.findFirst({ where: { title: filename } });
    if (!r) return null;
    return {
      id: r.id,
      originalName: r.title,
      filename: r.filename,
      size: r.size,
      createdAt: r.createdAt.toISOString(),
      status: r.status,
      thumbnailUrl: r.thumbnailUrl ?? null,
      hlsPath: r.hlsPath ?? null,
    };
  }

  async incrementView(id: string) {
    await this.prisma.video.update({
      where: { id },
      data: { views: { increment: 1 } },
    });
    return { ok: true } as const;
  }

  // Comments
  async getComments(videoId: string) {
    const rows = await this.prisma.comment.findMany({
      where: { videoId },
      include: { author: true },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((c: DbComment) => ({
      id: c.id,
      content: c.content,
      createdAt: c.createdAt.toISOString(),
      author: { id: c.author.id, name: c.author.name, email: c.author.email },
    }));
  }

  async addComment(videoId: string, authorId: string, content: string) {
    const c = await this.prisma.comment.create({
      data: { videoId, authorId, content },
      include: { author: true },
    });
    return {
      id: c.id,
      content: c.content,
      createdAt: c.createdAt.toISOString(),
      author: { id: c.author.id, name: c.author.name, email: c.author.email },
    };
  }

  // Likes
  async like(videoId: string, userId: string) {
    await this.prisma.like.upsert({
      where: { videoId_userId: { videoId, userId } },
      update: {},
      create: { videoId, userId },
    });
    return { ok: true } as const;
  }

  async unlike(videoId: string, userId: string) {
    await this.prisma.like.deleteMany({ where: { videoId, userId } });
    return { ok: true } as const;
  }

  async saveUpload(
    file: Express.Multer.File,
    ownerId: string,
    opts?: { title?: string; description?: string | null; isPublic?: boolean }
  ): Promise<VideoMeta> {
    const id = randomUUID();
    const perVideoDir = join(this.storageDir, id);
    if (!existsSync(perVideoDir)) mkdirSync(perVideoDir, { recursive: true });
    // Keep original file name (sanitize path separators)
    const safeName = file.originalname.replace(/[\\/]/g, '_');
    const destFilename = safeName;
    const destPath = join(perVideoDir, destFilename);
    // Persist buffer directly
    writeFileSync(destPath, file.buffer);
    const size = statSync(destPath).size;
    const normalizedTitle = (opts?.title ?? file.originalname)
      .replace(/\.(mp4)$/i, '')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/_/g, ' ')
      .replace(/-/g, ' ')
      .trim();
    const row = await this.prisma.video.create({
      data: {
        id,
        ownerId,
        title: normalizedTitle,
        description: opts?.description ?? null,
        filename: destFilename,
        size,
        mimeType: file.mimetype,
        status: 'PENDING',
        isPublic: opts?.isPublic ?? true,
      },
    });
    // Invalidate potential list caches (not implemented per-user; simple strategy)
    await this.cache.del('videos:list');
    // Publish processing job to RabbitMQ (topic routing key)
    try {
      await this.rabbit.publish('video.process', { videoId: row.id });
    } catch (e) {
      // Not fatal for upload; processor can pick up via fallback or retry manually
      console.error('Failed to publish RabbitMQ message:', e);
    }
    return {
      id: row.id,
      originalName: row.title,
      filename: row.filename,
      size: row.size,
      createdAt: row.createdAt.toISOString(),
      isPublic: row.isPublic,
    };
  }

  async getFilePath(id: string): Promise<string | null> {
    const row = await this.prisma.video.findUnique({ where: { id } });
    if (!row) return null;
    return join(this.storageDir, row.id, row.filename);
  }

  async createReadStream(id: string) {
    const p = await this.getFilePath(id);
    if (!p) return null;
    return createReadStream(p);
  }

  async getFileStat(id: string) {
    const p = await this.getFilePath(id);
    if (!p) return null;
    return statSync(p);
  }

  async createReadStreamRange(id: string, start: number, end: number) {
    const p = await this.getFilePath(id);
    if (!p) return null;
    return createReadStream(p, { start, end });
  }

  // Filename-based helpers
  private async getFilePathByTitle(filename: string): Promise<string | null> {
    const row = await this.prisma.video.findFirst({
      where: { title: filename },
    });
    if (!row) return null;
    return join(this.storageDir, row.id, row.filename);
  }

  async getFileStatByTitle(filename: string) {
    const p = await this.getFilePathByTitle(filename);
    if (!p) return null;
    return statSync(p);
  }

  async createReadStreamByTitle(filename: string) {
    const p = await this.getFilePathByTitle(filename);
    if (!p) return null;
    return createReadStream(p);
  }

  async createReadStreamRangeByTitle(
    filename: string,
    start: number,
    end: number
  ) {
    const p = await this.getFilePathByTitle(filename);
    if (!p) return null;
    return createReadStream(p, { start, end });
  }
}
