import { DrawingState } from './drawing-state';

export interface User {
  id: string;
  name: string;
  color: string;
  cursorX: number;
  cursorY: number;
}

export class Room {
  private users: Map<string, User> = new Map();
  public drawingState: DrawingState;

  constructor(public id: string) {
    this.drawingState = new DrawingState();
  }

  addUser(user: User): void {
    this.users.set(user.id, user);
  }

  removeUser(userId: string): void {
    this.users.delete(userId);
  }

  getUser(userId: string): User | undefined {
    return this.users.get(userId);
  }

  getUsers(): User[] {
    return Array.from(this.users.values());
  }

  updateUserCursor(userId: string, x: number, y: number): void {
    const user = this.users.get(userId);
    if (user) {
      user.cursorX = x;
      user.cursorY = y;
    }
  }
}

export class RoomManager {
  private rooms: Map<string, Room> = new Map();

  getOrCreateRoom(roomId: string): Room {
    if (!this.rooms.has(roomId)) {
      this.rooms.set(roomId, new Room(roomId));
    }
    return this.rooms.get(roomId)!;
  }

  getRoom(roomId: string): Room | undefined {
    return this.rooms.get(roomId);
  }

  deleteRoom(roomId: string): void {
    this.rooms.delete(roomId);
  }
}
