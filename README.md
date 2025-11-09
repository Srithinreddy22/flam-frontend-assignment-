# Collaborative Canvas

A multi-user collaborative drawing application with real-time synchronization using WebSockets and HTML5 Canvas.

## 🎯 Features

### Core Features
- **Real-time Drawing**: Multiple users can draw simultaneously on the same canvas
- **Drawing Tools**: Brush and eraser with customizable colors and stroke widths
- **User Indicators**: See where other users are currently drawing (cursor positions)
- **Global Undo/Redo**: Undo and redo operations work globally across all users
- **User Management**: View online users with unique color assignments
- **Conflict Resolution**: Handles simultaneous drawing in overlapping areas

### Technical Features
- **Vanilla TypeScript**: No frontend frameworks - raw DOM and Canvas API
- **Real-time Sync**: WebSocket-based synchronization using Socket.io
- **Canvas Optimization**: Efficient path rendering with quadratic curves
- **Mobile Support**: Touch events for mobile devices

## 🚀 Setup Instructions

### Prerequisites
- Node.js (v16 or higher)
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone <https://github.com/Srithinreddy22/flam-frontend-assignment-.git>
cd collaborative-canvas
```

2. Install dependencies:
```bash
npm install
```

3. Build the project:
```bash
npm run build
```

4. Start the server:
```bash
npm start
```

The server will start on `http://localhost:8083`

### Development Mode

For development with auto-reload:
```bash
npm run dev
```

## 🧪 Testing with Multiple Users

1. Start the server using `npm start`
2. Open multiple browser windows/tabs to `http://localhost:8083`
3. Each window will show as a separate user with a unique color
4. Draw on one window and see it appear in real-time on other windows
5. Test features:
   - Drawing with brush and eraser
   - Changing colors and stroke widths
   - Undo/redo operations
   - Clearing the canvas
   - User cursor indicators

### Testing Scenarios

#### Real-time Synchronization
- Open 2-3 browser windows
- Draw simultaneously from different windows
- Verify that strokes appear in real-time on all windows

#### Undo/Redo
- Draw something on User A's window
- User B clicks undo
- Verify the stroke is removed from all windows
- User B clicks redo
- Verify the stroke is restored on all windows

#### Conflict Resolution
- Two users draw in the same area simultaneously
- Verify both strokes appear correctly without overlap issues

#### User Management
- Multiple users join the canvas
- Verify each user has a unique color
- Verify user list updates when users join/leave
- Verify cursor positions are shown for all users

## 📁 Project Structure

```
collaborative-canvas/
├── client/                 # Client-side code
│   ├── index.html         # Main HTML file
│   ├── style.css          # Styles
│   ├── main.ts           # Application initialization
│   ├── canvas.ts         # Canvas drawing logic
│   └── websocket.ts      # WebSocket client
├── server/                # Server-side code
│   ├── server.ts         # Express + WebSocket server
│   ├── rooms.ts          # Room management
│   └── drawing-state.ts  # Canvas state management
├── shared/                # Shared types
│   └── types.ts          # TypeScript interfaces
├── dist/                  # Compiled output (generated)
├── package.json
├── tsconfig.json
└── README.md
```

## 🔧 Configuration

### Port Configuration
The server runs on port 8083 by default. To change it, set the `PORT` environment variable:

```bash
PORT=8080 npm start
```

### Canvas Size
Canvas size can be modified in `client/index.html`:
```html
<canvas id="drawingCanvas" width="1200" height="800"></canvas>
```

## 🐛 Known Limitations

1. **No Persistence**: Canvas state is not persisted - refreshing the page will clear the canvas
2. **Single Room**: Currently supports only one default room
3. **No Authentication**: No user authentication system
4. **Limited Undo/Redo**: Undo/redo is limited to stroke-level operations
5. **No Drawing History**: Cannot view drawing history or replay
6. **Performance**: May experience lag with 10+ simultaneous users

## ⏱️ Time Spent

- **Setup & Architecture**: 2 hours
- **Canvas Implementation**: 3 hours
- **WebSocket Integration**: 2 hours
- **Undo/Redo System**: 2 hours
- **User Management & Cursors**: 2 hours
- **Testing & Bug Fixes**: 2 hours
- **Documentation**: 1 hour

**Total**: ~14 hours

## 🛠️ Technologies Used

- **Frontend**: TypeScript, HTML5 Canvas, CSS3
- **Backend**: Node.js, Express, Socket.io
- **Build Tools**: TypeScript Compiler
- **Package Management**: npm

## 📝 License

MIT License

## 👤Srithin Kumar Reddy


Created as part of a collaborative drawing application assignment.

## 🔮 Future Enhancements

- [ ] Canvas persistence (save/load sessions)
- [ ] Multiple rooms support
- [ ] User authentication
- [ ] Drawing history and replay
- [ ] Shape tools (rectangle, circle, line)
- [ ] Text tool
- [ ] Image upload and drawing
- [ ] Performance optimizations for large numbers of users
- [ ] Export canvas as image
- [ ] Drawing layers
