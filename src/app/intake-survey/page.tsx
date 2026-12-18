import type { Metadata } from "next";
import { Inter } from "next/font/google";

import { IntakeSurvey } from "@/components/intake-survey";
import { cn } from "@/lib/utils";
import styles from "./preview.module.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: { absolute: "Minhas competências · Pitang" },
  description: "Autoavaliação individual de competências da Pitang.",
};

export default function IntakeSurveyPage() {
  return (
    <main data-pitang="" lang="pt-BR" className={cn(inter.className, styles.preview, "min-h-svh")}>
      <div className="px-4 sm:px-8">
        <IntakeSurvey />
      </div>
    </main>
  );
}
