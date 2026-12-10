import { Suspense } from "react";
import { HiveLoaderScreen } from "@/components/HiveLoader";
import { ReviewScreen } from "./ReviewScreen";

export default function ReviewPage() {
  return (
    <Suspense fallback={<HiveLoaderScreen />}>
      <ReviewScreen />
    </Suspense>
  );
}
