import { Router } from "express";
import * as policyController from "@/controllers/admin/admin-cancellation-policies.controller";

const router = Router();

router.post("/", policyController.createPolicyHandler);
router.get("/", policyController.listPoliciesHandler);
router.get("/:id", policyController.getPolicyHandler);
router.patch("/:id", policyController.updatePolicyHandler);
router.delete("/:id", policyController.deactivatePolicyHandler);

export default router;
