import {
  Column,
  CreateDateColumn,
  Entity,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  RelationId,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';
import { TodoItem } from './todo-item.entity';

@Entity({ name: 'todo_lists' })
export class TodoList {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 150 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description?: string | null;

  @ManyToOne(() => User, (user) => user.listsOwned, { eager: true, onDelete: 'CASCADE' })
  owner: User;

  @RelationId((list: TodoList) => list.owner)
  ownerId: number;

  @ManyToMany(() => User, (user) => user.memberOfLists, { eager: true })
  @JoinTable({
    name: 'todo_list_members',
    joinColumn: { name: 'list_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'user_id', referencedColumnName: 'id' },
  })
  members: User[];

  @OneToMany(() => TodoItem, (item) => item.list, { cascade: true })
  items: TodoItem[];

  @Column({ default: false })
  archived: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

