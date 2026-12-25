import { nanoid } from "nanoid";
import { LIMITS, STARTER_TEMPLATES, sortNodesZonesFirst } from "@archboard/shared";
import { Board } from "../models/Board.js";
import { BoardSnapshot } from "../models/BoardSnapshot.js";
import { Review } from "../models/Review.js";
import { User } from "../models/User.js";
import { AppError } from "../middleware/errorHandler.js";
import { resolveBoardRole } from "../middleware/boardRbacMiddleware.js";

function formatBoardFull(board, role) {
  return {
    id: board._id.toString(),
    roomId: board.roomId,
    title: board.title,
    role,
    isPublicReadOnly: Boolean(board.isPublicReadOnly),
    version: board.version,
    nodes: board.nodes || [],
    edges: board.edges || [],
    lastReviewScore: board.lastReviewScore,
    templateId: board.templateId,
    owner: board.owner?._id
      ? {
          id: board.owner._id.toString(),
          name: board.owner.name,
          email: board.owner.email,
          avatarColor: board.owner.avatarColor
        }
      : { id: board.owner ? board.owner.toString() : "deleted", name: "Former User", avatarColor: "#94A3B8" },
    collaborators: (board.collaborators || []).map((c) => ({
      user: c.user?._id
        ? {
            id: c.user._id.toString(),
            name: c.user.name,
            email: c.user.email,
            avatarColor: c.user.avatarColor
          }
        : { id: c.user.toString() },
      role: c.role,
      addedAt: c.addedAt
    })),
    createdAt: board.createdAt,
    updatedAt: board.updatedAt
  };
}

export async function listBoards(req, res, next) {
  try {
    const userId = req.user.id;
    const boards = await Board.find({
      $or: [{ owner: userId }, { "collaborators.user": userId }]
    })
      .sort({ updatedAt: -1 })
      .populate("owner", "name email avatarColor")
      .populate("collaborators.user", "name email avatarColor")
      .lean();

    const items = boards.map((b) => ({
      id: b._id.toString(),
      roomId: b.roomId,
      title: b.title,
      role: resolveBoardRole(b, userId),
      isPublicReadOnly: Boolean(b.isPublicReadOnly),
      version: b.version,
      nodeCount: (b.nodes || []).length,
      edgeCount: (b.edges || []).length,
      previewNodes: (b.nodes || []).slice(0, 12).map((n) => ({
        id: n.id,
        x: n.position?.x || 0,
        y: n.position?.y || 0,
        archType: n.data?.archType || "server"
      })),
      previewEdges: (b.edges || []).slice(0, 16).map((e) => ({
        source: e.source,
        target: e.target
      })),
      lastReviewScore: b.lastReviewScore,
      templateId: b.templateId,
      owner: b.owner?._id
        ? {
            id: b.owner._id.toString(),
            name: b.owner.name,
            avatarColor: b.owner.avatarColor
          }
        : { id: b.owner ? b.owner.toString() : "deleted", name: "Former User", avatarColor: "#94A3B8" },
      collaboratorCount: (b.collaborators || []).length,
      updatedAt: b.updatedAt
    }));

    return res.status(200).json({ boards: items });
  } catch (err) {
    return next(err);
  }
}

export async function createBoard(req, res, next) {
  try {
    const ownedCount = await Board.countDocuments({ owner: req.user.id });
    const maxBoards = req.user.quota?.maxBoards ?? LIMITS.MAX_BOARDS_PER_USER;
    if (ownedCount >= maxBoards) {
      return next(
        new AppError(
          403,
          "BOARD_LIMIT_REACHED",
          `Account quota reached: maximum ${maxBoards} owned boards`
        )
      );
    }

    const { title, templateId } = req.body;
    const template = templateId ? STARTER_TEMPLATES[templateId] : null;

    const board = await Board.create({
      title: template && title === "Untitled Architecture" ? template.title : title,
      roomId: nanoid(12),
      owner: req.user.id,
      collaborators: [],
      isPublicReadOnly: false,
      version: 1,
      nodes: template ? sortNodesZonesFirst(template.nodes) : [],
      edges: template ? template.edges : [],
      templateId: template ? template.id : null
    });

    await board.populate("owner", "name email avatarColor");
    return res.status(201).json({ board: formatBoardFull(board, "owner") });
  } catch (err) {
    return next(err);
  }
}

export async function getBoard(req, res) {
  return res.status(200).json({ board: formatBoardFull(req.board, req.boardRole) });
}

