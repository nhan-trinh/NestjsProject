import { Column, CreateDateColumn, Entity, Index, ManyToMany, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { TodoList } from '../../todo/entities/todo-list.entity';
import { TodoItem } from '../../todo/entities/todo-item.entity';
import { TodoComment } from '../../todo/entities/todo-comment.entity';

export enum UserRole {
  ADMIN = 'ADMIN',
  USER = 'USER',
}

@Entity()
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 120 })
  displayName: string;

  @Index({ unique: true })
  @Column({ length: 200 })
  email: string;

  @Column({ select: false })
  password: string;

  @Column({ type: 'enum', enum: UserRole, default: UserRole.USER })
  role: UserRole;

  @Column({ type: 'varchar', length: 255, nullable: true, select: false })
  refreshTokenHash?: string | null;

  @OneToMany(() => TodoList, (list) => list.owner)
  listsOwned: TodoList[];

  @ManyToMany(() => TodoList, (list) => list.members)
  memberOfLists: TodoList[];

  @OneToMany(() => TodoItem, (item) => item.assignee)
  assignedItems: TodoItem[];

  @OneToMany(() => TodoComment, (comment) => comment.author)
  comments: TodoComment[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
