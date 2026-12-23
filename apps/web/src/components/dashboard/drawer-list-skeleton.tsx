import { Sk, SkStatus } from "@/components/skeletons/sk";

/** Elenco di una scheda del drawer mentre arriva: titolo e qualche riga. */
export function DrawerListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="sk-page" aria-busy="true">
      <SkStatus />
      <Sk w={128} h={16} style={{ margin: "10px 0 14px" }} />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="udrawer-sk-row">
          <Sk w={i % 2 === 0 ? 170 : 130} h={13} />
          <Sk w={112} h={13} />
        </div>
      ))}
    </div>
  );
}
