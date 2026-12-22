import { redirect } from "next/navigation";

export default function ComparisonsPage() {
  redirect("/squad/viewer?tab=compare");
}
