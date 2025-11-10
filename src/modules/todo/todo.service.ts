import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { TodoList } from './entities/todo-list.entity';
import { TodoItem, TodoPriority, TodoStatus } from './entities/todo-item.entity';
import { TodoComment } from './entities/todo-comment.entity';
import { CreateTodoListDto } from './dto/create-todo-list.dto';
import { UpdateTodoListDto } from './dto/update-todo-list.dto';
import { CreateTodoItemDto } from './dto/create-todo-item.dto';
import { UpdateTodoItemDto } from './dto/update-todo-item.dto';
import { AddMemberDto } from './dto/add-member.dto';
import { CreateCommentDto } from './dto/create-comment.dto';
import { User, UserRole } from '../user/entities/user.entity';
import { ActiveUserData } from '../auth/types/active-user-data';

@Injectable()
export class TodoService {
  constructor(
    @InjectRepository(TodoList)
    private readonly listRepository: Repository<TodoList>,
    @InjectRepository(TodoItem)
    private readonly itemRepository: Repository<TodoItem>,
    @InjectRepository(TodoComment)
    private readonly commentRepository: Repository<TodoComment>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async createList(ownerId: number, dto: CreateTodoListDto): Promise<TodoList> {
    const owner = await this.ensureUserExists(ownerId);
    const list = this.listRepository.create({
      title: dto.title,
      description: dto.description,
      owner,
    });

    const memberIds = dto.memberIds ? [...new Set(dto.memberIds)] : [];
    if (memberIds.length) {
      const members = await this.userRepository.find({
        where: { id: In(memberIds.filter((id) => id !== ownerId)) },
      });
      if (members.length !== memberIds.filter((id) => id !== ownerId).length) {
        throw new NotFoundException('One or more members were not found');
      }
      list.members = [...members, owner];
    } else {
      list.members = [owner];
    }

    return this.listRepository.save(list);
  }

  async getListsForUser(user: ActiveUserData): Promise<TodoList[]> {
    if (user.role === UserRole.ADMIN) {
      return this.listRepository.find({
        relations: ['items', 'items.assignee'],
        order: { updatedAt: 'DESC' },
      });
    }

    return this.listRepository
      .createQueryBuilder('list')
      .leftJoinAndSelect('list.owner', 'owner')
      .leftJoinAndSelect('list.members', 'members')
      .leftJoinAndSelect('list.items', 'items')
      .leftJoinAndSelect('items.assignee', 'assignee')
      .where('owner.id = :userId OR members.id = :userId', { userId: user.sub })
      .andWhere('list.archived = false')
      .orderBy('list.updatedAt', 'DESC')
      .distinct(true)
      .getMany();
  }

  async getListDetail(listId: number, user: ActiveUserData) {
    const list = await this.loadList(listId);
    this.ensureAccess(list, user);
    return list;
  }

  async updateList(listId: number, dto: UpdateTodoListDto, user: ActiveUserData) {
    const list = await this.loadList(listId);
    this.ensureCanManage(list, user);

    if (typeof dto.archived !== 'undefined' && dto.archived === true) {
      list.archived = true;
    }
    if (typeof dto.archived !== 'undefined' && dto.archived === false) {
      list.archived = false;
    }
    if (dto.title) {
      list.title = dto.title;
    }
    if (typeof dto.description !== 'undefined') {
      list.description = dto.description;
    }

    return this.listRepository.save(list);
  }

  async addMember(listId: number, dto: AddMemberDto, requester: ActiveUserData) {
    const list = await this.loadList(listId);
    this.ensureCanManage(list, requester);

    if (list.ownerId === dto.userId) {
      throw new ConflictException('Owner is already part of the list');
    }

    const userToAdd = await this.userRepository.findOne({ where: { id: dto.userId } });
    if (!userToAdd) {
      throw new NotFoundException('User not found');
    }

    const alreadyMember = list.members.some((member) => member.id === userToAdd.id);
    if (alreadyMember) {
      throw new ConflictException('User already a member of this list');
    }

    list.members.push(userToAdd);
    return this.listRepository.save(list);
  }

  async removeMember(listId: number, memberId: number, requester: ActiveUserData) {
    const list = await this.loadList(listId);
    this.ensureCanManage(list, requester);

    if (list.ownerId === memberId) {
      throw new BadRequestException('Cannot remove list owner');
    }

    const updatedMembers = list.members.filter((member) => member.id !== memberId);
    if (updatedMembers.length === list.members.length) {
      throw new NotFoundException('Member not part of list');
    }

    list.members = updatedMembers;
    return this.listRepository.save(list);
  }

  async createItem(listId: number, dto: CreateTodoItemDto, user: ActiveUserData) {
    const list = await this.loadList(listId);
    this.ensureAccess(list, user);

    const item = this.itemRepository.create({
      title: dto.title,
      description: dto.description,
      priority: dto.priority ?? TodoPriority.MEDIUM,
      dueAt: dto.dueAt ? new Date(dto.dueAt) : null,
      list,
      status: TodoStatus.PENDING,
    });

    if (dto.assigneeId) {
      const assignee = await this.ensureUserIsListMember(list, dto.assigneeId);
      item.assignee = assignee;
    }

    await this.itemRepository.save(item);
    return this.loadList(listId);
  }

  async updateItem(
    listId: number,
    itemId: number,
    dto: UpdateTodoItemDto,
    user: ActiveUserData,
  ) {
    const list = await this.loadList(listId);
    this.ensureAccess(list, user);

    const item = await this.itemRepository.findOne({
      where: { id: itemId, list: { id: listId } },
      relations: ['assignee', 'list'],
    });
    if (!item) {
      throw new NotFoundException('Todo item not found');
    }

    if (dto.title) item.title = dto.title;
    if (typeof dto.description !== 'undefined') item.description = dto.description;
    if (dto.priority) item.priority = dto.priority;
    if (dto.status) {
      item.status = dto.status;
      if (dto.status === TodoStatus.COMPLETED) {
        item.completedAt = new Date();
      } else {
        item.completedAt = null;
      }
    }
    if (dto.dueAt) {
      item.dueAt = new Date(dto.dueAt);
    }
    if (dto.assigneeId) {
      item.assignee = await this.ensureUserIsListMember(list, dto.assigneeId);
    }

    await this.itemRepository.save(item);
    return this.loadList(listId);
  }

  async completeItem(listId: number, itemId: number, user: ActiveUserData) {
    return this.updateItem(
      listId,
      itemId,
      { status: TodoStatus.COMPLETED },
      user,
    );
  }

  async addComment(
    listId: number,
    itemId: number,
    dto: CreateCommentDto,
    author: ActiveUserData,
  ) {
    const list = await this.loadList(listId);
    this.ensureAccess(list, author);

    const item = await this.itemRepository.findOne({
      where: { id: itemId, list: { id: listId } },
    });
    if (!item) {
      throw new NotFoundException('Todo item not found');
    }

    await this.ensureUserIsListMember(list, author.sub);
    const authorEntity = await this.ensureUserExists(author.sub);

    const comment = this.commentRepository.create({
      content: dto.content,
      item,
      author: authorEntity,
    });

    return this.commentRepository.save(comment);
  }

  private async ensureUserExists(userId: number) {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  private ensureAccess(list: TodoList | null, user: ActiveUserData): asserts list is TodoList {
    if (!list) {
      throw new NotFoundException('Todo list not found');
    }

    if (user.role === UserRole.ADMIN) {
      return;
    }

    const isOwner = list.ownerId === user.sub;
    const isMember = list.members.some((member) => member.id === user.sub);
    if (!isOwner && !isMember) {
      throw new ForbiddenException('You do not have access to this list');
    }
  }

  private ensureCanManage(list: TodoList | null, user: ActiveUserData): asserts list is TodoList {
    this.ensureAccess(list, user);
    if (user.role === UserRole.ADMIN) return;
    if (list.ownerId !== user.sub) {
      throw new ForbiddenException('Only the list owner can manage members');
    }
  }

  private async loadList(listId: number): Promise<TodoList | null> {
    return this.listRepository.findOne({
      where: { id: listId },
      relations: [
        'owner',
        'members',
        'items',
        'items.assignee',
        'items.comments',
        'items.comments.author',
      ],
    });
  }

  private async ensureUserIsListMember(list: TodoList, userId: number) {
    if (list.ownerId === userId) {
      return this.ensureUserExists(userId);
    }
    const member = list.members.find((m) => m.id === userId);
    if (!member) {
      throw new ForbiddenException('User must be a member of the list');
    }
    return member;
  }
}

