import 'dotenv/config';
import { faker } from '@faker-js/faker/locale/hu';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../generated/prisma/client.js';
import { randomBytes, scrypt as scryptCallback } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
const demoPassword = process.env['DEMO_PASSWORD'] ?? 'Demo1234!';
const connectionUrl = process.env['DATABASE_URL'];
const dbName = process.env['DATABASE_DB'] ?? 'kozossegi_programok';
const parsedUrl = connectionUrl ? new URL(connectionUrl) : undefined;

if (process.env['NODE_ENV'] === 'production' && process.env['ALLOW_PRODUCTION_SEED'] !== 'true') {
  throw new Error('Production adatbázis seedelése le van tiltva.');
}
if (
  process.env['NODE_ENV'] === 'production' &&
  (!process.env['ADMIN_PASSWORD'] || process.env['ADMIN_PASSWORD'] === 'admin123')
) {
  throw new Error('Production seedhez egyedi ADMIN_PASSWORD szükséges.');
}

const adapter = new PrismaMariaDb({
  host: parsedUrl?.hostname ?? process.env['DATABASE_HOST'] ?? '127.0.0.1',
  user: parsedUrl ? decodeURIComponent(parsedUrl.username) : process.env['DATABASE_USER'] ?? 'root',
  password: parsedUrl
    ? decodeURIComponent(parsedUrl.password)
    : process.env['DATABASE_PASSWORD'] ?? '',
  port: Number(parsedUrl?.port || process.env['DATABASE_PORT'] || 3306),
  database: parsedUrl
    ? decodeURIComponent(parsedUrl.pathname.slice(1))
    : dbName,
});
const prisma = new PrismaClient({ adapter });
faker.seed(20261216);

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const key = (await scrypt(password, salt, 64)) as Buffer;
  return `${salt}:${key.toString('hex')}`;
}

