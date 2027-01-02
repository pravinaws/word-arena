import { io, Socket } from 'socket.io-client';
import { getStoredToken, SOCKET_URL } from './api';

let socketInstance: Socket | null = null;
let socketUserId: string | null = null;

function extractJwtSub(token: string | null): string | null {
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload?.sub || null;
  } catch {
    return null;
  }
}

export function getArenaSocket(): Socket {
  const token = getStoredToken();
  const userId = extractJwtSub(token);

  // Always reuse the same Socket.IO instance for the same signed-in user even if
  // their JWT silently refreshed — NEVER disconnect active room/game listeners!
  if (socketInstance && socketUserId === userId) {
    socketInstance.auth = { token };
    if (!socketInstance.connected && !socketInstance.active) {
      socketInstance.connect();
    }
    return socketInstance;
  }

  if (socketInstance) {
    socketInstance.disconnect();
  }
  socketUserId = userId;
  socketInstance = io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 15,
  });
  return socketInstance;
}

export function disconnectArenaSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
    socketUserId = null;
  }
}
