import bcrypt from "bcryptjs";
import { nanoid } from "nanoid";
import { AVATAR_COLORS, STARTER_TEMPLATE_LIST, sortNodesZonesFirst } from "@archboard/shared";
import { User } from "../models/User.js";
import { Board } from "../models/Board.js";
import { BoardSnapshot } from "../models/BoardSnapshot.js";
import { Review } from "../models/Review.js";
import { logger } from "../config/logger.js";

export async function cleanupExpiredDemoData() {
  try {
    const expiredUsers = await User.find({
      isDemo: true,
      demoExpiresAt: { $lte: new Date() }
    })
      .select("_id")
      .lean();

    if (expiredUsers.length === 0) return;
    const userIds = expiredUsers.map((u) => u._id);
    const boards = await Board.find({ owner: { $in: userIds } })
      .select("_id")
      .lean();
    const boardIds = boards.map((b) => b._id);

    await Promise.all([
      BoardSnapshot.deleteMany({ boardId: { $in: boardIds } }),
      Review.deleteMany({ boardId: { $in: boardIds } }),
      Board.deleteMany({ _id: { $in: boardIds } }),
      User.deleteMany({ _id: { $in: userIds } })
    ]);
  } catch (err) {
    logger.warn({ err }, "Non-fatal error cleaning expired demo data");
  }
}

export async function provisionIsolatedDemoUser() {
  await cleanupExpiredDemoData();

  const tag = nanoid(8).toLowerCase();
  const passwordHash = await bcrypt.hash(`demo_${nanoid(24)}`, 10);
  const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  const demoExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  const user = await User.create({
    name: `Architect Guest`,
    email: `demo-${tag}@sandbox.archboard.local`,
    passwordHash,
    avatarColor,
    isDemo: true,
    demoExpiresAt
  });

  const seededBoards = await Board.insertMany(
    STARTER_TEMPLATE_LIST.map((tpl) => ({
      title: tpl.title,
      roomId: nanoid(12),
      owner: user._id,
      collaborators: [],
      isPublicReadOnly: false,
      version: 1,
      nodes: sortNodesZonesFirst(tpl.nodes),
      edges: tpl.edges,
      templateId: tpl.id
    }))
  );

  return { user, boards: seededBoards };
}
