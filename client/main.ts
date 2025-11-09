import { CanvasManager } from './canvas.js';
import { WebSocketManager, User } from './websocket.js';

class CollaborativeCanvasApp {
  private canvasManager: CanvasManager;
  private wsManager: WebSocketManager;
  private drawingCanvas: HTMLCanvasElement;
  private cursorCanvas: HTMLCanvasElement;
  
  private isDrawing: boolean = false;
  private lastMouseX: number = 0;
  private lastMouseY: number = 0;

  constructor() {
    // Get canvas elements
    this.drawingCanvas = document.getElementById('drawingCanvas') as HTMLCanvasElement;
    this.cursorCanvas = document.getElementById('cursorCanvas') as HTMLCanvasElement;

    if (!this.drawingCanvas || !this.cursorCanvas) {
      throw new Error('Canvas elements not found');
    }

    // Initialize canvas manager
    this.canvasManager = new CanvasManager(this.drawingCanvas, this.cursorCanvas);

    // Initialize WebSocket manager
    this.wsManager = new WebSocketManager(this.canvasManager);

    // Setup event listeners
    this.setupEventListeners();

    // Connect to server
    this.wsManager.connect();

    // Setup WebSocket callbacks
    this.wsManager.setOnUsersUpdate((users) => {
      this.updateUserList(users);
    });

    this.wsManager.setOnConnectionStatusChange((connected) => {
      this.updateConnectionStatus(connected);
    });
  }

  private setupEventListeners(): void {
    // Drawing events
    this.drawingCanvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
    this.drawingCanvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
    this.drawingCanvas.addEventListener('mouseup', (e) => this.handleMouseUp(e));
    this.drawingCanvas.addEventListener('mouseleave', (e) => this.handleMouseUp(e));

    // Touch events for mobile support
    this.drawingCanvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const touch = e.touches[0];
      const rect = this.drawingCanvas.getBoundingClientRect();
      this.handleMouseDown({
        clientX: touch.clientX,
        clientY: touch.clientY,
        offsetX: touch.clientX - rect.left,
        offsetY: touch.clientY - rect.top
      } as MouseEvent);
    });

    this.drawingCanvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const touch = e.touches[0];
      const rect = this.drawingCanvas.getBoundingClientRect();
      this.handleMouseMove({
        clientX: touch.clientX,
        clientY: touch.clientY,
        offsetX: touch.clientX - rect.left,
        offsetY: touch.clientY - rect.top
      } as MouseEvent);
    });

    this.drawingCanvas.addEventListener('touchend', (e) => {
      e.preventDefault();
      this.handleMouseUp(e as any);
    });

    // Tool buttons
    const brushTool = document.getElementById('brushTool');
    const eraserTool = document.getElementById('eraserTool');

    brushTool?.addEventListener('click', () => {
      this.setTool('brush');
      brushTool.classList.add('active');
      eraserTool?.classList.remove('active');
    });

    eraserTool?.addEventListener('click', () => {
      this.setTool('eraser');
      eraserTool.classList.add('active');
      brushTool?.classList.remove('active');
    });

    // Color picker
    const colorPicker = document.getElementById('colorPicker') as HTMLInputElement;
    colorPicker?.addEventListener('change', (e) => {
      const color = (e.target as HTMLInputElement).value;
      this.setColor(color);
    });

    // Color presets
    document.querySelectorAll('.color-preset').forEach(preset => {
      preset.addEventListener('click', () => {
        const color = preset.getAttribute('data-color');
        if (color) {
          colorPicker.value = color;
          this.setColor(color);
        }
      });
    });

    // Stroke width
    const strokeWidth = document.getElementById('strokeWidth') as HTMLInputElement;
    const strokeWidthValue = document.getElementById('strokeWidthValue');
    strokeWidth?.addEventListener('input', (e) => {
      const width = parseInt((e.target as HTMLInputElement).value);
      this.setStrokeWidth(width);
      if (strokeWidthValue) {
        strokeWidthValue.textContent = `${width}px`;
      }
    });

    // Action buttons
    const undoBtn = document.getElementById('undoBtn');
    const redoBtn = document.getElementById('redoBtn');
    const clearBtn = document.getElementById('clearBtn');

    undoBtn?.addEventListener('click', () => {
      this.wsManager.sendUndo();
    });

    redoBtn?.addEventListener('click', () => {
      this.wsManager.sendRedo();
    });

    clearBtn?.addEventListener('click', () => {
      if (confirm('Are you sure you want to clear the entire canvas?')) {
        this.wsManager.sendClear();
      }
    });

    // Cursor tracking
    this.drawingCanvas.addEventListener('mousemove', (e) => {
      const rect = this.drawingCanvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      this.wsManager.sendCursorMove(x, y);
    });
  }

  private handleMouseDown(e: MouseEvent): void {
    const rect = this.drawingCanvas.getBoundingClientRect();
    const x = e.offsetX || (e.clientX - rect.left);
    const y = e.offsetY || (e.clientY - rect.top);

    this.isDrawing = true;
    this.lastMouseX = x;
    this.lastMouseY = y;

    const config = this.canvasManager.getConfig();
    const strokeId = this.canvasManager.startDrawing(x, y);
    this.wsManager.sendDrawStart(x, y, config.color, config.strokeWidth, config.tool);
  }

  private handleMouseMove(e: MouseEvent): void {
    const rect = this.drawingCanvas.getBoundingClientRect();
    const x = e.offsetX || (e.clientX - rect.left);
    const y = e.offsetY || (e.clientY - rect.top);

    if (this.isDrawing) {
      this.canvasManager.continueDrawing(x, y);
      this.wsManager.sendDrawMove(x, y);
    }

    this.lastMouseX = x;
    this.lastMouseY = y;
  }

  private handleMouseUp(e: MouseEvent): void {
    if (this.isDrawing) {
      this.isDrawing = false;
      this.canvasManager.endDrawing();
      this.wsManager.sendDrawEnd();
    }
  }

  private setTool(tool: 'brush' | 'eraser'): void {
    this.canvasManager.setConfig({ tool });
    this.wsManager.sendToolChange(tool);
  }

  private setColor(color: string): void {
    this.canvasManager.setConfig({ color });
    this.wsManager.sendToolChange(this.canvasManager.getConfig().tool, color);
  }

  private setStrokeWidth(width: number): void {
    this.canvasManager.setConfig({ strokeWidth: width });
    this.wsManager.sendToolChange(
      this.canvasManager.getConfig().tool,
      this.canvasManager.getConfig().color,
      width
    );
  }

  private updateUserList(users: User[]): void {
    const userList = document.getElementById('userList');
    const userCount = document.getElementById('userCount');

    if (userCount) {
      userCount.textContent = users.length.toString();
    }

    if (userList) {
      userList.innerHTML = '';
      users.forEach(user => {
        const li = document.createElement('li');
        li.className = 'user-item';
        li.innerHTML = `
          <div class="user-color" style="background-color: ${user.color};"></div>
          <span class="user-name">${user.name}</span>
        `;
        userList.appendChild(li);
      });
    }
  }

  private updateConnectionStatus(connected: boolean): void {
    const statusElement = document.getElementById('connectionStatus');
    if (statusElement) {
      if (connected) {
        statusElement.textContent = 'Connected';
        statusElement.className = 'status online';
      } else {
        statusElement.textContent = 'Disconnected';
        statusElement.className = 'status offline';
      }
    }
  }
}

// Initialize app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new CollaborativeCanvasApp();
  });
} else {
  new CollaborativeCanvasApp();
}
