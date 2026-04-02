import { Request, Response } from "express";
import { getDashboardData } from "@/services/dashboard.service";
import { ResponseFormatter } from "@/shared/utils/response.utils";

// ═══════════════════════════════════════════════════════════════════════════════
// J1 — GET /api/dashboard
// ═══════════════════════════════════════════════════════════════════════════════

export async function getDashboard(_req: Request, res: Response) {
  const data = await getDashboardData();
  return ResponseFormatter.success(res, "Dashboard data retrieved", data);
}
