import { v4 as uuidv4 } from 'uuid';
import { Point, Stroke, Operation } from '../shared/types';

export { Point, Stroke, Operation };

export class DrawingState {
  private strokes: Map<string, Stroke> = new Map();
  private operationHistory: Operation[] = [];
  private undoStack: Operation[] = [];
  // Store stroke data for redo operations
  private undoneStrokes: Map<string, Stroke> = new Map();

  /**
   * Start a new stroke
   */
  startStroke(userId: string, x: number, y: number, color: string, strokeWidth: number = 5, tool: 'brush' | 'eraser' = 'brush'): string {
    const strokeId = uuidv4();
    const stroke: Stroke = {
      id: strokeId,
      userId,
      points: [{
        x,
        y,
        timestamp: Date.now()
      }],
      color,
      strokeWidth,
      tool,
      startTime: Date.now()
    };

    this.strokes.set(strokeId, stroke);

    // Record operation
    const operation: Operation = {
      id: uuidv4(),
      type: 'add',
      strokeId,
      userId,
      timestamp: Date.now()
    };

    this.operationHistory.push(operation);
    this.undoStack = []; // Clear redo stack when new operation is performed

    return strokeId;
  }

  /**
   * Add a point to an existing stroke
   */
  addPointToStroke(strokeId: string, x: number, y: number): void {
    const stroke = this.strokes.get(strokeId);
    if (stroke) {
      stroke.points.push({
        x,
        y,
        timestamp: Date.now()
      });
    }
  }

  /**
   * End a stroke
   */
  endStroke(strokeId: string): void {
    const stroke = this.strokes.get(strokeId);
    if (stroke) {
      stroke.endTime = Date.now();
    }
  }

  /**
   * Get a stroke by ID
   */
  getStroke(strokeId: string): Stroke | undefined {
    return this.strokes.get(strokeId);
  }

  /**
   * Get all strokes
   */
  getAllStrokes(): Stroke[] {
    return Array.from(this.strokes.values());
  }

  /**
   * Remove a stroke
   */
  removeStroke(strokeId: string): boolean {
    const stroke = this.strokes.get(strokeId);
    if (stroke) {
      this.strokes.delete(strokeId);
      return true;
    }
    return false;
  }

  /**
   * Remove all strokes by a user
   */
  removeUserStrokes(userId: string): void {
    const strokesToRemove: string[] = [];
    this.strokes.forEach((stroke, strokeId) => {
      if (stroke.userId === userId) {
        strokesToRemove.push(strokeId);
      }
    });

    strokesToRemove.forEach(strokeId => {
      this.strokes.delete(strokeId);
    });
  }

  /**
   * Undo the last operation
   */
  undo(): { operation: Operation; stroke?: Stroke } | null {
    if (this.operationHistory.length === 0) {
      return null;
    }

    const lastOperation = this.operationHistory.pop()!;
    
    if (lastOperation.type === 'add') {
      // Get the stroke before removing it
      const stroke = this.strokes.get(lastOperation.strokeId);
      
      if (stroke) {
        // Store stroke for redo
        this.undoneStrokes.set(lastOperation.strokeId, { ...stroke });
        
        // Remove the stroke
        this.removeStroke(lastOperation.strokeId);
        
        // Create a remove operation for redo
        const redoOperation: Operation = {
          id: uuidv4(),
          type: 'remove',
          strokeId: lastOperation.strokeId,
          userId: lastOperation.userId,
          timestamp: Date.now()
        };
        
        this.undoStack.push(redoOperation);
        
        return { operation: lastOperation, stroke };
      }
    }

    return { operation: lastOperation };
  }

  /**
   * Redo the last undone operation
   */
  redo(): { operation: Operation; stroke?: Stroke } | null {
    if (this.undoStack.length === 0) {
      return null;
    }

    const lastUndo = this.undoStack.pop()!;
    
    if (lastUndo.type === 'remove') {
      // Restore the stroke from undone strokes
      const stroke = this.undoneStrokes.get(lastUndo.strokeId);
      
      if (stroke) {
        // Restore the stroke
        this.strokes.set(stroke.id, { ...stroke });
        this.undoneStrokes.delete(lastUndo.strokeId);
        
        // Create an add operation
        const redoOperation: Operation = {
          id: uuidv4(),
          type: 'add',
          strokeId: lastUndo.strokeId,
          userId: lastUndo.userId,
          timestamp: Date.now()
        };
        
        this.operationHistory.push(redoOperation);
        
        return { operation: redoOperation, stroke };
      }
    }

    return { operation: lastUndo };
  }

  /**
   * Clear all strokes
   */
  clear(): void {
    this.strokes.clear();
    this.operationHistory = [];
    this.undoStack = [];
    this.undoneStrokes.clear();
  }

  /**
   * Get operation history
   */
  getOperationHistory(): Operation[] {
    return [...this.operationHistory];
  }

  /**
   * Get undo stack
   */
  getUndoStack(): Operation[] {
    return [...this.undoStack];
  }
}
