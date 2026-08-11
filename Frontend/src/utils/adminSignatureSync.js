import { createCrossTabSync } from "./crossTabSync";

const sync = createCrossTabSync("insaf-admin-signature-updated");

export const notifyAdminSignatureUpdated = (detail = {}) => sync.notify(detail);
export const subscribeAdminSignatureUpdated = (callback) => sync.subscribe(callback);
