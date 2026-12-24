import { Router } from "express";
import { AdminUpdateQuotaSchema, AdminUpdateStatusSchema } from "@archboard/shared";
import { requireAdmin, requireAuth } from "../middleware/authMiddleware.js";
import { validateBody } from "../middleware/validateMiddleware.js";
import {
  deleteUserAccount,
  getAdminOverview,
  listAllBoards,
  listAllUsers,
  listAuditLogs,
  updateUserQuota,
  updateUserStatus
} from "../controllers/adminController.js";

export function createAdminRouter() {
  const router = Router();

  router.use(requireAuth, requireAdmin);

  router.get("/overview", getAdminOverview);
  router.get("/users", listAllUsers);
  router.patch("/users/:userId/quota", validateBody(AdminUpdateQuotaSchema), updateUserQuota);
  router.patch("/users/:userId/status", validateBody(AdminUpdateStatusSchema), updateUserStatus);
  router.delete("/users/:userId", deleteUserAccount);
  router.get("/boards", listAllBoards);
  router.get("/audit-logs", listAuditLogs);

  return router;
}
