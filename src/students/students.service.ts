import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { GetTeacherClassStudentsQueryDto } from '../teacher/dto/get-teacher-class-students-query.dto';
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
  student_id: number | null;
  name: string | null;
  surname: string | null;
  full_name: string;
  date_of_birth: Date | null;
  allergies: string | null;
  conditions: string | null;
  medications: string | null;
  medical_notes: string | null;
  gender: string | null;
  health_info: string | null;
  guardian_name: string | null;
  guardian_contact_phone: string | null;
  is_active: boolean;
  age: number | null;
  level: string | null;
  image_url: string | null;
  dexterity_score: number;
  balance_score: number;
  coordination_score: number;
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
export class StudentsService {
  constructor(private readonly prismaService: PrismaService) {}

  async getStudentsForClass(
    classItem: ClassRecord,
    query: GetTeacherClassStudentsQueryDto,
  ): Promise<
    {
      class: ReturnType<StudentsService['mapClass']>;
    } & PaginatedResponse<ReturnType<StudentsService['mapStudent']>>
  > {
    const { page, limit, search } = query;
    const skip = (page - 1) * limit;
    const where = this.buildStudentListWhere(classItem.id, search);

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
      class: this.mapClass(classItem),
      items: students.map((student) =>
        this.mapStudent(student, classItem.name),
      ),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async createStudent(
    createStudentDto: CreateStudentDto,
    classItem: ClassRecord,
  ) {
    const resolvedNames = this.resolveStudentNames({
      fullName: createStudentDto.fullName,
      name: createStudentDto.name,
      surname: createStudentDto.surname,
    });
    const dateOfBirth = this.normalizeOptionalDate(
      createStudentDto.dateOfBirth,
    );

    const newStudent = await this.prismaService.students.create({
      data: {
        class_id: createStudentDto.classId,
        student_id: createStudentDto.studentId ?? null,
        name: resolvedNames.name,
        surname: resolvedNames.surname,
        full_name: resolvedNames.fullName,
        date_of_birth: dateOfBirth,
        allergies: this.normalizeOptionalText(createStudentDto.allergies),
        conditions: this.normalizeOptionalText(createStudentDto.conditions),
        medications: this.normalizeOptionalText(createStudentDto.medications),
        medical_notes: this.normalizeOptionalText(
          createStudentDto.medicalNotes,
        ),
        age: this.resolveAge(dateOfBirth, createStudentDto.age),
        gender: this.normalizeOptionalText(createStudentDto.gender),
        health_info: this.normalizeOptionalText(createStudentDto.healthInfo),
        guardian_name: this.normalizeOptionalText(
          createStudentDto.guardianName,
        ),
        guardian_contact_phone: this.normalizeOptionalText(
          createStudentDto.guardianContactPhone,
        ),
        is_active: createStudentDto.isActive ?? true,
      },
    });

    return this.mapStudent(newStudent, classItem.name);
  }

  async updateStudent(
    existingStudent: StudentRecord,
    updateStudentDto: UpdateStudentDto,
    classItem: ClassRecord,
  ) {
    const shouldUpdateNames =
      updateStudentDto.fullName !== undefined ||
      updateStudentDto.name !== undefined ||
      updateStudentDto.surname !== undefined;
    const resolvedNames = shouldUpdateNames
      ? this.resolveStudentNames({
          fullName: updateStudentDto.fullName,
          name: updateStudentDto.name,
          surname: updateStudentDto.surname,
          fallbackFullName: existingStudent.full_name,
          fallbackName: existingStudent.name,
          fallbackSurname: existingStudent.surname,
        })
      : null;

    const updatedStudent = await this.prismaService.students.update({
      where: {
        id: existingStudent.id,
      },
      data: this.buildStudentUpdateData(
        updateStudentDto,
        resolvedNames,
        existingStudent,
      ),
    });

    return this.mapStudent(updatedStudent, classItem.name);
  }

  async deleteStudent(studentId: string) {
    await this.prismaService.students.delete({
      where: {
        id: studentId,
      },
    });
  }

  async getStudentProfile(student: StudentRecord, classItem: ClassRecord) {
    const [activities, milestones] = await Promise.all([
      this.prismaService.student_activities.findMany({
        where: { student_id: student.id },
        orderBy: { date: 'asc' },
        take: 14,
      }),
      this.prismaService.student_milestones.findMany({
        where: { student_id: student.id },
        orderBy: { created_at: 'desc' },
        take: 10,
      }),
    ]);

    return {
      student: this.mapStudent(student, classItem.name),
      activities: activities.map((activity) => ({
        id: activity.id,
        date: activity.date,
        score: activity.score,
      })),
      milestones: milestones.map((milestone) => ({
        id: milestone.id,
        title: milestone.title,
        description: milestone.description,
        iconName: milestone.icon_name,
        variant: milestone.variant,
        createdAt: milestone.created_at,
      })),
    };
  }

  async getStudentById(studentId: string) {
    const student = await this.prismaService.students.findUnique({
      where: {
        id: studentId,
      },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    return student;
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

  private mapStudent(student: StudentRecord, className?: string) {
    return {
      id: student.id,
      classId: student.class_id,
      studentId: student.student_id,
      name: student.name,
      surname: student.surname,
      fullName: student.full_name,
      dateOfBirth: student.date_of_birth,
      allergies: student.allergies,
      conditions: student.conditions,
      medications: student.medications,
      medicalNotes: student.medical_notes,
      healthInfo: student.health_info,
      age: this.resolveAge(student.date_of_birth, student.age),
      gender: student.gender,
      className: className ?? null,
      guardianName: student.guardian_name,
      guardianContactPhone: student.guardian_contact_phone,
      isActive: student.is_active,
      level: student.level,
      imageUrl: student.image_url,
      dexterityScore: student.dexterity_score,
      balanceScore: student.balance_score,
      coordinationScore: student.coordination_score,
      createdAt: student.created_at,
      updatedAt: student.updated_at,
    };
  }

  private normalizeOptionalText(value?: string | null) {
    const trimmedValue = value?.trim();

    return trimmedValue ? trimmedValue : null;
  }

  private normalizeOptionalDate(value?: string) {
    if (!value?.trim()) {
      return null;
    }

    return new Date(value);
  }

  private calculateAge(dateOfBirth: Date | null) {
    if (!dateOfBirth) {
      return null;
    }

    const today = new Date();
    let age = today.getFullYear() - dateOfBirth.getUTCFullYear();
    const monthDifference = today.getMonth() - dateOfBirth.getUTCMonth();

    if (
      monthDifference < 0 ||
      (monthDifference === 0 && today.getDate() < dateOfBirth.getUTCDate())
    ) {
      age -= 1;
    }

    return age >= 0 ? age : null;
  }

  private resolveAge(dateOfBirth: Date | null, fallbackAge?: number | null) {
    return this.calculateAge(dateOfBirth) ?? fallbackAge ?? null;
  }

  private resolveStudentNames(params: {
    fullName?: string;
    name?: string;
    surname?: string;
    fallbackFullName?: string | null;
    fallbackName?: string | null;
    fallbackSurname?: string | null;
  }) {
    const normalizedFullName = params.fullName?.trim();
    const normalizedName = params.name?.trim();
    const normalizedSurname = params.surname?.trim();

    if (normalizedName || normalizedSurname) {
      const fullName =
        [normalizedName, normalizedSurname].filter(Boolean).join(' ') ||
        normalizedFullName ||
        params.fallbackFullName?.trim() ||
        'Unnamed student';

      return {
        fullName,
        name: normalizedName || null,
        surname: normalizedSurname || null,
      };
    }

    const fallbackFullName =
      normalizedFullName ||
      params.fallbackFullName?.trim() ||
      'Unnamed student';
    const [derivedName = '', ...derivedSurnameParts] =
      fallbackFullName.split(/\s+/);
    const derivedSurname = derivedSurnameParts.join(' ');

    return {
      fullName: fallbackFullName,
      name: params.fallbackName?.trim() || derivedName || null,
      surname: params.fallbackSurname?.trim() || derivedSurname || null,
    };
  }

  private buildStudentUpdateData(
    updateStudentDto: UpdateStudentDto,
    resolvedNames: {
      fullName: string;
      name: string | null;
      surname: string | null;
    } | null,
    existingStudent: StudentRecord,
  ): Prisma.studentsUpdateInput {
    const data: Prisma.studentsUpdateInput = {};
    const dateOfBirth =
      updateStudentDto.dateOfBirth !== undefined
        ? this.normalizeOptionalDate(updateStudentDto.dateOfBirth)
        : existingStudent.date_of_birth;

    if (resolvedNames) {
      data.full_name = resolvedNames.fullName;
      data.name = resolvedNames.name;
      data.surname = resolvedNames.surname;
    }

    if (updateStudentDto.studentId !== undefined) {
      data.student_id = updateStudentDto.studentId;
    }

    if (updateStudentDto.dateOfBirth !== undefined) {
      data.date_of_birth = dateOfBirth;
    }

    if (updateStudentDto.allergies !== undefined) {
      data.allergies = this.normalizeOptionalText(updateStudentDto.allergies);
    }

    if (updateStudentDto.conditions !== undefined) {
      data.conditions = this.normalizeOptionalText(updateStudentDto.conditions);
    }

    if (updateStudentDto.medications !== undefined) {
      data.medications = this.normalizeOptionalText(
        updateStudentDto.medications,
      );
    }

    if (updateStudentDto.medicalNotes !== undefined) {
      data.medical_notes = this.normalizeOptionalText(
        updateStudentDto.medicalNotes,
      );
    }

    if (updateStudentDto.age !== undefined) {
      data.age = this.resolveAge(dateOfBirth, updateStudentDto.age);
    } else if (updateStudentDto.dateOfBirth !== undefined) {
      data.age = this.resolveAge(dateOfBirth);
    }

    if (updateStudentDto.gender !== undefined) {
      data.gender = this.normalizeOptionalText(updateStudentDto.gender);
    }

    if (updateStudentDto.healthInfo !== undefined) {
      data.health_info = this.normalizeOptionalText(
        updateStudentDto.healthInfo,
      );
    }

    if (updateStudentDto.guardianName !== undefined) {
      data.guardian_name = this.normalizeOptionalText(
        updateStudentDto.guardianName,
      );
    }

    if (updateStudentDto.guardianContactPhone !== undefined) {
      data.guardian_contact_phone = this.normalizeOptionalText(
        updateStudentDto.guardianContactPhone,
      );
    }

    if (updateStudentDto.isActive !== undefined) {
      data.is_active = updateStudentDto.isActive;
    }

    return data;
  }
}
