import { Stroke, Point } from '../shared/types.js';

export interface DrawingConfig {
  color: string;
  strokeWidth: number;
  tool: 'brush' | 'eraser';
}

export class CanvasManager {
  private drawingCanvas: HTMLCanvasElement;
  private cursorCanvas: HTMLCanvasElement;
  private drawingCtx: CanvasRenderingContext2D;
  private cursorCtx: CanvasRenderingContext2D;
  
  private isDrawing: boolean = false;
  private currentStrokeId: string | null = null;
  private currentPath: Point[] = [];
  
  private config: DrawingConfig = {
    color: '#000000',
    strokeWidth: 5,
    tool: 'brush'
  };

  // Store all strokes for redrawing
  private strokes: Map<string, Stroke> = new Map();
  
  // For smooth drawing - use requestAnimationFrame batching
  private pendingRedraw: boolean = false;
  private lastRedrawTime: number = 0;
  private readonly REDRAW_THROTTLE_MS = 16; // ~60fps

  // Track user cursors
  private userCursors: Map<string, { x: number; y: number; color: string; userName: string }> = new Map();

  constructor(drawingCanvas: HTMLCanvasElement, cursorCanvas: HTMLCanvasElement) {
    this.drawingCanvas = drawingCanvas;
    this.cursorCanvas = cursorCanvas;
    
    const drawingCtx = drawingCanvas.getContext('2d');
    const cursorCtx = cursorCanvas.getContext('2d');
    
    if (!drawingCtx || !cursorCtx) {
      throw new Error('Failed to get canvas context');
    }
    
    this.drawingCtx = drawingCtx;
    this.cursorCtx = cursorCtx;
    
    this.setupCanvas();
  }

  private setupCanvas(): void {
    // Enable anti-aliasing for smooth lines
    this.drawingCtx.imageSmoothingEnabled = true;
    this.drawingCtx.imageSmoothingQuality = 'high';
    
    // Set line cap and join for smoother strokes
    this.drawingCtx.lineCap = 'round';
    this.drawingCtx.lineJoin = 'round';
    
    // Clear canvas
    this.clear();
  }

