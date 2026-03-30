import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { Role } from '../auth/enums/role.enum';
import { CreateClassDto } from './dto/create-class.dto';
import { CreateTeacherDto } from './dto/create-teacher.dto';
import { GetAdminClassesQueryDto } from './dto/get-admin-classes-query.dto';
import { GetAdminTeachersQueryDto } from './dto/get-admin-teachers-query.dto';
import { UpdateClassDto } from './dto/update-class.dto';
import { UpdateTeacherDto } from './dto/update-teacher.dto';

type TeacherRecord = {
  id: string;
  email: string;
  full_name: string;
  created_at: Date;
};

type ClassRecord = {
  id: string;
  name: string;
  teacher_id: string;
  created_at: Date;
};

type ClassWithTeacherRecord = ClassRecord & {
  teachers: TeacherRecord;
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
export class AdminService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async createTeacher(createTeacherDto: CreateTeacherDto, currentUser: AuthUser) {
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

    await this.createAdminLog(currentUser.sub, {
      action: 'CREATE_TEACHER',
      entity: 'teacher',
      entityId: teacher.id,
      details: {
        email: teacher.email,
      },
    });

    return this.mapTeacher(teacher);
  }

  async listTeachers(
    query: GetAdminTeachersQueryDto,
  ): Promise<PaginatedResponse<ReturnType<AdminService['mapTeacher']>>> {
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

  async updateTeacher(
    teacherId: string,
    updateTeacherDto: UpdateTeacherDto,
    currentUser: AuthUser,
  ) {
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

    await this.createAdminLog(currentUser.sub, {
      action: 'UPDATE_TEACHER',
      entity: 'teacher',
      entityId: teacher.id,
      details: {
        email: teacher.email,
      },
    });

    return this.mapTeacher(teacher);
  }

  async deleteTeacher(teacherId: string, currentUser: AuthUser) {
    const teacher = await this.getTeacherById(teacherId);

    await this.prismaService.teachers.delete({
      where: {
        id: teacherId,
      },
    });

    await this.createAdminLog(currentUser.sub, {
      action: 'DELETE_TEACHER',
      entity: 'teacher',
      entityId: teacher.id,
      details: {
        email: teacher.email,
      },
    });
  }

  async createClass(createClassDto: CreateClassDto, currentUser: AuthUser) {
    const teacher = await this.getTeacherById(createClassDto.teacherId);

    const createdClass = await this.prismaService.classes.create({
      data: {
        name: createClassDto.name,
        teacher_id: createClassDto.teacherId,
      },
    });

    await this.createAdminLog(currentUser.sub, {
      action: 'CREATE_CLASS',
      entity: 'class',
      entityId: createdClass.id,
      details: {
        teacherId: createClassDto.teacherId,
        name: createClassDto.name,
      },
    });

    return this.mapClass(createdClass, teacher);
  }

  async listClasses(
    query: GetAdminClassesQueryDto,
  ): Promise<PaginatedResponse<ReturnType<AdminService['mapClass']>>> {
    const page = query.page;
    const limit = query.limit;
    const skip = (page - 1) * limit;
    const where = this.buildClassListWhere(query);

    const [classes, total] = await Promise.all([
      this.prismaService.classes.findMany({
        where,
        orderBy: {
          created_at: 'desc',
        },
        include: {
          teachers: true,
        },
        skip,
        take: limit,
      }),
      this.prismaService.classes.count({
        where,
      }),
    ]);

    return {
      items: classes.map((classItem) =>
        this.mapClass(classItem, classItem.teachers),
      ),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async updateClass(
    classId: string,
    updateClassDto: UpdateClassDto,
    currentUser: AuthUser,
  ) {
    await this.getClassById(classId);
    const teacher = await this.getTeacherById(updateClassDto.teacherId);

    const updatedClass = await this.prismaService.classes.update({
      where: {
        id: classId,
      },
      data: {
        name: updateClassDto.name,
        teacher_id: updateClassDto.teacherId,
      },
    });

    await this.createAdminLog(currentUser.sub, {
      action: 'UPDATE_CLASS',
      entity: 'class',
      entityId: updatedClass.id,
      details: {
        teacherId: updateClassDto.teacherId,
        name: updateClassDto.name,
      },
    });

    return this.mapClass(updatedClass, teacher);
  }

  async deleteClass(classId: string, currentUser: AuthUser) {
    const classItem = await this.getClassById(classId);

    await this.prismaService.classes.delete({
      where: {
        id: classId,
      },
    });

    await this.createAdminLog(currentUser.sub, {
      action: 'DELETE_CLASS',
      entity: 'class',
      entityId: classItem.id,
      details: {
        teacherId: classItem.teacher_id,
        name: classItem.name,
      },
    });
  }

  async listAdminLogs() {
    const logs = await this.prismaService.admin_logs.findMany({
      orderBy: {
        created_at: 'desc',
      },
      include: {
        admins: true,
      },
    });

    return logs.map((log) => ({
      id: log.id,
      action: log.action,
      entity: log.entity,
      entityId: log.entity_id,
      details: this.parseDetails(log.details),
      createdAt: log.created_at,
      admin: log.admins
        ? {
            id: log.admins.id,
            email: log.admins.email,
            fullName: log.admins.full_name,
            role: Role.ADMIN,
          }
        : null,
    }));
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

  private async getTeacherById(teacherId: string) {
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

  private async getClassById(classId: string) {
    const classItem = await this.prismaService.classes.findUnique({
      where: {
        id: classId,
      },
    });

    if (!classItem) {
      throw new NotFoundException('Class not found');
    }

    return classItem;
  }

  private async createAdminLog(
    adminId: string,
    input: {
      action: string;
      entity: string;
      entityId?: string;
      details?: Record<string, string>;
    },
  ) {
    await this.prismaService.admin_logs.create({
      data: {
        admin_id: adminId,
        action: input.action,
        entity: input.entity,
        entity_id: input.entityId,
        details: input.details ? JSON.stringify(input.details) : null,
      },
    });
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

    return {
      OR: [
        {
          full_name: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          email: {
            contains: search,
            mode: 'insensitive',
          },
        },
      ],
    };
  }

  private buildClassListWhere(
    query: GetAdminClassesQueryDto,
  ): Prisma.classesWhereInput {
    const { search, teacherId } = query;
    const where: Prisma.classesWhereInput = teacherId
      ? {
          teacher_id: teacherId,
        }
      : {};

    if (!search) {
      return where;
    }

    return {
      AND: [
        where,
        {
          OR: [
            {
              name: {
                contains: search,
                mode: 'insensitive',
              },
            },
            {
              teachers: {
                is: {
                  full_name: {
                    contains: search,
                    mode: 'insensitive',
                  },
                },
              },
            },
            {
              teachers: {
                is: {
                  email: {
                    contains: search,
                    mode: 'insensitive',
                  },
                },
              },
            },
          ],
        },
      ],
    };
  }

  private mapClass(classItem: ClassRecord, teacher: TeacherRecord) {
    return {
      id: classItem.id,
      name: classItem.name,
      teacherId: classItem.teacher_id,
      createdAt: classItem.created_at,
      teacher: {
        id: teacher.id,
        email: teacher.email,
        fullName: teacher.full_name,
      },
    };
  }

  private parseDetails(details: string | null) {
    if (!details) {
      return null;
    }

    try {
      return JSON.parse(details) as Record<string, string>;
    } catch {
      return details;
    }
  }
}
