import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { RoomManager } from './rooms';
import { DrawingState } from './drawing-state';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 8083;

// Serve static files from compiled client directory
app.use(express.static(path.join(__dirname, '../dist/client')));
// Serve shared types for client ES modules
app.use('/shared', express.static(path.join(__dirname, '../dist/shared')));
app.use(express.static(path.join(__dirname, '../client')));
app.use(express.static(path.join(__dirname, '../node_modules/socket.io-client/dist')));

// Serve index.html for root route
app.get('/', (req, res) => {
  // Try compiled version first, then source
  const compiledPath = path.join(__dirname, '../dist/client/index.html');
  const sourcePath = path.join(__dirname, '../client/index.html');
  
  if (require('fs').existsSync(compiledPath)) {
    res.sendFile(compiledPath);
  } else {
    res.sendFile(sourcePath);
  }
});

const roomManager = new RoomManager();
const defaultRoomId = 'default';

// Initialize default room
roomManager.getOrCreateRoom(defaultRoomId);

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);

  // Generate user info
  const userId = socket.id;
  const userName = `User ${userId.substring(0, 6)}`;
  const userColor = generateUserColor(userId);

  // Join default room
  socket.join(defaultRoomId);
  const room = roomManager.getOrCreateRoom(defaultRoomId);
  const drawingState = room.drawingState;

  // Add user to room
  room.addUser({
    id: userId,
    name: userName,
    color: userColor,
    cursorX: 0,
    cursorY: 0
  });

  // Send current canvas state to new user
  socket.emit('canvas-state', {
    strokes: drawingState.getAllStrokes(),
    operationHistory: drawingState.getOperationHistory()
  });

  // Broadcast user joined
  io.to(defaultRoomId).emit('user-joined', {
    user: {
      id: userId,
      name: userName,
      color: userColor
    },
    users: room.getUsers()
  });

  // Handle drawing events
  socket.on('draw-start', (data: { x: number; y: number; color?: string; strokeWidth?: number; tool?: string }) => {
    const color = data.color || userColor;
    const strokeWidth = data.strokeWidth || 5;
    const tool = (data.tool === 'eraser' ? 'eraser' : 'brush') as 'brush' | 'eraser';
    
    const strokeId = drawingState.startStroke(userId, data.x, data.y, color, strokeWidth, tool);
    socket.emit('stroke-id', { strokeId });
    
    // Broadcast to other users
    socket.to(defaultRoomId).emit('remote-draw-start', {
      strokeId,
      userId,
      x: data.x,
      y: data.y,
      color,
      strokeWidth,
      tool
    });
  });

  socket.on('draw-move', (data: { strokeId: string; x: number; y: number }) => {
    drawingState.addPointToStroke(data.strokeId, data.x, data.y);
    
    // Broadcast to other users
    socket.to(defaultRoomId).emit('remote-draw-move', {
      strokeId: data.strokeId,
      userId,
      x: data.x,
      y: data.y
    });
  });

  socket.on('draw-end', (data: { strokeId: string }) => {
    drawingState.endStroke(data.strokeId);
    
    // Broadcast to other users
    socket.to(defaultRoomId).emit('remote-draw-end', {
      strokeId: data.strokeId,
      userId
    });
  });

  // Handle cursor movement
  socket.on('cursor-move', (data: { x: number; y: number }) => {
    room.updateUserCursor(userId, data.x, data.y);
    
    // Broadcast cursor position to other users
    socket.to(defaultRoomId).emit('remote-cursor-move', {
      userId,
      x: data.x,
      y: data.y
    });
  });

  // Handle tool changes
  socket.on('tool-change', (data: { tool: string; color?: string; strokeWidth?: number }) => {
    socket.to(defaultRoomId).emit('remote-tool-change', {
      userId,
      tool: data.tool,
      color: data.color,
      strokeWidth: data.strokeWidth
    });
  });

  // Handle undo/redo
  socket.on('undo', () => {
    const result = drawingState.undo();
    if (result) {
      // Broadcast undo to all users
      io.to(defaultRoomId).emit('remote-undo', {
        operationId: result.operation.id,
        strokeId: result.operation.strokeId,
        userId: result.operation.userId
      });
    }
  });

  socket.on('redo', () => {
    const result = drawingState.redo();
    if (result) {
      // Broadcast redo to all users with stroke data for restoration
      if (result.stroke) {
        io.to(defaultRoomId).emit('remote-redo', {
          operationId: result.operation.id,
          strokeId: result.operation.strokeId,
          userId: result.operation.userId,
          stroke: result.stroke
        });
      } else {
        io.to(defaultRoomId).emit('remote-redo', {
          operationId: result.operation.id,
          strokeId: result.operation.strokeId,
          userId: result.operation.userId
        });
      }
    }
  });

  // Handle clear canvas
  socket.on('clear', () => {
    drawingState.clear();
    
    // Broadcast clear to all users
    io.to(defaultRoomId).emit('remote-clear', {
      userId
    });
  });

  // Handle disconnect
  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
    
    // Remove user from room
    room.removeUser(userId);
    
    // Remove user's strokes (optional - you might want to keep them)
    drawingState.removeUserStrokes(userId);
    
    // Broadcast user left
    io.to(defaultRoomId).emit('user-left', {
      userId,
      users: room.getUsers()
    });
  });
});

// Generate a unique color for each user based on their ID
function generateUserColor(userId: string): string {
  // Simple hash function to convert userId to a color
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  }
  
  // Generate a bright, distinct color
  const hue = Math.abs(hash) % 360;
  return `hsl(${hue}, 70%, 50%)`;
}

httpServer.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
