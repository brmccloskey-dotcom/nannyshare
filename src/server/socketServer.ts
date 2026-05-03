import { Server as SocketIOServer } from "socket.io";
import { Server } from "http";

let io: SocketIOServer | null = null;

export function initSocketServer(server: Server) {
  if (io) return io;
  io = new SocketIOServer(server, {
    cors: { origin: "*" }
  });
  io.on("connection", (socket) => {
    socket.on("join", ({ podId }) => {
      socket.join(podId || "default");
    });
    socket.on("disconnect", () => {
      // Nothing extra for now
    });
  });
  return io;
}

export function getSocketIO() {
  if (!io) throw new Error("Socket.io not initialized");
  return io;
}
