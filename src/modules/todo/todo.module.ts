import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TodoList } from './entities/todo-list.entity';
import { TodoItem } from './entities/todo-item.entity';
import { TodoComment } from './entities/todo-comment.entity';
import { TodoService } from './todo.service';
import { TodoController } from './todo.controller';
import { User } from '../user/entities/user.entity';

@Module({
  imports: [TypeOrmModule.forFeature([TodoList, TodoItem, TodoComment, User])],
  controllers: [TodoController],
  providers: [TodoService],
})
export class TodoModule {}

