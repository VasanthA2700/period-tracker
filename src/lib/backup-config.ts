/**
 * The only file that differs between apps for Google Drive backup. The other
 * backup files (backup-crypto, google-drive, cloud-backup, drive-backup) are
 * the same in every app; copy them as they are.
 */
import { AppData, parseBackup } from "./cycle";

export type { AppData };

/** Names the Drive file, local storage keys and the encrypted file's label. Never change it once shipped. */
export const APP_ID = "cycle-tracker";
export const ITEMS = "entries";
export const ACCENT_BUTTON = "bg-rose-500";
/** Periods plus logged days, so a log with no periods still counts. */
export const countItems = (d: AppData) => d.periods.length + Object.keys(d.logs).length;
export const serializeData = (d: AppData) => JSON.stringify(d);
export const parseData = parseBackup;
