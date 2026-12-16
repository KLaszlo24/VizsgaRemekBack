import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthenticatedUser } from './auth.types.js';
import { containsProfanity } from '../common/profanity.js';
import { BadRequestException } from '@nestjs/common';

const scrypt = promisify(scryptCallback);
const publicUser = {
  id: true,
  email: true,
  username: true,
  communityName: true,
  avatarUrl: true,
  createdAt: true,
} as const;

@Injectable()
export class AuthService {
  private readonly jwtSecret: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.jwtSecret = config.get<string>('JWT_SECRET') ?? 'local-development-secret-change-before-deploying';
  }

  async register(input: {
    email: string;
    username: string;
    password: string;
    communityName?: string;
    avatarUrl?: string;
  }) {
    if (containsProfanity(input.username) || (input.communityName && containsProfanity(input.communityName))) {
      throw new BadRequestException('A profil nem tartalmazhat sértő vagy trágár kifejezést.');
    }
    const passwordHash = await this.hashPassword(input.password);

    try {
      const user = await this.prisma.user.create({
        data: {
          email: input.email.toLowerCase(),
          username: input.username,
          passwordHash,
          communityName: input.communityName,
          avatarUrl: input.avatarUrl,
        },
        select: publicUser,
      });
      return this.createSession(user);
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new ConflictException('Az e-mail-cím vagy a felhasználónév már használatban van.');
      }
      throw error;
    }
  }

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!user || !(await this.verifyPassword(password, user.passwordHash))) {
      throw new UnauthorizedException('Hibás e-mail-cím vagy jelszó.');
    }

    const { passwordHash: _passwordHash, ...safeUser } = user;
    return this.createSession(safeUser);
  }

  private verifyToken(token: string): Pick<AuthenticatedUser, 'id' | 'email' | 'username'> {
    try {
      const [encodedHeader, encodedPayload, signature, extra] = token.split('.');
      if (!encodedHeader || !encodedPayload || !signature || extra !== undefined) {
        throw new Error('Malformed token');
      }

      const unsigned = `${encodedHeader}.${encodedPayload}`;
      const expected = this.sign(unsigned);
      const actualBuffer = Buffer.from(signature);
      const expectedBuffer = Buffer.from(expected);
      if (
        actualBuffer.length !== expectedBuffer.length ||
        !timingSafeEqual(actualBuffer, expectedBuffer)
      ) {
        throw new Error('Invalid signature');
      }

      const payload = JSON.parse(
        Buffer.from(encodedPayload, 'base64url').toString('utf8'),
      ) as AuthenticatedUser & { exp: number };
      if (!payload.id || !payload.email || !payload.username || payload.exp <= Date.now() / 1000) {
        throw new Error('Expired or invalid token');
      }
      return { id: payload.id, email: payload.email, username: payload.username };
    } catch {
      throw new UnauthorizedException('Érvénytelen vagy lejárt bejelentkezési token.');
    }
  }

  async authenticateToken(token: string): Promise<AuthenticatedUser> {
    const claims = this.verifyToken(token);
    const user = await this.prisma.user.findUnique({
      where: { id: claims.id },
      select: { id: true, email: true, username: true, role: true, isBanned: true },
    });
    if (!user || user.isBanned) {
      throw new ForbiddenException('A fiók nem használható, mert le van tiltva.');
    }
    return { id: user.id, email: user.email, username: user.username, role: user.role };
  }

  private createSession(user: {
    id: number;
    email: string;
    username: string;
    communityName?: string;
    avatarUrl?: string | null;
    createdAt?: Date;
  }) {
    const expiresAt = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7;
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({ sub: user.id, id: user.id, email: user.email, username: user.username, exp: expiresAt }),
    ).toString('base64url');
    const unsigned = `${header}.${payload}`;
    return {
      accessToken: `${unsigned}.${this.sign(unsigned)}`,
      tokenType: 'Bearer',
      expiresIn: 60 * 60 * 24 * 7,
      user,
    };
  }

  private sign(value: string) {
    return createHmac('sha256', this.jwtSecret).update(value).digest('base64url');
  }

  private async hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16).toString('hex');
    const derivedKey = (await scrypt(password, salt, 64)) as Buffer;
    return `${salt}:${derivedKey.toString('hex')}`;
  }

  private async verifyPassword(password: string, storedHash: string): Promise<boolean> {
    const [salt, keyHex] = storedHash.split(':');
    if (!salt || !keyHex) return false;
    const expected = Buffer.from(keyHex, 'hex');
    const actual = (await scrypt(password, salt, expected.length)) as Buffer;
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }

  private isUniqueViolation(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
  }
}