  /**
   * Set drawing configuration
   */
  setConfig(config: Partial<DrawingConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  getConfig(): DrawingConfig {
    return { ...this.config };
  }

  /**
   * Start drawing at a point
   */
  startDrawing(x: number, y: number, strokeId?: string): string {
    if (this.isDrawing) {
      this.endDrawing();
    }

    this.isDrawing = true;
    this.currentStrokeId = strokeId || this.generateStrokeId();
    this.currentPath = [{ x, y, timestamp: Date.now() }];

    // Draw initial point
    this.drawPoint(x, y, true);

    return this.currentStrokeId;
  }

  /**
   * Continue drawing to a point
   */
  continueDrawing(x: number, y: number): void {
    if (!this.isDrawing) {
      return;
    }

    this.currentPath.push({ x, y, timestamp: Date.now() });
    
    // Use quadratic curves for smooth paths
    if (this.currentPath.length >= 2) {
      const points = this.currentPath;
      const lastPoint = points[points.length - 2];
      const currentPoint = points[points.length - 1];
      
      // Calculate control point for smooth curve
      const midX = (lastPoint.x + currentPoint.x) / 2;
      const midY = (lastPoint.y + currentPoint.y) / 2;
      
      this.drawingCtx.beginPath();
      this.drawingCtx.moveTo(lastPoint.x, lastPoint.y);
      this.drawingCtx.quadraticCurveTo(lastPoint.x, lastPoint.y, midX, midY);
      
      if (this.config.tool === 'eraser') {
        // Use composite operation for eraser
        this.drawingCtx.globalCompositeOperation = 'destination-out';
        this.drawingCtx.strokeStyle = 'rgba(0,0,0,1)';
      } else {
        this.drawingCtx.globalCompositeOperation = 'source-over';
        this.drawingCtx.strokeStyle = this.config.color;
      }
      
      this.drawingCtx.lineWidth = this.config.strokeWidth;
      this.drawingCtx.stroke();
    }
  }

  /**
   * End drawing
   */
  endDrawing(): void {
    if (!this.isDrawing || !this.currentStrokeId) {
      return;
    }

    // Save stroke to memory
    if (this.currentPath.length > 0) {
      const stroke: Stroke = {
        id: this.currentStrokeId,
        userId: '', // Will be set by the server
        points: [...this.currentPath],
        color: this.config.color,
        strokeWidth: this.config.strokeWidth,
        tool: this.config.tool,
        startTime: this.currentPath[0].timestamp,
        endTime: Date.now()
      };
      
      this.strokes.set(this.currentStrokeId, stroke);
    }

    this.isDrawing = false;
    this.currentStrokeId = null;
    this.currentPath = [];
  }

  /**
   * Draw a remote stroke (from another user)
   */
  drawRemoteStroke(stroke: Stroke): void {
    this.strokes.set(stroke.id, stroke);
    this.redrawStroke(stroke);
  }

  /**
   * Add point to remote stroke
   */
  addPointToRemoteStroke(strokeId: string, x: number, y: number): void {
    const stroke = this.strokes.get(strokeId);
    if (stroke) {
      stroke.points.push({ x, y, timestamp: Date.now() });
      
      // Redraw the stroke with new point
      this.redrawStroke(stroke);
    }
  }

  /**
   * Remove a stroke (for undo)
   */
  removeStroke(strokeId: string): void {
    this.strokes.delete(strokeId);
    this.redrawCanvas();
  }

  /**
   * Draw a single point (for initial clicks)
   */
  private drawPoint(x: number, y: number, isStart: boolean = false): void {
    this.drawingCtx.beginPath();
    
    if (this.config.tool === 'eraser') {
      this.drawingCtx.globalCompositeOperation = 'destination-out';
      this.drawingCtx.fillStyle = 'rgba(0,0,0,1)';
    } else {
      this.drawingCtx.globalCompositeOperation = 'source-over';
      this.drawingCtx.fillStyle = this.config.color;
    }
    
    this.drawingCtx.arc(x, y, this.config.strokeWidth / 2, 0, Math.PI * 2);
    this.drawingCtx.fill();
  }

  /**
   * Redraw a specific stroke
   */
  private redrawStroke(stroke: Stroke): void {
    if (stroke.points.length === 0) {
      return;
    }

    const ctx = this.drawingCtx;
    const originalComposite = ctx.globalCompositeOperation;
    
    if (stroke.tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = stroke.color;
    }
    
    ctx.lineWidth = stroke.strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (stroke.points.length === 1) {
      // Single point - draw a circle
      const point = stroke.points[0];
      ctx.beginPath();
      ctx.arc(point.x, point.y, stroke.strokeWidth / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Multiple points - draw smooth curve
      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      
      for (let i = 1; i < stroke.points.length; i++) {
        const prevPoint = stroke.points[i - 1];
        const currentPoint = stroke.points[i];
        
        if (i === 1) {
          ctx.lineTo(currentPoint.x, currentPoint.y);
        } else {
          const midX = (prevPoint.x + currentPoint.x) / 2;
          const midY = (prevPoint.y + currentPoint.y) / 2;
          ctx.quadraticCurveTo(prevPoint.x, prevPoint.y, midX, midY);
        }
      }
      
      ctx.stroke();
    }
    
    ctx.globalCompositeOperation = originalComposite;
  }

  /**
   * Redraw entire canvas from stored strokes
   */
  redrawCanvas(): void {
    // Clear canvas
    this.drawingCtx.clearRect(0, 0, this.drawingCanvas.width, this.drawingCanvas.height);
    
    // Redraw all strokes
    this.strokes.forEach(stroke => {
      this.redrawStroke(stroke);
    });
  }

  /**
   * Load strokes from server state
   */
  loadStrokes(strokes: Stroke[]): void {
    this.strokes.clear();
    strokes.forEach(stroke => {
      this.strokes.set(stroke.id, stroke);
    });
    this.redrawCanvas();
  }

  /**
   * Clear the canvas
   */
  clear(): void {
    this.drawingCtx.clearRect(0, 0, this.drawingCanvas.width, this.drawingCanvas.height);
    this.cursorCtx.clearRect(0, 0, this.cursorCanvas.width, this.cursorCanvas.height);
    this.strokes.clear();
  }

  /**
   * Draw user cursor on cursor canvas
   */
  drawCursor(userId: string, x: number, y: number, color: string, userName: string): void {
    // Update cursor position
    this.userCursors.set(userId, { x, y, color, userName });
    
    // Redraw all cursors
    this.redrawCursors();
  }

  /**
   * Remove user cursor
   */
  removeCursor(userId: string): void {
    this.userCursors.delete(userId);
    this.redrawCursors();
  }

  /**
   * Redraw all user cursors
   */
  private redrawCursors(): void {
    // Clear cursor canvas
    this.cursorCtx.clearRect(0, 0, this.cursorCanvas.width, this.cursorCanvas.height);
    
    // Draw all user cursors
    this.userCursors.forEach((cursor, userId) => {
      // Draw cursor circle
      this.cursorCtx.fillStyle = cursor.color;
      this.cursorCtx.beginPath();
      this.cursorCtx.arc(cursor.x, cursor.y, 5, 0, Math.PI * 2);
      this.cursorCtx.fill();
      
      // Draw user name label with background for readability
      this.cursorCtx.font = '12px sans-serif';
      const text = cursor.userName;
      const textMetrics = this.cursorCtx.measureText(text);
      const textWidth = textMetrics.width;
      const textHeight = 14;
      const padding = 4;
      
      // Draw background
      this.cursorCtx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      this.cursorCtx.fillRect(
        cursor.x + 10 - padding,
        cursor.y - 10 - textHeight - padding,
        textWidth + padding * 2,
        textHeight + padding * 2
      );
      
      // Draw text
      this.cursorCtx.fillStyle = cursor.color;
      this.cursorCtx.fillText(text, cursor.x + 10, cursor.y - 10);
    });
  }

  /**
   * Clear cursor canvas
   */
  clearCursors(): void {
    this.userCursors.clear();
    this.cursorCtx.clearRect(0, 0, this.cursorCanvas.width, this.cursorCanvas.height);
  }

  /**
   * Remove a specific user's cursor
   */
  removeUserCursor(userId: string): void {
    this.removeCursor(userId);
  }

  /**
   * Get canvas element
   */
  getDrawingCanvas(): HTMLCanvasElement {
    return this.drawingCanvas;
  }

  /**
   * Generate a temporary stroke ID (will be replaced by server)
   */
  private generateStrokeId(): string {
    return `temp-${Date.now()}-${Math.random()}`;
  }
}
