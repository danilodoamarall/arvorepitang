import Panel from "./panel";
import "./panel.css";

export const metadata = {
  title: { absolute: "Painel de competências · Pitang" },
  description:
    "Seu mapa de competências, sua stack técnica e seu plano de evolução.",
};

export default function Page() {
  return (
    <main data-pitang="" lang="pt-BR" className="pitang antialiased" data-theme-scope="">
      <Panel />
    </main>
  );
}
