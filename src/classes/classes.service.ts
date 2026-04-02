import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateClassDto } from '../admin/dto/create-class.dto';
import { GetAdminClassesQueryDto } from '../admin/dto/get-admin-classes-query.dto';
import { UpdateClassDto } from '../admin/dto/update-class.dto';

type TeacherRecord = {
  id: string;
  email: string;
  full_name: string;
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
export class ClassesService {
  constructor(private readonly prismaService: PrismaService) {}

  async getTeacherClasses(teacherId: string) {
    const classes = await this.prismaService.classes.findMany({
      where: {
        teacher_id: teacherId,
      },
      orderBy: {
        created_at: 'desc',
      },
    });

    return classes.map((classItem) => this.mapBasicClass(classItem));
  }

  async createClass(createClassDto: CreateClassDto) {
    const createdClass = await this.prismaService.classes.create({
      data: {
        name: createClassDto.name,
        teacher_id: createClassDto.teacherId,
      },
      include: {
        teachers: true,
      },
    });

    return this.mapClass(createdClass, createdClass.teachers);
  }

  async listClasses(
    query: GetAdminClassesQueryDto,
  ): Promise<PaginatedResponse<ReturnType<ClassesService['mapClass']>>> {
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

  async updateClass(classId: string, updateClassDto: UpdateClassDto) {
    await this.getClassById(classId);

    const updatedClass = await this.prismaService.classes.update({
      where: {
        id: classId,
      },
      data: {
        name: updateClassDto.name,
        teacher_id: updateClassDto.teacherId,
      },
      include: {
        teachers: true,
      },
    });

    return this.mapClass(updatedClass, updatedClass.teachers);
  }

  async deleteClass(classId: string) {
    await this.prismaService.classes.delete({
      where: {
        id: classId,
      },
    });
  }

  async getClassById(classId: string) {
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

  async getOwnedClass(classId: string, teacherId: string) {
    const ownedClass = await this.prismaService.classes.findFirst({
      where: {
        id: classId,
        teacher_id: teacherId,
      },
    });

    if (!ownedClass) {
      const classExists = await this.prismaService.classes.findUnique({
        where: {
          id: classId,
        },
      });

      if (!classExists) {
        throw new NotFoundException('Class not found');
      }

      throw new ForbiddenException('You do not have access to this class');
    }

    return ownedClass;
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

  private mapBasicClass(classItem: ClassRecord) {
    return {
      id: classItem.id,
      name: classItem.name,
      teacherId: classItem.teacher_id,
      createdAt: classItem.created_at,
    };
  }

  private mapClass(classItem: ClassRecord, teacher: TeacherRecord) {
    return {
      ...this.mapBasicClass(classItem),
      teacher: {
        id: teacher.id,
        email: teacher.email,
        fullName: teacher.full_name,
      },
    };
  }
}
