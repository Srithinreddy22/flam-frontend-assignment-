// Type declarations for socket.io-client loaded via script tag
declare module 'socket.io-client' {
  export interface Socket {
    id: string;
    connected: boolean;
    disconnect(): void;
    on(event: string, callback: (...args: any[]) => void): void;
    emit(event: string, ...args: any[]): void;
    off(event: string, callback?: (...args: any[]) => void): void;
  }

  export interface Manager {
    socket(namespace: string): Socket;
  }

  export function io(url?: string, options?: any): Socket;
}

declare global {
  interface Window {
    io: typeof import('socket.io-client').io;
  }
}