export async function updateBoard(req, res, next) {
  try {
    const { title, nodes, edges, expectedVersion } = req.body;
    const normalizedNodes = sortNodesZonesFirst(nodes);

    const updateSet = {
      nodes: normalizedNodes,
      edges,
      updatedAt: new Date()
    };
    if (typeof title === "string") {
      updateSet.title = title;
    }

    const updated = await Board.findOneAndUpdate(
      { _id: req.board._id, version: expectedVersion },
      {
        $set: updateSet,
        $inc: { version: 1 }
      },
      { new: true }
    )
      .populate("owner", "name email avatarColor")
      .populate("collaborators.user", "name email avatarColor");

    if (!updated) {
      const latest = await Board.findById(req.board._id)
        .populate("owner", "name email avatarColor")
        .populate("collaborators.user", "name email avatarColor");

      if (!latest) {
        return next(new AppError(404, "BOARD_NOT_FOUND", "Board was deleted by its owner"));
      }

      return res.status(409).json({
        error: {
          code: "VERSION_CONFLICT",
          message: "Board was modified by another collaborator. Refreshing latest version.",
          details: [],
          requestId: req.requestId || "unknown"
        },
        latestBoard: formatBoardFull(latest, req.boardRole)
      });
    }

    return res.status(200).json({ board: formatBoardFull(updated, req.boardRole) });
  } catch (err) {
    return next(err);
  }
}

export async function deleteBoard(req, res, next) {
  try {
    const boardId = req.board._id;
    await Promise.all([
      BoardSnapshot.deleteMany({ boardId }),
      Review.deleteMany({ boardId }),
      Board.deleteOne({ _id: boardId })
    ]);
    return res.status(200).json({ message: "Board and associated history deleted" });
  } catch (err) {
    return next(err);
  }
}

export async function updateSharing(req, res, next) {
  try {
    const { isPublicReadOnly, addCollaborator, updateCollaborator, removeCollaboratorId } = req.body;
    const board = req.board;

    if (typeof isPublicReadOnly === "boolean") {
      board.isPublicReadOnly = isPublicReadOnly;
    }

    if (addCollaborator) {
      const targetUser = await User.findOne({ email: addCollaborator.email.toLowerCase() });
      if (!targetUser) {
        return next(new AppError(404, "USER_NOT_FOUND", "No registered user found with that email"));
      }
      if (targetUser.isSuspended) {
        return next(new AppError(400, "INVALID_COLLABORATOR", "Cannot invite a suspended account"));
      }
      if (targetUser._id.toString() === req.user.id) {
        return next(new AppError(400, "INVALID_COLLABORATOR", "Board owner already has full access"));
      }

      const existing = board.collaborators.find(
        (c) => (c.user?._id || c.user).toString() === targetUser._id.toString()
      );
      if (existing) {
        existing.role = addCollaborator.role;
      } else {
        if (board.collaborators.length >= 25) {
          return next(
            new AppError(400, "COLLABORATOR_LIMIT", "Maximum 25 collaborators per board reached")
          );
        }
        board.collaborators.push({ user: targetUser._id, role: addCollaborator.role });
      }
    }

    if (updateCollaborator) {
      const target = board.collaborators.find(
        (c) => (c.user?._id || c.user).toString() === updateCollaborator.userId
      );
      if (!target) {
        return next(new AppError(404, "COLLABORATOR_NOT_FOUND", "Collaborator not found on board"));
      }
      target.role = updateCollaborator.role;
    }

    if (removeCollaboratorId) {
      board.collaborators = board.collaborators.filter(
        (c) => (c.user?._id || c.user).toString() !== removeCollaboratorId
      );
    }

    await board.save();
    await board.populate("owner", "name email avatarColor");
    await board.populate("collaborators.user", "name email avatarColor");

    return res.status(200).json({ board: formatBoardFull(board, "owner") });
  } catch (err) {
    return next(err);
  }
}

export async function forkBoard(req, res, next) {
  try {
    const ownedCount = await Board.countDocuments({ owner: req.user.id });
    const maxBoards = req.user.quota?.maxBoards ?? LIMITS.MAX_BOARDS_PER_USER;
    if (ownedCount >= maxBoards) {
      return next(
        new AppError(
          403,
          "BOARD_LIMIT_REACHED",
          `Account quota reached: maximum ${maxBoards} owned boards`
        )
      );
    }

    const source = req.board;
    const forkedTitle = `${source.title} (Fork)`.slice(0, LIMITS.MAX_BOARD_TITLE_LENGTH);

    const forked = await Board.create({
      title: forkedTitle,
      roomId: nanoid(12),
      owner: req.user.id,
      collaborators: [],
      isPublicReadOnly: false,
      version: 1,
      nodes: sortNodesZonesFirst(source.nodes || []),
      edges: source.edges || [],
      templateId: source.templateId
    });

    await forked.populate("owner", "name email avatarColor");
    return res.status(201).json({ board: formatBoardFull(forked, "owner") });
  } catch (err) {
    return next(err);
  }
}
