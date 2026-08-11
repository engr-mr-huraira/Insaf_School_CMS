import { Router } from "express";
import { login, logout, me, getSignature, putSignature } from "./auth.controller.js";
import { protect } from "../../middleware/authMiddleware.js";

const router = Router();

router.post("/login", login);
router.post("/logout", logout);
router.get("/me", protect, me);
router.get("/me/signature", protect, getSignature);
router.put("/me/signature", protect, putSignature);

export default router;
