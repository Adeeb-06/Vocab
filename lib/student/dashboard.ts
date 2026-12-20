export interface StudentDashboardStats {
  firstName: string;
  today: string;
  todayLearningMinutes: number;
  weeklyActivity: Array<{ dateKey: string; learningSeconds: number }>;
  daysActive: number;
  currentStreak: number;
  completedLessonCount: number;
  recallAccuracy: number | null;
  recallQuestionCount: number;
}

export async function fetchStudentDashboardStats(): Promise<StudentDashboardStats> {
  const response = await fetch("/api/student/dashboard", { credentials: "include" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Could not load dashboard stats.");
  return data as StudentDashboardStats;
}

export async function recordStudentLearningTime(durationSeconds: number, keepalive = false): Promise<void> {
  const response = await fetch("/api/student/learning-time", {
    method: "POST",
    credentials: "include",
    keepalive,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ durationSeconds }),
  });
  if (!response.ok) throw new Error("Could not save learning time.");
}
