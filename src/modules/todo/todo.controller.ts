import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { TodoService } from './todo.service';
import { CreateTodoListDto } from './dto/create-todo-list.dto';
import { UpdateTodoListDto } from './dto/update-todo-list.dto';
import { CreateTodoItemDto } from './dto/create-todo-item.dto';
import { UpdateTodoItemDto } from './dto/update-todo-item.dto';
import { AddMemberDto } from './dto/add-member.dto';
import { CreateCommentDto } from './dto/create-comment.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { ActiveUserData } from '../auth/types/active-user-data';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';

@Controller('todo-lists')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TodoController {
  constructor(private readonly todoService: TodoService) {}

  @Get()
  getMyLists(@CurrentUser() user: ActiveUserData) {
    return this.todoService.getListsForUser(user);
  }

  @Post()
  createList(@CurrentUser() user: ActiveUserData, @Body() dto: CreateTodoListDto) {
    return this.todoService.createList(user.sub, dto);
  }

  @Get(':id')
  getList(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: ActiveUserData,
  ) {
    return this.todoService.getListDetail(id, user);
  }

  @Patch(':id')
  updateList(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTodoListDto,
    @CurrentUser() user: ActiveUserData,
  ) {
    return this.todoService.updateList(id, dto, user);
  }

  @Post(':id/members')
  addMember(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AddMemberDto,
    @CurrentUser() user: ActiveUserData,
  ) {
    return this.todoService.addMember(id, dto, user);
  }

  @Delete(':listId/members/:userId')
  removeMember(
    @Param('listId', ParseIntPipe) listId: number,
    @Param('userId', ParseIntPipe) memberId: number,
    @CurrentUser() user: ActiveUserData,
  ) {
    return this.todoService.removeMember(listId, memberId, user);
  }

  @Post(':listId/items')
  createItem(
    @Param('listId', ParseIntPipe) listId: number,
    @Body() dto: CreateTodoItemDto,
    @CurrentUser() user: ActiveUserData,
  ) {
    return this.todoService.createItem(listId, dto, user);
  }

  @Patch(':listId/items/:itemId')
  updateItem(
    @Param('listId', ParseIntPipe) listId: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() dto: UpdateTodoItemDto,
    @CurrentUser() user: ActiveUserData,
  ) {
    return this.todoService.updateItem(listId, itemId, dto, user);
  }

  @Patch(':listId/items/:itemId/complete')
  completeItem(
    @Param('listId', ParseIntPipe) listId: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @CurrentUser() user: ActiveUserData,
  ) {
    return this.todoService.completeItem(listId, itemId, user);
  }

  @Post(':listId/items/:itemId/comments')
  addComment(
    @Param('listId', ParseIntPipe) listId: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: ActiveUserData,
  ) {
    return this.todoService.addComment(listId, itemId, dto, user);
  }

}

