import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { Role } from './enums/role.enum';
import type { AuthUser } from './interfaces/auth-user.interface';

type UserRecord = {
  id: string;
  email: string;
  full_name: string;
  password_hash: string;
  created_at: Date;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async loginAdmin(loginDto: LoginDto) {
    const admin = await this.prismaService.admins.findUnique({
      where: {
        email: loginDto.email,
      },
    });

    return this.buildLoginResponse(admin, loginDto.password, Role.ADMIN);
  }

  async loginTeacher(loginDto: LoginDto) {
    const teacher = await this.prismaService.teachers.findUnique({
      where: {
        email: loginDto.email,
      },
    });

    return this.buildLoginResponse(teacher, loginDto.password, Role.TEACHER);
  }

  async getCurrentUser(user: AuthUser) {
    if (user.role === Role.ADMIN) {
      const admin = await this.prismaService.admins.findUnique({
        where: {
          id: user.sub,
        },
      });

      if (!admin) {
        throw new UnauthorizedException('User no longer exists');
      }

      return this.mapUser(admin, Role.ADMIN);
    }

    const teacher = await this.prismaService.teachers.findUnique({
      where: {
        id: user.sub,
      },
    });

    if (!teacher) {
      throw new UnauthorizedException('User no longer exists');
    }

    return this.mapUser(teacher, Role.TEACHER);
  }

  private async buildLoginResponse(
    user: UserRecord | null,
    password: string,
    role: Role,
  ) {
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload: AuthUser = {
      sub: user.id,
      email: user.email,
      role,
    };

    return {
      accessToken: await this.jwtService.signAsync(payload),
      tokenType: 'Bearer',
      user: this.mapUser(user, role),
    };
  }

  private mapUser(user: UserRecord, role: Role) {
    return {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      role,
      createdAt: user.created_at,
    };
  }
}
