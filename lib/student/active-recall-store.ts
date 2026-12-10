import { ObjectId, type Collection } from "mongodb";
import { getAudioDatabase } from "@/lib/mongodb-audio";

export interface ActiveRecallSessionRecord {
  _id: ObjectId;
  userId: ObjectId;
  dateKey: string;
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
  wordIds: string[];
  reviewSnapshot: unknown;
  sessionState: unknown | null;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export async function getActiveRecallSessionCollection(): Promise<Collection<ActiveRecallSessionRecord>> {
  const database = await getAudioDatabase();
  return database.collection<ActiveRecallSessionRecord>("user_active_recall_sessions");
}
