import type { Metadata } from "next";
import { LegalShell } from "@/components/legal-shell";

export const metadata: Metadata = {
  title: "Termos de uso — Kapon Marketing",
  description:
    "Termos de uso do dashboard Kapon Marketing, usado para planejar, aprovar e publicar conteúdo do Kapon em Prado/BA.",
};

export default function TermosPage() {
  return (
    <LegalShell title="Termos de uso" updatedAt="10 de dezembro de 2026">
      <p>
        O <strong>Kapon Marketing</strong> é o painel interno usado para
        planejar, aprovar e publicar o conteúdo do Kapon — marketplace de
        serviços e turismo de Prado/BA — e para acompanhar campanhas de busca no
        Google Ads.
      </p>

      <h2>1. Quem usa</h2>
      <p>
        O painel é operado apenas por administradores autorizados do Kapon. Não
        há cadastro público: o acesso é interno e cada ação registrada no painel
        fica associada a um aprovador identificado.
      </p>

      <h2>2. Conexão das contas</h2>
      <ul>
        <li>
          A conexão de Instagram, TikTok e Google Ads acontece pelo login
          oficial (OAuth) de cada plataforma, com os escopos exibidos na tela de
          Conexões.
        </li>
        <li>
          O Kapon nunca solicita a senha da conta. Códigos de verificação em duas
          etapas permanecem com o responsável pelo perfil.
        </li>
        <li>
          A autorização pode ser revogada a qualquer momento pelo botão{" "}
          <strong>Desconectar</strong> no painel ou diretamente nas configurações
          de segurança de cada plataforma.
        </li>
      </ul>

      <h2>3. Conteúdo publicado</h2>
      <p>
        Toda publicação passa por proposta da IA e aprovação humana antes de
        ir ao ar. O Kapon é responsável pelo conteúdo que publica e se
        compromete a respeitar as políticas de comunidade e de anúncios de cada
        plataforma, além da legislação brasileira.
      </p>

      <h2>4. Uso aceitável</h2>
      <ul>
        <li>Não usar o painel para publicar conteúdo enganoso, ilegal ou de terceiros sem autorização.</li>
        <li>Não tentar contornar limites de orçamento ou as regras de aprovação.</li>
        <li>Não compartilhar credenciais de acesso ao painel.</li>
      </ul>

      <h2>5. Limitação</h2>
      <p>
        O painel depende da disponibilidade das APIs da Meta, do TikTok e do
        Google. Interrupções, limites de cota ou mudanças de política dessas
        plataformas podem impedir uma publicação ou medição temporariamente. Os
        pacotes gerados continuam disponíveis para publicação manual.
      </p>

      <h2>6. Alterações</h2>
      <p>
        Estes termos podem ser atualizados conforme a operação evoluir. A data
        no topo indica a versão em vigor.
      </p>

      <h2>7. Contato</h2>
      <p>
        Dúvidas sobre estes termos:{" "}
        <a
          href="mailto:contatokapon@gmail.com"
          className="font-medium text-zinc-800 underline underline-offset-2"
        >
          contactokapon@gmail.com
        </a>
        .
      </p>
    </LegalShell>
  );
}
