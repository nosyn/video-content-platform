import {
  Controller,
  Get,
  Param,
  Post,
  UploadedFile,
  UseInterceptors,
  Res,
  HttpException,
  HttpStatus,
  Req,
  Query,
  Patch,
  Body,
  Delete,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import multer from 'multer';
import type { Request, Response } from 'express';
import { VideosService } from './videos.service';
import { UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Controller('videos')
export class VideosController {
  constructor(private readonly videos: VideosService) {}

  @Get()
  async list(
    @Query('q') q?: string,
    @Query('take') take?: string,
    @Query('skip') skip?: string
  ) {
    const t = take ? parseInt(take, 10) : undefined;
    const s = skip ? parseInt(skip, 10) : undefined;
    return await this.videos.list(q, t, s);
  }

  @Get(':id')
  async get(@Param('id') id: string) {
    const v = await this.videos.getById(id);
    if (!v) throw new HttpException('Not Found', HttpStatus.NOT_FOUND);
    return v;
  }

  @Post('upload')
  @UseGuards(AuthGuard('jwt'))
  @UseInterceptors(FileInterceptor('file', { storage: multer.memoryStorage() }))
  async upload(@UploadedFile() file: Express.Multer.File, @Req() req: Request) {
    if (!file)
      throw new HttpException('File is required', HttpStatus.BAD_REQUEST);
    if (file.mimetype !== 'video/mp4') {
      throw new HttpException('Only mp4 is allowed', HttpStatus.BAD_REQUEST);
    }
    const user = (req as Request & { user: { userId: string } }).user;
    // Optional metadata via multipart fields
    const body = (req.body ?? {}) as Record<string, string | undefined>;
    const isPublic =
      typeof body['isPublic'] !== 'undefined'
        ? body['isPublic'] === 'true' || body['isPublic'] === '1'
        : undefined;
    return await this.videos.saveUpload(file, user.userId, {
      title: body['title'],
      description: (body['description'] as string | undefined) ?? null,
      isPublic,
    });
  }

  @Get(':id/stream')
  async stream(
    @Param('id') id: string,
    @Req() req: Request,
    @Res() res: Response
  ) {
    const stat = await this.videos.getFileStat(id);
    if (!stat) throw new HttpException('Not Found', HttpStatus.NOT_FOUND);
    const total = stat.size;
    const range = req.headers.range as string | undefined;
    if (range) {
      const m = range.match(/bytes=(\d+)-(\d*)/);
      if (m) {
        const start = parseInt(m[1], 10);
        const end = m[2]
          ? parseInt(m[2], 10)
          : Math.min(start + 1024 * 1024 - 1, total - 1);
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Content-Length', String(end - start + 1));
        res.setHeader('Content-Type', 'video/mp4');
        const rs = await this.videos.createReadStreamRange(id, start, end);
        if (!rs) throw new HttpException('Not Found', HttpStatus.NOT_FOUND);
        rs.pipe(res);
        return;
      }
    }
    res.setHeader('Content-Length', String(total));
    res.setHeader('Content-Type', 'video/mp4');
    const rs = await this.videos.createReadStream(id);
    if (!rs) throw new HttpException('Not Found', HttpStatus.NOT_FOUND);
    rs.pipe(res);
  }

  // Update visibility (owner only)
  @Patch(':id/visibility')
  @UseGuards(AuthGuard('jwt'))
  async updateVisibility(
    @Param('id') id: string,
    @Body() body: { isPublic?: boolean },
    @Req() req: Request
  ) {
    const user = (req as Request & { user: { userId: string } }).user;
    if (typeof body?.isPublic !== 'boolean') {
      throw new HttpException(
        'isPublic boolean required',
        HttpStatus.BAD_REQUEST
      );
    }
    try {
      await this.videos.updateVisibility(id, user.userId, body.isPublic);
      return { ok: true } as const;
    } catch {
      throw new HttpException('Forbidden', HttpStatus.FORBIDDEN);
    }
  }

  // Comments
  @Get(':id/comments')
  async getComments(@Param('id') id: string) {
    return await this.videos.getComments(id);
  }

  @Post(':id/comments')
  @UseGuards(AuthGuard('jwt'))
  async addComment(
    @Param('id') id: string,
    @Body() body: { content?: string },
    @Req() req: Request
  ) {
    const user = (req as Request & { user: { userId: string } }).user;
    if (!body?.content || !body.content.trim()) {
      throw new HttpException('content is required', HttpStatus.BAD_REQUEST);
    }
    return await this.videos.addComment(id, user.userId, body.content.trim());
  }

  // Likes
  @Post(':id/like')
  @UseGuards(AuthGuard('jwt'))
  async like(@Param('id') id: string, @Req() req: Request) {
    const user = (req as Request & { user: { userId: string } }).user;
    return await this.videos.like(id, user.userId);
  }

  @Delete(':id/like')
  @UseGuards(AuthGuard('jwt'))
  async unlike(@Param('id') id: string, @Req() req: Request) {
    const user = (req as Request & { user: { userId: string } }).user;
    return await this.videos.unlike(id, user.userId);
  }

  // Views
  @Post(':id/view')
  async addView(@Param('id') id: string) {
    return await this.videos.incrementView(id);
  }
}
