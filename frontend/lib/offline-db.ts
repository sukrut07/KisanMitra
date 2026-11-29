"use client";
import Dexie, { type Table } from "dexie";

export interface PendingDiaryRecord {
  id?: number;
  ownerId: number;
  farmId: number;
  request_id: string;
  kind: string;
  note: string;
  occurred: string;
  createdAt: number;
}

export interface PendingObservationRecord {
  id?: number;
  ownerId: number;
  farmId: number;
  requestId: string;
  note: string;
  photoBlob: Blob;
  photoName: string;
  createdAt: number;
}

export interface CachedSnapshot {
  key: string;
  ownerId: number;
  payload: unknown;
  updatedAt: number;
  expiresAt: number;
}

class KisanMitraOfflineDB extends Dexie {
  pendingDiary!: Table<PendingDiaryRecord, number>;
  pendingObservations!: Table<PendingObservationRecord, number>;
  cachedSnapshots!: Table<CachedSnapshot, string>;

  constructor() {
    super("kisanmitra-offline");
    this.version(1).stores({
      pendingDiary: "++id, ownerId, farmId, request_id",
      pendingObservations: "++id, ownerId, farmId, requestId",
      cachedSnapshots: "key, ownerId, expiresAt",
    });
  }
}

export const offlineDb = typeof window !== "undefined" ? new KisanMitraOfflineDB() : null;

export async function saveCachedSnapshot(
  key: string,
  ownerId: number,
  payload: unknown,
  ttlMs = 24 * 60 * 60 * 1000,
) {
  if (!offlineDb) return;
  const now = Date.now();
  await offlineDb.cachedSnapshots.put({
    key,
    ownerId,
    payload,
    updatedAt: now,
    expiresAt: now + ttlMs,
  });
}

export async function readCachedSnapshot<T>(key: string, ownerId: number): Promise<T | null> {
  if (!offlineDb) return null;
  const row = await offlineDb.cachedSnapshots.get(key);
  if (!row || row.ownerId !== ownerId || row.expiresAt < Date.now()) return null;
  return row.payload as T;
}

export async function clearOfflineDataOnLogout() {
  if (!offlineDb) return;
  await Promise.all([
    offlineDb.pendingDiary.clear(),
    offlineDb.pendingObservations.clear(),
    offlineDb.cachedSnapshots.clear(),
  ]);
}
