
import { Router } from "express";
import { BillingController } from "../controller/billing.controller";

const billingRoutes = Router();

billingRoutes.post("/meetings/:meetingId/billing",BillingController.generateBilling);

// POST /api/meetings/:meetingId/billing

export default billingRoutes;
