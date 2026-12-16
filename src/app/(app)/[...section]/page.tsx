// Unknown paths inside the app: render the in-shell not-found page ((app)/not-found.tsx) rather than the bare default.
import { notFound } from "next/navigation";

export default function UnknownSection() {
  notFound();
}
