# Architecture Documentation

## 📐 System Architecture

### Overview
The Collaborative Canvas application uses a client-server architecture with WebSocket-based real-time communication. The system is designed to handle multiple concurrent users drawing on a shared canvas with real-time synchronization.

## 🔄 Data Flow Diagram

```
┌─────────────┐         ┌─────────────┐         ┌─────────────┐
│   Client A  │────────▶│   Server    │◀────────│   Client B  │
│             │◀────────│             │────────▶│             │
└─────────────┘         └─────────────┘         └─────────────┘
      │                        │                        │
      │                        │                        │
      ▼                        ▼                        ▼
  Canvas API            Drawing State            Canvas API
  Local State           Room Management          Local State
```

### Data Flow Steps

1. **User Draws on Client A**
   - Client A captures mouse/touch events
   - Local canvas is updated immediately (optimistic update)
   - Drawing events are sent to server via WebSocket

2. **Server Processing**
   - Server receives drawing events
   - Updates central drawing state
   - Broadcasts events to all other clients (excluding sender)

3. **Other Clients Receive Updates**
   - Client B receives remote drawing events
   - Updates local canvas to reflect remote changes
   - Canvas state remains synchronized

## 🔌 WebSocket Protocol

### Client → Server Events

#### `draw-start`
Initiates a new stroke.
```typescript
{
  x: number;              // Starting X coordinate
  y: number;              // Starting Y coordinate
  color?: string;         // Stroke color (optional)
  strokeWidth?: number;   // Stroke width (optional)
  tool?: string;          // Tool type: 'brush' | 'eraser' (optional)
}
```

#### `draw-move`
Adds a point to the current stroke.
```typescript
{
  strokeId: string;       // Stroke identifier
  x: number;              // X coordinate
  y: number;              // Y coordinate
}
```

#### `draw-end`
Ends the current stroke.
```typescript
{
  strokeId: string;       // Stroke identifier
}
```

#### `cursor-move`
Updates user cursor position.
```typescript
{
  x: number;              // Cursor X coordinate
  y: number;              // Cursor Y coordinate
}
```

#### `undo`
Undoes the last operation.
```typescript
// No parameters
```

#### `redo`
Redoes the last undone operation.
```typescript
// No parameters
```

#### `clear`
Clears the entire canvas.
```typescript
// No parameters
```

#### `tool-change`
Notifies other users of tool changes.
```typescript
{
  tool: string;           // Tool type
  color?: string;         // Color (optional)
  strokeWidth?: number;   // Stroke width (optional)
}
```

### Server → Client Events

#### `canvas-state`
Sent to newly connected clients with current canvas state.
```typescript
{
  strokes: Stroke[];              // All current strokes
  operationHistory: Operation[];  // Operation history
}
```

#### `stroke-id`
Sent to the drawing client with the server-assigned stroke ID.
```typescript
{
  strokeId: string;       // Server-assigned stroke ID
}
```

#### `remote-draw-start`
Broadcast to all clients when a user starts drawing.
```typescript
{
  strokeId: string;       // Stroke identifier
  userId: string;         // User identifier
  x: number;              // Starting X coordinate
  y: number;              // Starting Y coordinate
  color: string;          // Stroke color
  strokeWidth: number;    // Stroke width
  tool: string;           // Tool type
}
```

#### `remote-draw-move`
Broadcast to all clients when a user continues drawing.
```typescript
{
  strokeId: string;       // Stroke identifier
  userId: string;         // User identifier
  x: number;              // X coordinate
  y: number;              // Y coordinate
}
```

#### `remote-draw-end`
Broadcast to all clients when a user ends drawing.
```typescript
{
  strokeId: string;       // Stroke identifier
  userId: string;         // User identifier
}
```

#### `remote-cursor-move`
Broadcast to all clients when a user moves their cursor.
```typescript
{
  userId: string;         // User identifier
  x: number;              // Cursor X coordinate
  y: number;              // Cursor Y coordinate
}
```

#### `remote-undo`
Broadcast to all clients when a user undoes an operation.
```typescript
{
  operationId: string;    // Operation identifier
  strokeId: string;       // Stroke identifier
  userId: string;         // User identifier
}
```

#### `remote-redo`
Broadcast to all clients when a user redoes an operation.
```typescript
{
  operationId: string;    // Operation identifier
  strokeId: string;       // Stroke identifier
  userId: string;         // User identifier
  stroke?: Stroke;        // Stroke data (for restoration)
}
```

#### `remote-clear`
Broadcast to all clients when a user clears the canvas.
```typescript
{
  userId: string;         // User identifier
}
```

#### `user-joined`
Broadcast to all clients when a user joins.
```typescript
{
  user: User;             // User information
  users: User[];          // All users in the room
}
```

#### `user-left`
Broadcast to all clients when a user leaves.
```typescript
{
  userId: string;         // User identifier
  users: User[];          // Remaining users in the room
}
```

## 🔄 Undo/Redo Strategy

### Architecture

The undo/redo system uses an **operation-based approach** with a centralized state on the server:

1. **Operation History**: All drawing operations are stored in a linear history
2. **Undo Stack**: When an operation is undone, it's moved to an undo stack
3. **Stroke Storage**: When a stroke is undone, its data is stored for potential redo

### Implementation Details

#### Server-Side (DrawingState)

```typescript
class DrawingState {
  private strokes: Map<string, Stroke>;
  private operationHistory: Operation[];
  private undoStack: Operation[];
  private undoneStrokes: Map<string, Stroke>;
}
```

#### Undo Process

