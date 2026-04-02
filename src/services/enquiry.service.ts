// ═══════════════════════════════════════════════════════════════════════════════
// Enquiry Service
// ═══════════════════════════════════════════════════════════════════════════════
//
// Slot availability logic has been moved to src/services/slot.service.ts
// This maintains backwards compatibility for existing imports.
// ═══════════════════════════════════════════════════════════════════════════════

import { checkSlotAvailability } from "@/services/slot.service";

// Re-export for backwards compatibility with existing code
export { checkSlotAvailability };