async function main() {
  const passwordHash = await hashPassword(demoPassword);
  const adminPasswordHash = await hashPassword(process.env['ADMIN_PASSWORD'] ?? 'admin123');
  await prisma.user.upsert({
    where: { email: 'admin@gmail.com' },
    update: { username: 'admin', communityName: 'Admin', passwordHash: adminPasswordHash, role: 'ADMIN' },
    create: { email: 'admin@gmail.com', username: 'admin', communityName: 'Admin', passwordHash: adminPasswordHash, role: 'ADMIN' },
  });

  const categories = [
    'Sport & Mozgás', 'Wellness', 'Kikapcsolódás', 'Természet',
    'Tánc', 'Zene', 'Film & mozi', 'Kultúra', 'Gasztronómia', 'Főzés',
    'Kézműves', 'Fotózás', 'Könyvklub', 'Társasjáték', 'Technológia',
    'Oktatás', 'Nyelvtanulás', 'Önkéntesség', 'Családi program', 'Gyerekprogram',
    'Állatbarát', 'Városnézés', 'Kerékpározás', 'Futás',
  ];
  for (const name of categories) {
    await prisma.eventCategory.upsert({
      where: { name },
      update: { isActive: true },
      create: { name },
    });
  }

  const organizer = await prisma.user.upsert({
    where: { email: 'tamas@example.com' },
    update: {
      username: 'tamas',
      communityName: 'Mozgás Közösség',
      passwordHash,
    },
    create: {
      email: 'tamas@example.com',
      username: 'tamas',
      communityName: 'Mozgás Közösség',
      passwordHash,
    },
  });

  const attendees = [];
  const communities = ['Mozgás Közösség', 'Szabadidő Közösség', 'Természetjárók Közösség'];

  for (let index = 0; index < 20; index += 1) {
    const number = String(index + 1).padStart(2, '0');
    const firstName = faker.person
      .firstName()
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase();
    const username = `${firstName}${number}`;
    const communityName = faker.helpers.arrayElement(communities);
    const attendee = await prisma.user.upsert({
      where: { email: `demo${number}@example.com` },
      update: { username, communityName, passwordHash },
      create: {
        email: `demo${number}@example.com`,
        username,
        communityName,
        passwordHash,
      },
    });
    attendees.push(attendee);
  }

  const now = Date.now();
  const eventSeeds = [
    {
      title: 'Foci est',
      description: 'Barátságos focizás minden szinten. Hozz magaddal sportcipőt és jókedvet!',
      imageUrl: 'https://images.unsplash.com/photo-1579952363873-27f3bade9f55?auto=format&fit=crop&w=1200&q=85',
      category: 'Sport & Mozgás',
      startsAt: new Date(now + 2 * 60 * 60 * 1000),
      endsAt: new Date(now + 4 * 60 * 60 * 1000),
      location: 'Városligeti műfüves pálya',
      capacity: 20,
      price: 0,
      attendees: 12,
    },
    {
      title: 'Jóga a Margit-szigeten',
      description: 'Közös szabadtéri jógaóra kezdőknek és haladóknak, a sziget nyugodt zöld környezetében.',
      imageUrl: 'https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=1200&q=85',
      category: 'Wellness',
      startsAt: new Date(now + 1 * 24 * 60 * 60 * 1000),
      endsAt: new Date(now + 1 * 24 * 60 * 60 * 1000 + 75 * 60 * 1000),
      location: 'Margit-sziget, Nagyrét',
      capacity: 25,
      price: 0,
      attendees: 15,
    },
    {
      title: 'Társasjáték este',
      description: 'Ismerkedj meg új társasjátékokkal és játssz egy jót egy barátságos közösségben.',
      imageUrl: 'https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=1200&q=85',
      category: 'Kikapcsolódás',
      startsAt: new Date(now + 2 * 24 * 60 * 60 * 1000),
      endsAt: new Date(now + 2 * 24 * 60 * 60 * 1000 + 3 * 60 * 60 * 1000),
      location: 'Közösségi Pont, 1052 Budapest',
      capacity: 25,
      price: 1500,
      attendees: 10,
    },
    {
      title: 'Túra a Pilisben',
      description: 'Közös túra a Pilis erdei ösvényein. Kényelmes túracipő, víz és réteges öltözet ajánlott.',
      imageUrl: 'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=1200&q=85',
      category: 'Természet',
      startsAt: new Date(now + 4 * 24 * 60 * 60 * 1000),
      endsAt: new Date(now + 4 * 24 * 60 * 60 * 1000 + 6 * 60 * 60 * 1000),
      location: 'Találkozó: Hűvösvölgy',
      capacity: 25,
      price: 0,
      attendees: 18,
    },
  ];

  const demoUserIds = attendees.map(({ id }) => id);
  const events = [];

  for (const seed of eventSeeds) {
    const { attendees: attendeeCount, ...eventData } = seed;
    const existing = await prisma.event.findFirst({
      where: { organizerId: organizer.id, title: eventData.title },
      select: { id: true },
    });
    const event = existing
      ? await prisma.event.update({ where: { id: existing.id }, data: eventData })
      : await prisma.event.create({ data: { ...eventData, organizerId: organizer.id } });

    await prisma.eventRegistration.deleteMany({
      where: { eventId: event.id, userId: { in: demoUserIds } },
    });
    for (const attendee of attendees.slice(0, attendeeCount)) {
      await prisma.eventRegistration.upsert({
        where: { eventId_userId: { eventId: event.id, userId: attendee.id } },
        update: {},
        create: { eventId: event.id, userId: attendee.id },
      });
    }
    events.push(event);
  }

  const sampleUserId = attendees[0]!.id;
  for (const event of events.slice(0, 3)) {
    await prisma.eventBookmark.upsert({
      where: { eventId_userId: { eventId: event.id, userId: sampleUserId } },
      update: {},
      create: { eventId: event.id, userId: sampleUserId },
    });
  }

  console.log(`Seed kész: ${events.length} program, ${attendees.length + 1} demo felhasználó.`);
  console.log('Admin: admin@gmail.com');
  console.log(`Admin jelszó: ${process.env['ADMIN_PASSWORD'] ?? 'admin123'}`);
  console.log('Szervező: tamas@example.com');
  console.log('Résztvevő: demo01@example.com');
  console.log(`Jelszó mindkét fiókhoz: ${demoPassword}`);
}

main()
  .catch((error: unknown) => {
    console.error('A seedelés nem sikerült:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
