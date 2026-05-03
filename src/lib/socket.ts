import { io } from "socket.io-client";

const socket = io(); // Assumes same origin
export default socket;
