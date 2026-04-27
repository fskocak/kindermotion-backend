import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import { Role } from './enums/role.enum';

describe('AuthService', () => {
  let service: AuthService;
  let prismaService: {
    admins: { findUnique: jest.Mock };
    teachers: { findUnique: jest.Mock };
  };
  let jwtService: { signAsync: jest.Mock };

  beforeEach(async () => {
    prismaService = {
      admins: {
        findUnique: jest.fn(),
      },
      teachers: {
        findUnique: jest.fn(),
      },
    };
    jwtService = {
      signAsync: jest.fn().mockResolvedValue('signed-token'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: PrismaService,
          useValue: prismaService,
        },
        {
          provide: JwtService,
          useValue: jwtService,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('signs an admin access token with the role claim', async () => {
    const passwordHash = await bcrypt.hash('StrongPass123', 4);

    prismaService.admins.findUnique.mockResolvedValue({
      id: 'admin-1',
      email: 'admin@kindermotion.local',
      full_name: 'System Admin',
      password_hash: passwordHash,
      created_at: new Date('2026-03-30T00:00:00.000Z'),
    });

    const result = await service.loginAdmin({
      email: 'admin@kindermotion.local',
      password: 'StrongPass123',
    });

    expect(jwtService.signAsync).toHaveBeenCalledWith({
      sub: 'admin-1',
      email: 'admin@kindermotion.local',
      role: Role.ADMIN,
    });
    expect(result).toMatchObject({
      accessToken: 'signed-token',
      tokenType: 'Bearer',
      user: {
        id: 'admin-1',
        email: 'admin@kindermotion.local',
        fullName: 'System Admin',
        role: Role.ADMIN,
      },
    });
  });
});
