import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { ClassesService } from '../classes/classes.service';
import { StudentsService } from '../students/students.service';
import { CreateStudentDto } from '../students/dto/create-student.dto';
import { GetTeacherClassStudentsQueryDto } from './dto/get-teacher-class-students-query.dto';
import { UpdateStudentDto } from '../students/dto/update-student.dto';

@Injectable()
export class TeacherService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly classesService: ClassesService,
    private readonly studentsService: StudentsService,
  ) {}

  async getMyClasses(currentUser: AuthUser) {
    return this.classesService.getTeacherClasses(currentUser.sub);
  }

  async getStudentsForClass(
    classId: string,
    query: GetTeacherClassStudentsQueryDto,
    currentUser: AuthUser,
  ) {
    const ownedClass = await this.classesService.getOwnedClass(
      classId,
      currentUser.sub,
    );

    return this.studentsService.getStudentsForClass(ownedClass, query);
  }

  async createStudent(
    createStudentDto: CreateStudentDto,
    currentUser: AuthUser,
  ) {
    const ownedClass = await this.classesService.getOwnedClass(
      createStudentDto.classId,
      currentUser.sub,
    );
    const newStudent = await this.studentsService.createStudent(
      createStudentDto,
      ownedClass,
    );

    await this.prismaService.teacher_logs.create({
      data: {
        teacher_id: currentUser.sub,
        action: 'CREATE_STUDENT',
        entity: 'student',
        entity_id: newStudent.id,
        details: JSON.stringify({
          fullName: newStudent.fullName,
          classId: createStudentDto.classId,
        }),
      },
    });

    return newStudent;
  }

  async updateStudent(
    studentId: string,
    updateStudentDto: UpdateStudentDto,
    currentUser: AuthUser,
  ) {
    const existingStudent = await this.studentsService.getStudentById(studentId);
    const ownedClass = await this.classesService.getOwnedClass(
      existingStudent.class_id,
      currentUser.sub,
    );
    const updatedStudent = await this.studentsService.updateStudent(
      existingStudent,
      updateStudentDto,
      ownedClass,
    );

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

    return updatedStudent;
  }

  async deleteStudent(studentId: string, currentUser: AuthUser) {
    const existingStudent = await this.studentsService.getStudentById(studentId);

    await this.classesService.getOwnedClass(existingStudent.class_id, currentUser.sub);
    await this.studentsService.deleteStudent(studentId);

    await this.prismaService.teacher_logs.create({
      data: {
        teacher_id: currentUser.sub,
        action: 'DELETE_STUDENT',
        entity: 'student',
        entity_id: studentId,
        details: JSON.stringify({
          classId: existingStudent.class_id,
          fullName: existingStudent.full_name,
        }),
      },
    });

    return {
      success: true,
    };
  }

  async getStudentProfile(studentId: string, currentUser: AuthUser) {
    const student = await this.studentsService.getStudentById(studentId);
    const ownedClass = await this.classesService.getOwnedClass(
      student.class_id,
      currentUser.sub,
    );

    return this.studentsService.getStudentProfile(student, ownedClass);
  }
}
