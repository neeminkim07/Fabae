import express from "express";
import { refreshToken, requestPasswordReset, resetPassword, signIn, signOut, signUp } from "../controllers/authController.js";
import { createRateLimit } from "../middlewares/rateLimit.js";
import { requireTrustedOrigin } from "../middlewares/csrfOrigin.js";

const router = express.Router();

const signUpLimit = createRateLimit({ limit: 5, windowMs: 15 * 60 * 1000 });
const signInLimit = createRateLimit({ limit: 10, windowMs: 15 * 60 * 1000 });
const refreshLimit = createRateLimit({ limit: 60, windowMs: 15 * 60 * 1000 });
const passwordResetRequestLimit = createRateLimit({ limit: 5, windowMs: 15 * 60 * 1000 });
const passwordResetLimit = createRateLimit({ limit: 10, windowMs: 15 * 60 * 1000 });

router.post("/signup", signUpLimit, signUp);

router.post("/signin", requireTrustedOrigin, signInLimit, signIn);
router.post("/forgot-password", requireTrustedOrigin, passwordResetRequestLimit, requestPasswordReset);
router.post("/reset-password", requireTrustedOrigin, passwordResetLimit, resetPassword);

router.post("/signout", requireTrustedOrigin, signOut);

router.post("/refresh", requireTrustedOrigin, refreshLimit, refreshToken);

export default router;
