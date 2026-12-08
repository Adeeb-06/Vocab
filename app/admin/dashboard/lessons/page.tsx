import { redirect } from "next/navigation";

export default function LessonsRedirectPage() {
  redirect("/admin/dashboard/lesson");
}
