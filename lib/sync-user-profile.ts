
import type { User as FirebaseUser } from "firebase/auth";
import { readApiResponse } from "@/lib/read-api-response";

type SyncUserProfileResponse = {
  user: {
    id: string;
    name: string;
    email: string;
    image: string | null;
    role: "user" | "admin";
    createdAt: string;
  };
};

export async function syncUserProfile(
  firebaseUser: FirebaseUser,
  name?: string
) {
  const idToken = await firebaseUser.getIdToken();

  const response = await fetch("/api/users/me", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(name ? { name } : {}),
  });

  const result = await readApiResponse<SyncUserProfileResponse>(response, "Profile sync");
  return result.user;
}
