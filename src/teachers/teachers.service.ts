import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTeacherDto } from '../admin/dto/create-teacher.dto';
import { GetAdminTeachersQueryDto } from '../admin/dto/get-admin-teachers-query.dto';
import { UpdateTeacherDto } from '../admin/dto/update-teacher.dto';

type TeacherRecord = {
  id: string;
  email: string;
  full_name: string;
  created_at: Date;
};

type PaginatedResponse<T> = {
  items: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

@Injectable()
export class TeachersService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async createTeacher(createTeacherDto: CreateTeacherDto) {
    await this.ensureEmailIsAvailable(createTeacherDto.email);

    const teacher = await this.prismaService.teachers.create({
      data: {
        email: createTeacherDto.email,
        full_name: createTeacherDto.fullName,
        password_hash: await bcrypt.hash(
          createTeacherDto.password,
          this.configService.getOrThrow<number>('BCRYPT_SALT_ROUNDS'),
        ),
      },
    });

    return this.mapTeacher(teacher);
  }

  async listTeachers(
    query: GetAdminTeachersQueryDto,
  ): Promise<PaginatedResponse<ReturnType<TeachersService['mapTeacher']>>> {
    const page = query.page;
    const limit = query.limit;
    const skip = (page - 1) * limit;
    const where = this.buildTeacherListWhere(query.search);

    const [teachers, total] = await Promise.all([
      this.prismaService.teachers.findMany({
        where,
        orderBy: {
          created_at: 'desc',
        },
        skip,
        take: limit,
      }),
      this.prismaService.teachers.count({
        where,
      }),
    ]);

    return {
      items: teachers.map((teacher) => this.mapTeacher(teacher)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async updateTeacher(teacherId: string, updateTeacherDto: UpdateTeacherDto) {
    await this.getTeacherById(teacherId);
    await this.ensureEmailIsAvailable(updateTeacherDto.email, teacherId);

    const teacher = await this.prismaService.teachers.update({
      where: {
        id: teacherId,
      },
      data: {
        email: updateTeacherDto.email,
        full_name: updateTeacherDto.fullName,
      },
    });

    return this.mapTeacher(teacher);
  }

  async deleteTeacher(teacherId: string) {
    await this.prismaService.teachers.delete({
      where: {
        id: teacherId,
      },
    });
  }

  async getTeacherById(teacherId: string) {
    const teacher = await this.prismaService.teachers.findUnique({
      where: {
        id: teacherId,
      },
    });

    if (!teacher) {
      throw new NotFoundException('Teacher not found');
    }

    return teacher;
  }

  private async ensureEmailIsAvailable(
    email: string,
    excludedTeacherId?: string,
  ) {
    const [existingAdmin, existingTeacher] = await Promise.all([
      this.prismaService.admins.findUnique({
        where: {
          email,
        },
      }),
      this.prismaService.teachers.findUnique({
        where: {
          email,
        },
      }),
    ]);

    if (existingAdmin) {
      throw new ConflictException('Email is already in use');
    }

    if (existingTeacher && existingTeacher.id !== excludedTeacherId) {
      throw new ConflictException('Email is already in use');
    }
  }

  private mapTeacher(teacher: TeacherRecord) {
    return {
      id: teacher.id,
      email: teacher.email,
      fullName: teacher.full_name,
      createdAt: teacher.created_at,
    };
  }

  private buildTeacherListWhere(search?: string): Prisma.teachersWhereInput {
    if (!search) {
      return {};
    }

    const searchVariants = this.buildSearchVariants(search);

    return {
      OR: searchVariants.flatMap((searchVariant) => [
        {
          full_name: {
            contains: searchVariant,
            mode: 'insensitive',
          },
        },
        {
          email: {
            contains: searchVariant,
            mode: 'insensitive',
          },
        },
      ]),
    };
  }

  private buildSearchVariants(search: string) {
    const normalizedSearch = search.trim();
    const defaultLowercaseSearch = normalizedSearch.toLowerCase();
    const turkishLowercaseSearch = normalizedSearch.toLocaleLowerCase('tr-TR');

    return [
      ...new Set([
        normalizedSearch,
        defaultLowercaseSearch,
        normalizedSearch.toUpperCase(),
        turkishLowercaseSearch,
        normalizedSearch.toLocaleUpperCase('tr-TR'),
        defaultLowercaseSearch.toLocaleUpperCase('tr-TR'),
        turkishLowercaseSearch.toUpperCase(),
      ]),
    ].filter(Boolean);
  }
}
