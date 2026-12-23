import { notFound } from "next/navigation";

import { Kit } from "./kit";

/** Pagina di lavoro per controllare i componenti: esiste solo in sviluppo. */
export default function KitPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Kit />;
}
