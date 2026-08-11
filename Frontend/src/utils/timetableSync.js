import { createCrossTabSync } from "./crossTabSync";

const sync = createCrossTabSync("insaf-timetable-updated");

export const notifyTimetableUpdated = (detail = {}) => sync.notify(detail);
export const subscribeTimetableUpdated = (callback) => sync.subscribe(callback);
