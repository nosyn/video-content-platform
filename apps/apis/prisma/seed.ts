import { PrismaClient, VideoStatus } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const email = 'demo@example.com';
  const password = 'password';
  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      password: passwordHash,
      name: 'Demo User',
    },
  });

  // Create a few mock videos linked to the demo user
  // Note: filenames here are placeholders; upload real files via the UI to stream/process.
  const videosData = [
    {
      title: 'Sample Video 1',
      description: 'Pending processing',
      filename: 'sample1.mp4',
      size: 0,
      mimeType: 'video/mp4',
      status: VideoStatus.PENDING,
    },
    {
      title: 'Sample Video 2',
      description: 'Currently processing',
      filename: 'sample2.mp4',
      size: 0,
      mimeType: 'video/mp4',
      status: VideoStatus.PROCESSING,
    },
  ];

  for (const v of videosData) {
    await prisma.video.create({
      data: {
        ...v,
        ownerId: user.id,
      },
    });
  }

  console.log('Seed complete. Demo user:', email, 'password:', password);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
