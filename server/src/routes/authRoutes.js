import { Router } from "express";
import {
  ChangePasswordSchema,
  DeleteAccountSchema,
  EmailOtpRequestSchema,
  EmailOtpVerifySchema,
  LoginSchema,
  RegisterSchema,
  UpdateProfileSchema
} from "@archboard/shared";
import { validateBody } from "../middleware/validateMiddleware.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import {
  changePassword,
  deleteOwnAccount,
  demoLogin,
  exportAccountData,
  login,
  logout,
  logoutAllDevices,
  me,
  refresh,
  register,
  requestEmailOtp,
  resendVerification,
  updateProfile,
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
  router.post("/logout-all", requireAuth, logoutAllDevices);
  router.get("/me", requireAuth, me);
  router.patch("/profile", requireAuth, validateBody(UpdateProfileSchema), updateProfile);
  router.post("/change-password", authLimiter, requireAuth, validateBody(ChangePasswordSchema), changePassword);
  router.get("/export-data", requireAuth, exportAccountData);
  router.delete("/account", authLimiter, requireAuth, validateBody(DeleteAccountSchema), deleteOwnAccount);

  return router;
}
