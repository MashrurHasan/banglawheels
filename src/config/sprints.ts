/**
 * Sprint gating configuration.
 * Maps every WBS deliverable ID to its sprint number.
 * The active sprint level is read from VITE_SPRINT_LEVEL (defaults to 4).
 */

export const SPRINT_LEVEL = Number(import.meta.env.VITE_SPRINT_LEVEL ?? 4)

/** Map of deliverable ID → sprint number, sourced directly from docs/backlog.csv */
export const DELIVERABLE_SPRINT: Record<string, number> = {
  '1.1': 1,
  '1.2': 1,
  '2.1': 1,
  '2.2': 1,
  '2.3': 1,
  '3.1': 1,
  '3.2': 1,
  '3.3': 1,
  '4.1': 2,
  '4.2': 2,
  '5.1': 2,
  '5.2': 2,
  '6.1': 2,
  '6.2': 2,
  '7.1': 2,
  '8.1': 3,
  '8.2': 3,
  '9.1': 3,
  '9.2': 3,
  '9.3': 3,
  '10.1': 3,
  '10.2': 3,
  '11.1': 4,
  '11.2': 4,
  '12.1': 4,
  '12.2': 4,
  '13.1': 4,
  '13.2': 4,
}

/** Returns true if the deliverable is active in the current sprint level */
export function isActive(deliverableId: string): boolean {
  return (DELIVERABLE_SPRINT[deliverableId] ?? 99) <= SPRINT_LEVEL
}

/** Returns the sprint number for a given deliverable */
export function sprintOf(deliverableId: string): number {
  return DELIVERABLE_SPRINT[deliverableId] ?? 99
}
