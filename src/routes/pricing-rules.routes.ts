import { Router } from "express";
import * as pricingRuleController from "@/controllers/admin/admin-pricing-rules.controller";

const router = Router();

router.post("/", pricingRuleController.createPricingRuleHandler);
router.get("/", pricingRuleController.listPricingRulesHandler);
router.get("/:id", pricingRuleController.getPricingRuleHandler);
router.patch("/:id", pricingRuleController.updatePricingRuleHandler);
router.delete("/:id", pricingRuleController.deactivatePricingRuleHandler);

export default router;
