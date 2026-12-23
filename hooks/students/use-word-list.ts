import { useQuery } from "@tanstack/react-query";
import { fetchStudentWordList } from "@/lib/student/word-list";

export function useStudentWordList() {
  return useQuery({
    queryKey: ["student", "word-list"],
    queryFn: fetchStudentWordList,
    staleTime: 30_000,
  });
}
