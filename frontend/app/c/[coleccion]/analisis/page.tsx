import { Suspense } from "react";
import { AnalysisView } from "@/components/analisis/AnalysisView";
import { Skeleton } from "@/components/comun/Skeleton";

export default async function AnalysisPage({ params }: { params: Promise<{ coleccion: string }> }) {
  const { coleccion } = await params;
  const collection = decodeURIComponent(coleccion);
  return (
    <Suspense fallback={<Skeleton className="min-h-48 w-full" />}>
      <AnalysisView key={collection} coleccion={collection} />
    </Suspense>
  );
}
