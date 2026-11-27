import { Suspense } from "react";
import { Skeleton } from "@/components/comun/Skeleton";
import { Workspace } from "@/components/workspace/Workspace";

export default async function CollectionPage({ params }: { params: Promise<{ coleccion: string }> }) {
  const { coleccion } = await params;
  const collection = decodeURIComponent(coleccion);
  return (
    <Suspense fallback={<Skeleton className="min-h-48 w-full" />}>
      <Workspace key={collection} coleccion={collection} />
    </Suspense>
  );
}
