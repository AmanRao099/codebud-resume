import { Suspense } from "react";
import { HiveLoaderScreen } from "@/components/HiveLoader";
import { Queue } from "./Queue";

export default function QueuePage() {
  return (
    <Suspense fallback={<HiveLoaderScreen />}>
      <Queue />
    </Suspense>
  );
}
