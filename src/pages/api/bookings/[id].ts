import type { NextApiRequest, NextApiResponse } from "next";
import { getSocketIO, initSocketServer } from "../../../server/socketServer";
import prisma from "../../../lib/prisma";
import { parse } from "cookie";

function getUserId(req: NextApiRequest) {
  const cookie = req.headers.cookie;
  if (!cookie) return null;
  const obj = parse(cookie);
  return obj.userId || null;
}

let ioLoaded = false;
function setupIO(req: NextApiRequest, res: NextApiResponse) {
  if (!ioLoaded && (res.socket as any)?.server) {
    initSocketServer((res.socket as any).server);
    ioLoaded = true;
  }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  setupIO(req, res);
  const io = (() => { try { return getSocketIO(); } catch { return null; } })();
  const userId = getUserId(req);
  const {
    query: { id },
  } = req;

  if (req.method === "GET") {
    const booking = await prisma.booking.findUnique({
      where: { id: id as string },
      include: {
        family: { select: { id: true, name: true } },
        nanny: { include: { user: true } },
        parent: true,
        child: true,
      },
    });
    if (!booking) return res.status(404).json({ error: "Not found" });
    return res.status(200).json({ booking });
  }

  if (req.method === "PATCH") {
    if (!userId) return res.status(401).json({ error: "Auth required" });
    const { start, end, notes } = req.body;
    try {
      const booking = await prisma.booking.update({
        where: { id: id as string },
        data: {
          ...(start && { start: new Date(start) }),
          ...(end && { end: new Date(end) }),
          ...(notes && { notes }),
        },
        include: {
          family: { select: { id: true, name: true } },
          nanny: { include: { user: true } },
          parent: true,
          child: true,
        },
      });
      if (io) io.emit("booking", { booking, action: "update" });
      return res.status(200).json({ booking });
    } catch {
      return res.status(404).json({ error: "Not found" });
    }
  }

  if (req.method === "DELETE") {
    if (!userId) return res.status(401).json({ error: "Auth required" });
    try {
      const booking = await prisma.booking.delete({
        where: { id: id as string },
        include: {
          family: { select: { id: true, name: true } },
          nanny: { include: { user: true } },
          parent: true,
          child: true,
        },
      });
      if (io) io.emit("booking", { booking, action: "delete" });
      return res.status(204).end();
    } catch {
      return res.status(404).json({ error: "Not found" });
    }
  }

  res.setHeader("Allow", ["GET", "PATCH", "DELETE"]);
  res.status(405).end(`Method ${req.method} Not Allowed`);
}