1. User clicks undo
2. Server removes the last operation from history
3. If the operation was an "add" (drawing), the stroke is removed from the canvas
4. Stroke data is stored in `undoneStrokes` for redo
5. A "remove" operation is added to the undo stack
6. All clients are notified to remove the stroke

#### Redo Process

1. User clicks redo
2. Server retrieves the last operation from the undo stack
3. If the operation was a "remove", the stroke is restored from `undoneStrokes`
4. Stroke is added back to the canvas
5. An "add" operation is added back to history
6. All clients are notified with the stroke data to restore it

### Conflict Resolution

**Scenario**: User A undoes User B's stroke while User B is still drawing

**Solution**:
- The undo operation is processed immediately
- If User B's stroke is active, it continues to be updated
- When User B finishes drawing, the new stroke is added to the operation history
- The undo stack remains valid for the undone stroke

**Limitations**:
- Cannot undo a stroke that is currently being drawn
- Undo/redo is global - affects all users simultaneously
- No per-user undo/redo stacks

## ⚡ Performance Decisions

### Canvas Rendering

1. **Quadratic Curves**: Uses `quadraticCurveTo` for smooth stroke rendering instead of multiple line segments
2. **Path Optimization**: Reduces the number of points by using curve interpolation
3. **Local-First Updates**: Client updates canvas immediately before server confirmation (optimistic updates)

### Network Optimization

1. **Event Batching**: Drawing move events are sent individually for real-time feel (no batching)
2. **Selective Broadcasting**: Server excludes the sender when broadcasting events
3. **Minimal Data Transfer**: Only essential data is sent in WebSocket messages

### State Management

1. **In-Memory Storage**: All state is stored in memory (no database)
2. **Map-Based Lookups**: Uses `Map` data structures for O(1) lookups
3. **Stroke Indexing**: Strokes are indexed by ID for fast retrieval

### Memory Management

1. **Stroke Storage**: All strokes are stored in memory
2. **Operation History**: Limited only by available memory
3. **No Garbage Collection**: Old strokes and operations are never removed (except on clear)

## 🔀 Conflict Resolution

### Simultaneous Drawing

**Scenario**: Multiple users draw in overlapping areas

**Solution**:
- Each stroke is independent and stored separately
- Strokes are rendered in the order they were created
- No merging or conflict detection - last stroke drawn appears on top
- Canvas uses standard compositing rules (source-over for brush, destination-out for eraser)

### Network Latency

**Scenario**: User A draws, but User B receives the event late

**Solution**:
- Client-side optimistic updates provide immediate feedback
- Server acts as the source of truth
- Clients sync with server state on connection
- Late-arriving events are applied in order received

### Race Conditions

**Scenario**: User A and User B both undo at the same time

**Solution**:
- Undo operations are processed sequentially on the server
- Each undo affects the most recent operation in history
- Operations are atomic - either fully applied or not applied
- Clients receive updates in server processing order

### Disconnection Handling

**Scenario**: User disconnects while drawing

**Solution**:
- Server detects disconnection via WebSocket `disconnect` event
- User's incomplete strokes are removed from the canvas
- All users are notified of the user's departure
- User's cursor is removed from other clients' views

## 🏗️ Component Architecture

### Client-Side Components

#### CanvasManager
- Manages canvas rendering and drawing operations
- Handles local stroke storage
- Provides drawing API (start, continue, end)
- Manages user cursor rendering

#### WebSocketManager
- Handles WebSocket connection
- Manages event sending and receiving
- Maintains user list
- Provides callbacks for state updates

#### CollaborativeCanvasApp
- Main application class
- Coordinates between CanvasManager and WebSocketManager
- Handles UI events
- Manages application state

### Server-Side Components

#### Server (server.ts)
- Express HTTP server
- Socket.io WebSocket server
- Handles client connections
- Routes events to appropriate handlers

#### RoomManager
- Manages rooms (currently single default room)
- Tracks users in each room
- Provides user management API

#### DrawingState
- Maintains canvas state
- Manages strokes and operations
- Handles undo/redo logic
- Provides state query API

## 🔐 Security Considerations

### Current Implementation
- No authentication required
- No input validation (trusts client data)
- No rate limiting
- CORS allows all origins

### Recommended Improvements
- Add input validation on server
- Implement rate limiting
- Add authentication system
- Validate stroke coordinates
- Limit stroke size and point count
- Implement room-based access control

## 📊 Scalability Considerations

### Current Limitations
- Single server instance
- In-memory state (lost on server restart)
- No horizontal scaling support
- Limited to single room

### Scaling Strategies

#### Horizontal Scaling
- Use Redis for shared state storage
- Implement sticky sessions or state synchronization
- Use message queue for event distribution

#### Vertical Scaling
- Optimize canvas rendering
- Implement stroke compression
- Add stroke pruning for old drawings
- Use Web Workers for canvas operations

#### Database Integration
- Store strokes in database for persistence
- Implement pagination for large canvases
- Add indexing for fast stroke retrieval
- Implement drawing history with timestamps

## 🐛 Error Handling

### Client-Side
- Connection errors: Shows disconnected status
- Drawing errors: Logs to console, continues operation
- Canvas errors: Falls back to basic rendering

### Server-Side
- Connection errors: Logs and continues
- Invalid data: Ignores invalid events
- State errors: Logs error, maintains state consistency

## 📈 Performance Metrics

### Target Performance
- **Latency**: < 50ms for local drawing updates
- **Network Latency**: < 100ms for remote updates
- **Throughput**: Support 10+ concurrent users
- **Memory**: < 100MB for typical drawing session

### Optimization Opportunities
- Implement stroke compression
- Add event throttling for cursor movements
- Use requestAnimationFrame for rendering
- Implement canvas layer caching
- Add stroke simplification algorithms
