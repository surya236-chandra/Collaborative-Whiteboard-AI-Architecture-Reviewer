import { Router } from "express";
import {
  AICopilotRequestSchema,
  AIGenerateRequestSchema,
  AIInterviewGradeSchema,
  AIInterviewStartSchema,
  AIReviewRequestSchema
} from "@archboard/shared";
import { optionalAuth, requireAuth } from "../middleware/authMiddleware.js";
import { validateBody } from "../middleware/validateMiddleware.js";
import { createAIController } from "../controllers/aiController.js";

export function createAIRouter(_limiters, { aiClientOverride = null } = {}) {
  const router = Router();
  const controller = createAIController({ aiClientOverride });

  router.post("/review", requireAuth, validateBody(AIReviewRequestSchema), controller.reviewBoard);
  router.get("/reviews/:boardId", optionalAuth, controller.listReviews);
  router.post(
    "/generate",
    requireAuth,
    validateBody(AIGenerateRequestSchema),
    controller.generateDiagram
  );
  router.post(
    "/copilot",
    requireAuth,
    validateBody(AICopilotRequestSchema),
    controller.copilotAsk
  );
  router.post(
    "/interview/start",
    requireAuth,
    validateBody(AIInterviewStartSchema),
    controller.interviewStart
  );
  router.post(
    "/interview/grade",
    requireAuth,
    validateBody(AIInterviewGradeSchema),
    controller.interviewGrade
  );

  return router;
}
