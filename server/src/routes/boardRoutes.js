import { Router } from "express";
import {
  BoardCreateSchema,
  BoardSharingSchema,
  BoardUpdateSchema,
  SnapshotCreateSchema
} from "@archboard/shared";
import { optionalAuth, requireAuth } from "../middleware/authMiddleware.js";
import { requireBoardRole } from "../middleware/boardRbacMiddleware.js";
import { validateBody } from "../middleware/validateMiddleware.js";
import {
  createBoard,
  deleteBoard,
  forkBoard,
  getBoard,
  listBoards,
  updateBoard,
  updateSharing
} from "../controllers/boardController.js";
import {
  createSnapshot,
  listSnapshots,
  restoreSnapshot
} from "../controllers/snapshotController.js";

export function createBoardRouter() {
  const router = Router();

  router.get("/", requireAuth, listBoards);
  router.post("/", requireAuth, validateBody(BoardCreateSchema), createBoard);

  router.get("/:roomId", optionalAuth, requireBoardRole("viewer"), getBoard);
  router.put(
    "/:roomId",
    requireAuth,
    requireBoardRole("editor"),
    validateBody(BoardUpdateSchema),
    updateBoard
  );
  router.delete("/:roomId", requireAuth, requireBoardRole("owner"), deleteBoard);
  router.patch(
    "/:roomId/sharing",
    requireAuth,
    requireBoardRole("owner"),
    validateBody(BoardSharingSchema),
    updateSharing
  );
  router.post("/:roomId/fork", requireAuth, requireBoardRole("viewer"), forkBoard);

  // Snapshots sub-routes
  router.get("/:roomId/snapshots", optionalAuth, requireBoardRole("viewer"), listSnapshots);
  router.post(
    "/:roomId/snapshots",
    requireAuth,
    requireBoardRole("editor"),
    validateBody(SnapshotCreateSchema),
    createSnapshot
  );
  router.post(
    "/:roomId/snapshots/:snapshotId/restore",
    requireAuth,
    requireBoardRole("editor"),
    restoreSnapshot
  );

  return router;
}
