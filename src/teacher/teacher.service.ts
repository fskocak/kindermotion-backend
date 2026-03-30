import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { GetTeacherClassStudentsQueryDto } from './dto/get-teacher-class-students-query.dto';
import { UpdateStudentDto } from './dto/update-student.dto';

type ClassRecord = {
  id: string;
  name: string;
  teacher_id: string;
  created_at: Date;
};

type StudentRecord = {
  id: string;
  class_id: string;
  full_name: string;
  allergies: string | null;
  conditions: string | null;
  medications: string | null;
  medical_notes: string | null;
  created_at: Date;
  updated_at: Date;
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
export class TeacherService {
  constructor(private readonly prismaService: PrismaService) {}

  async getMyClasses(currentUser: AuthUser) {
    const classes = await this.prismaService.classes.findMany({
      where: {
        teacher_id: currentUser.sub,
      },
      orderBy: {
        created_at: 'desc',
      },
    });

    return classes.map((classItem) => this.mapClass(classItem));
  }

  async getStudentsForClass(
    classId: string,
    query: GetTeacherClassStudentsQueryDto,
    currentUser: AuthUser,
  ): Promise<
    {
      class: ReturnType<TeacherService['mapClass']>;
    } & PaginatedResponse<ReturnType<TeacherService['mapStudent']>>
  > {
    const ownedClass = await this.getOwnedClass(classId, currentUser.sub);
    const { page, limit, search } = query;
    const skip = (page - 1) * limit;
    const where = this.buildStudentListWhere(classId, search);

    const [students, total] = await Promise.all([
      this.prismaService.students.findMany({
        where,
        orderBy: {
          full_name: 'asc',
        },
        skip,
        take: limit,
      }),
      this.prismaService.students.count({
        where,
      }),
    ]);

    return {
      class: this.mapClass(ownedClass),
      items: students.map((student) => this.mapStudent(student)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async updateStudent(
    studentId: string,
    updateStudentDto: UpdateStudentDto,
    currentUser: AuthUser,
  ) {
    const existingStudent = await this.prismaService.students.findUnique({
      where: {
        id: studentId,
      },
    });

    if (!existingStudent) {
      throw new NotFoundException('Student not found');
    }

    await this.getOwnedClass(existingStudent.class_id, currentUser.sub);

    const updatedStudent = await this.prismaService.students.update({
      where: {
        id: studentId,
      },
      data: {
        full_name: updateStudentDto.fullName,
        allergies: updateStudentDto.allergies,
        conditions: updateStudentDto.conditions,
        medications: updateStudentDto.medications,
        medical_notes: updateStudentDto.medicalNotes,
      },
    });

    await this.prismaService.teacher_logs.create({
      data: {
        teacher_id: currentUser.sub,
        action: 'UPDATE_STUDENT',
        entity: 'student',
        entity_id: updatedStudent.id,
        details: JSON.stringify({
          updatedFields: Object.keys(updateStudentDto),
        }),
      },
    });

    return this.mapStudent(updatedStudent);
  }

  private async getOwnedClass(classId: string, teacherId: string) {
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

  private buildStudentListWhere(
    classId: string,
    search?: string,
  ): Prisma.studentsWhereInput {
    if (!search) {
      return {
        class_id: classId,
      };
    }

    return {
      class_id: classId,
      OR: [
        {
          full_name: {
            contains: search,
            mode: 'insensitive',
          },
        },
      ],
    };
  }

  private mapClass(classItem: ClassRecord) {
    return {
      id: classItem.id,
      name: classItem.name,
      teacherId: classItem.teacher_id,
      createdAt: classItem.created_at,
    };
  }

  private mapStudent(student: StudentRecord) {
    return {
      id: student.id,
      classId: student.class_id,
      fullName: student.full_name,
      allergies: student.allergies,
      conditions: student.conditions,
      medications: student.medications,
      medicalNotes: student.medical_notes,
      createdAt: student.created_at,
      updatedAt: student.updated_at,
    };
  }
}
