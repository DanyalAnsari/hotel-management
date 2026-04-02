export enum slotCodes {
  FULL_DAY = "FULL_DAY",
  MORNING = "MORNING",
  EVENING = "EVENING",
}

export function getConflictingSlots(slotCode: slotCodes): slotCodes[] {
  const { MORNING, EVENING, FULL_DAY } = slotCodes;
  const slotConflicts = {
    FULL_DAY: [MORNING, EVENING, FULL_DAY],
    MORNING: [MORNING, FULL_DAY],
    EVENING: [EVENING, FULL_DAY],
  };

  const slotConflict = slotConflicts[slotCode];

  return slotConflict;
}
