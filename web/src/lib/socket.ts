import { io, Socket } from 'socket.io-client';
import { getStoredToken, SOCKET_URL } from './api';

let socketInstance: Socket | null = null;

export function getArenaSocket(): Socket {
  const token = getStoredToken();
  if (socketInstance && socketInstance.connected) {
    return socketInstance;
  }
  if (socketInstance) {
    socketInstance.disconnect();
  }
  socketInstance = io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
  });
  return socketInstance;
}

export function disconnectArenaSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
