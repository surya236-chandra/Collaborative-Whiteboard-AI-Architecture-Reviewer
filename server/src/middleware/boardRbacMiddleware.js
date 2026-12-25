import { Board } from "../models/Board.js";
import { AppError } from "./errorHandler.js";

const ROLE_WEIGHT = {
  viewer: 1,
  editor: 2,
  owner: 3
};

export function resolveBoardRole(board, userId) {
  if (!board) return null;
  if (userId) {
    const ownerId = board.owner?._id
      ? board.owner._id.toString()
      : board.owner
        ? board.owner.toString()
        : null;
    if (ownerId && ownerId === userId) return "owner";

    const collab = (board.collaborators || []).find((c) => {
      if (!c?.user) return false;
      const cid = c.user?._id ? c.user._id.toString() : c.user.toString();
      return cid === userId;
    });
    if (collab) return collab.role;
  }

  if (board.isPublicReadOnly) {
    return "viewer";
  }

  return null;
}

export function requireBoardRole(minRole = "viewer") {
  return async (req, _res, next) => {
    try {
      const { roomId } = req.params;
      if (!roomId || !/^[a-zA-Z0-9_-]{4,64}$/.test(roomId)) {
        return next(new AppError(400, "INVALID_ROOM_ID", "Invalid board roomId"));
      }

      const board = await Board.findOne({ roomId })
        .populate("owner", "name email avatarColor")
        .populate("collaborators.user", "name email avatarColor");

      if (!board) {
        return next(new AppError(404, "BOARD_NOT_FOUND", "Architecture board not found"));
      }

      const role = resolveBoardRole(board, req.user?.id || null);
      if (!role) {
        if (!req.user) {
          return next(new AppError(401, "UNAUTHORIZED", "Sign in to access this private board"));
        }
        return next(new AppError(403, "FORBIDDEN", "You do not have access to this board"));
      }

      if (ROLE_WEIGHT[role] < ROLE_WEIGHT[minRole]) {
        return next(
          new AppError(403, "FORBIDDEN", `This action requires ${minRole} permissions`)
        );
      }

      req.board = board;
      req.boardRole = role;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
