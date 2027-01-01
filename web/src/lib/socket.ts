import { io, Socket } from 'socket.io-client';
import { getStoredToken, SOCKET_URL } from './api';

let socketInstance: Socket | null = null;
let socketToken: string | null = null;

export function getArenaSocket(): Socket {
  const token = getStoredToken();
  // Reuse the same socket instance as long as the auth token hasn't changed,
  // even while it is in the middle of connecting — never disconnect active listeners!
  if (socketInstance && socketToken === token) {
    if (!socketInstance.connected && !socketInstance.active) {
      socketInstance.connect();
    }
    return socketInstance;
  }
  if (socketInstance) {
    socketInstance.disconnect();
  }
  socketToken = token;
  socketInstance = io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 10,
  });
  return socketInstance;
}

export function disconnectArenaSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
    socketToken = null;
  }
}
