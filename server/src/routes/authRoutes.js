import { Router } from "express";
import {
  EmailOtpRequestSchema,
  EmailOtpVerifySchema,
  LoginSchema,
  RegisterSchema
} from "@archboard/shared";
import { validateBody } from "../middleware/validateMiddleware.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import {
  demoLogin,
  login,
  logout,
  me,
  refresh,
  register,
  requestEmailOtp,
  resendVerification,
  verifyEmail,
  verifyEmailOtp
} from "../controllers/authController.js";

export function createAuthRouter({ authLimiter, demoLimiter }) {
  const router = Router();

  router.post("/register", authLimiter, validateBody(RegisterSchema), register);
  router.post("/login", authLimiter, validateBody(LoginSchema), login);
  router.post("/verify-email", authLimiter, validateBody(EmailOtpVerifySchema), verifyEmail);
  router.post("/resend-verification", authLimiter, requireAuth, resendVerification);
  router.post("/request-otp", authLimiter, validateBody(EmailOtpRequestSchema), requestEmailOtp);
  router.post("/verify-otp", authLimiter, validateBody(EmailOtpVerifySchema), verifyEmailOtp);
  router.post("/demo", demoLimiter, demoLogin);
  router.post("/refresh", refresh);
  router.post("/logout", requireAuth, logout);
  router.get("/me", requireAuth, me);

  return router;
}
