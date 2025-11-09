import { CanvasManager } from './canvas.js';
import { Stroke } from '../shared/types.js';

// Socket.io client types
interface Socket {
  id: string;
  connected: boolean;
  disconnect(): void;
  on(event: string, callback: (...args: any[]) => void): void;
  emit(event: string, ...args: any[]): void;
  off(event: string, callback?: (...args: any[]) => void): void;
}

export interface User {
  id: string;
  name: string;
  color: string;
  cursorX?: number;
  cursorY?: number;
}

export class WebSocketManager {
  private socket: Socket | null = null;
  private canvasManager: CanvasManager;
  private currentStrokeId: string | null = null;
  private users: Map<string, User> = new Map();
  private currentUserId: string = '';
  private onUsersUpdate?: (users: User[]) => void;
  private onConnectionStatusChange?: (connected: boolean) => void;

  constructor(canvasManager: CanvasManager) {
    this.canvasManager = canvasManager;
  }

  /**
   * Connect to WebSocket server
   */
  connect(serverUrl: string = ''): void {
    // Use socket.io client from global (loaded via script tag)
    const io = (window as any).io;
    if (!io) {
      console.error('Socket.io client not loaded. Make sure /socket.io/socket.io.js is loaded.');
      return;
    }

    this.socket = io(serverUrl) as Socket;

    this.socket.on('connect', () => {
      console.log('Connected to server');
      this.currentUserId = this.socket?.id || '';
      this.onConnectionStatusChange?.(true);
    });

    this.socket.on('disconnect', () => {
      console.log('Disconnected from server');
      this.onConnectionStatusChange?.(false);
    });

    // Receive canvas state on connection
    this.socket.on('canvas-state', (data: { strokes: Stroke[]; operationHistory: any[] }) => {
      console.log('Received canvas state', data.strokes.length, 'strokes');
      this.canvasManager.loadStrokes(data.strokes);
    });

    // Receive stroke ID from server
    this.socket.on('stroke-id', (data: { strokeId: string }) => {
      this.currentStrokeId = data.strokeId;
    });

    // Remote draw start
    this.socket.on('remote-draw-start', (data: {
      strokeId: string;
      userId: string;
      x: number;
      y: number;
      color: string;
      strokeWidth?: number;
      tool?: string;
    }) => {
      const stroke: Stroke = {
        id: data.strokeId,
        userId: data.userId,
        points: [{ x: data.x, y: data.y, timestamp: Date.now() }],
        color: data.color,
        strokeWidth: data.strokeWidth || 5,
        tool: (data.tool === 'eraser' ? 'eraser' : 'brush'),
        startTime: Date.now()
      };
      this.canvasManager.drawRemoteStroke(stroke);
    });

    // Remote draw move
    this.socket.on('remote-draw-move', (data: {
      strokeId: string;
      userId: string;
      x: number;
      y: number;
    }) => {
      this.canvasManager.addPointToRemoteStroke(data.strokeId, data.x, data.y);
    });

    // Remote draw end
    this.socket.on('remote-draw-end', (data: {
      strokeId: string;
      userId: string;
    }) => {
      // Stroke is already complete, no action needed
    });

    // Remote cursor move
    this.socket.on('remote-cursor-move', (data: {
      userId: string;
      x: number;
      y: number;
    }) => {
      const user = this.users.get(data.userId);
      if (user) {
        user.cursorX = data.x;
        user.cursorY = data.y;
        this.canvasManager.drawCursor(data.userId, data.x, data.y, user.color, user.name);
      }
    });

    // User joined
    this.socket.on('user-joined', (data: {
      user: User;
      users: User[];
    }) => {
      this.users.clear();
      data.users.forEach(user => {
        this.users.set(user.id, user);
      });
      this.onUsersUpdate?.(Array.from(this.users.values()));
    });

    // User left
    this.socket.on('user-left', (data: {
      userId: string;
      users: User[];
    }) => {
      this.users.delete(data.userId);
      this.canvasManager.removeUserCursor(data.userId);
      this.users.clear();
      data.users.forEach(user => {
        this.users.set(user.id, user);
      });
      this.onUsersUpdate?.(Array.from(this.users.values()));
    });

    // Remote undo
    this.socket.on('remote-undo', (data: {
      operationId: string;
      strokeId: string;
      userId: string;
    }) => {
      this.canvasManager.removeStroke(data.strokeId);
    });

    // Remote redo
    this.socket.on('remote-redo', (data: {
      operationId: string;
      strokeId: string;
      userId: string;
      stroke?: Stroke;
    }) => {
      // Restore the stroke if stroke data is provided
      if (data.stroke) {
        this.canvasManager.drawRemoteStroke(data.stroke);
      }
    });

    // Remote clear
    this.socket.on('remote-clear', (data: { userId: string }) => {
      this.canvasManager.clear();
    });
  }

  /**
   * Send draw start event
   */
  sendDrawStart(x: number, y: number, color?: string, strokeWidth?: number, tool?: string): void {
    if (this.socket?.connected) {
      this.socket.emit('draw-start', { x, y, color, strokeWidth, tool });
    }
  }

  /**
   * Send draw move event
   */
  sendDrawMove(x: number, y: number): void {
    if (this.socket?.connected && this.currentStrokeId) {
      this.socket.emit('draw-move', {
        strokeId: this.currentStrokeId,
        x,
        y
      });
    }
  }

  /**
   * Send draw end event
   */
  sendDrawEnd(): void {
    if (this.socket?.connected && this.currentStrokeId) {
      this.socket.emit('draw-end', {
        strokeId: this.currentStrokeId
      });
      this.currentStrokeId = null;
    }
  }

  /**
   * Send cursor move event
   */
  sendCursorMove(x: number, y: number): void {
    if (this.socket?.connected) {
      this.socket.emit('cursor-move', { x, y });
    }
  }

  /**
   * Send tool change event
   */
  sendToolChange(tool: string, color?: string, strokeWidth?: number): void {
    if (this.socket?.connected) {
      this.socket.emit('tool-change', { tool, color, strokeWidth });
    }
  }

  /**
   * Send undo event
   */
  sendUndo(): void {
    if (this.socket?.connected) {
      this.socket.emit('undo');
    }
  }

  /**
   * Send redo event
   */
  sendRedo(): void {
    if (this.socket?.connected) {
      this.socket.emit('redo');
    }
  }

  /**
   * Send clear event
   */
  sendClear(): void {
    if (this.socket?.connected) {
      this.socket.emit('clear');
    }
  }

  /**
   * Set callback for users update
   */
  setOnUsersUpdate(callback: (users: User[]) => void): void {
    this.onUsersUpdate = callback;
  }

  /**
   * Set callback for connection status change
   */
  setOnConnectionStatusChange(callback: (connected: boolean) => void): void {
    this.onConnectionStatusChange = callback;
  }

  /**
   * Get current user ID
   */
  getCurrentUserId(): string {
    return this.currentUserId;
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.socket?.connected || false;
  }

  /**
   * Disconnect from server
   */
  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }
}
