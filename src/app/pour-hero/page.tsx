import type { Metadata } from "next";
import { Inter } from "next/font/google";

import { PourHero } from "@/components/pour-hero";
import { cn } from "@/lib/utils";
import styles from "./preview.module.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: { absolute: "Autoavaliação de competências · Pitang" },
  description: "Conheça seus pontos fortes e veja quais competências desenvolver na Pitang.",
};

export default function PourHeroPage() {
  return (
    <main data-pitang="" lang="pt-BR" className={cn(inter.className, styles.preview)}>
      <PourHero
        headline={["Suas competências.", "Seu próximo passo."]}
        description="Na autoavaliação da Pitang, conte como você trabalha com IA no dia a dia. Veja seus pontos fortes e o que desenvolver no seu papel."
        primaryAction={{ label: "Iniciar autoavaliação", href: "/intake-survey" }}
        secondaryAction={{ label: "Como funciona", href: "#como-funciona" }}
      />
    </main>
  );
}
