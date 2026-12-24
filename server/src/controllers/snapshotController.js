import { LIMITS, sortNodesZonesFirst } from "@archboard/shared";
import { Board } from "../models/Board.js";
import { BoardSnapshot } from "../models/BoardSnapshot.js";
import { AppError } from "../middleware/errorHandler.js";

export async function listSnapshots(req, res, next) {
  try {
    const snapshots = await BoardSnapshot.find({ boardId: req.board._id })
      .sort({ createdAt: -1 })
      .limit(LIMITS.MAX_SNAPSHOTS_PER_BOARD)
      .populate("createdBy", "name avatarColor")
      .lean();

    return res.status(200).json({
      snapshots: snapshots.map((s) => ({
        id: s._id.toString(),
        label: s.label,
        version: s.version,
        nodeCount: (s.nodes || []).length,
        edgeCount: (s.edges || []).length,
        nodes: s.nodes || [],
        edges: s.edges || [],
        createdBy: s.createdBy
          ? { id: s.createdBy._id.toString(), name: s.createdBy.name, avatarColor: s.createdBy.avatarColor }
          : null,
        createdAt: s.createdAt
      }))
    });
  } catch (err) {
    return next(err);
  }
}

export async function createSnapshot(req, res, next) {
  try {
    const { label } = req.body;
    const board = req.board;

    const snapshot = await BoardSnapshot.create({
      boardId: board._id,
      roomId: board.roomId,
      label,
      version: board.version,
      createdBy: req.user.id,
      nodes: sortNodesZonesFirst(board.nodes || []),
      edges: board.edges || []
    });

    // Enforce per-user FIFO snapshot cap (default 10 snapshots/board) — SEC-11 / TC-M0-01
    const maxSnaps = req.user.quota?.maxSnapshotsPerBoard ?? LIMITS.MAX_SNAPSHOTS_PER_BOARD;
    const overflow = await BoardSnapshot.find({ boardId: board._id })
      .sort({ createdAt: -1 })
      .skip(maxSnaps)
      .select("_id")
      .lean();

    if (overflow.length > 0) {
      await BoardSnapshot.deleteMany({ _id: { $in: overflow.map((d) => d._id) } });
    }

    return res.status(201).json({
      snapshot: {
        id: snapshot._id.toString(),
        label: snapshot.label,
        version: snapshot.version,
        nodeCount: snapshot.nodes.length,
        edgeCount: snapshot.edges.length,
        createdAt: snapshot.createdAt
      }
    });
  } catch (err) {
    return next(err);
  }
}

export async function restoreSnapshot(req, res, next) {
  try {
    const { snapshotId } = req.params;
    const snapshot = await BoardSnapshot.findOne({
      _id: snapshotId,
      boardId: req.board._id
    }).lean();

    if (!snapshot) {
      return next(new AppError(404, "SNAPSHOT_NOT_FOUND", "Snapshot not found for this board"));
    }

    const restoredNodes = sortNodesZonesFirst(snapshot.nodes || []);
    const restoredEdges = snapshot.edges || [];

    const updated = await Board.findByIdAndUpdate(
      req.board._id,
      {
        $set: {
          nodes: restoredNodes,
          edges: restoredEdges,
          updatedAt: new Date()
        },
        $inc: { version: 1 }
      },
      { new: true }
    );

    const io = req.app.get("io");
    if (io) {
      io.syncRoomBuffer?.(updated.roomId, {
        nodes: restoredNodes,
        edges: restoredEdges,
        version: updated.version
      });
      io.to(updated.roomId).emit("board-restored", {
        version: updated.version,
        nodes: restoredNodes,
        edges: restoredEdges,
        restoredBy: { id: req.user.id, name: req.user.name }
      });
    }

    return res.status(200).json({
      board: {
        id: updated._id.toString(),
        roomId: updated.roomId,
        version: updated.version,
        nodes: restoredNodes,
        edges: restoredEdges
      }
    });
  } catch (err) {
    return next(err);
  }
}
