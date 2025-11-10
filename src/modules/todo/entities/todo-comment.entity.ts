import { Column, CreateDateColumn, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { TodoItem } from './todo-item.entity';
import { User } from '../../user/entities/user.entity';

@Entity({ name: 'todo_comments' })
export class TodoComment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text' })
  content: string;

  @ManyToOne(() => TodoItem, (item) => item.comments, { onDelete: 'CASCADE' })
  item: TodoItem;

  @ManyToOne(() => User, (user) => user.comments, { eager: true, onDelete: 'CASCADE' })
  author: User;

  @CreateDateColumn()
  createdAt: Date;
}

