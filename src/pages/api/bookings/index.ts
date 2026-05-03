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

  if (req.method === "GET") {
    const bookings = await prisma.booking.findMany({
      include: {
        family: { select: { id: true, name: true } },
        nanny: { include: { user: true } },
        parent: true,
        child: true,
      },
      orderBy: { start: "asc" },
    });
    return res.status(200).json({ bookings });
  }

  if (req.method === "POST") {
    if (!userId) return res.status(401).json({ error: "Auth required" });
    const { familyId, nannyId, parentId, childId, start, end } = req.body;
    if (!familyId || !nannyId || !parentId || !childId || !start || !end)
      return res.status(400).json({ error: "Missing fields" });
    const newStart = new Date(start);
    const newEnd = new Date(end);

    // Conflict check
    const conflicting = await prisma.booking.findFirst({
      where: {
        nannyId,
        start: { lt: newEnd },
        end: { gt: newStart },
      },
    });
    if (conflicting)
      return res.status(409).json({ error: "Overlapping booking" });

    const booking = await prisma.booking.create({
      data: { familyId, nannyId, parentId, childId, start: newStart, end: newEnd },
      include: {
        family: { select: { id: true, name: true } },
        nanny: { include: { user: true } },
        parent: true,
        child: true,
      },
    });

    if (io) io.emit("booking", { booking, action: "create" });
    return res.status(201).json({ booking });
  }

  res.setHeader("Allow", ["GET", "POST"]);
  res.status(405).end(`Method ${req.method} Not Allowed`);
}
