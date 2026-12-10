import type { Metadata } from "next";
import { LegalShell } from "@/components/legal-shell";

export const metadata: Metadata = {
  title: "Política de privacidade — Kapon Marketing",
  description:
    "Como o dashboard Kapon Marketing trata dados das contas conectadas, publicações e métricas, conforme a LGPD.",
};

export default function PrivacidadePage() {
  return (
    <LegalShell
      title="Política de privacidade"
      updatedAt="10 de dezembro de 2026"
    >
      <p>
        Esta política descreve como o <strong>Kapon Marketing</strong> trata
        dados ao operar as contas oficiais do Kapon nas plataformas digitais.
      </p>

      <h2>1. Dados que tratamos</h2>
      <ul>
        <li>
          <strong>Dados da conta conectada:</strong> identificador do perfil,
          @handle, nome de exibição, foto e contagens públicas (seguidores,
          publicações), além da Página do Facebook vinculada ao Instagram.
        </li>
        <li>
          <strong>Tokens de acesso:</strong> credenciais emitidas pelas
          plataformas após o login oficial, guardadas cifradas (AES-256-GCM) no
          servidor.
        </li>
        <li>
          <strong>Registros de operação:</strong> propostas geradas, decisões de
          aprovação, execuções, pacotes de publicação e URLs dos posts
          publicados.
        </li>
        <li>
          <strong>Métricas agregadas:</strong> alcance, engajamento e desempenho
          das campanhas de busca.
        </li>
      </ul>

      <h2>2. Para que usamos</h2>
      <ul>
        <li>Publicar o conteúdo aprovado por um humano no perfil oficial.</li>
        <li>Medir o resultado das publicações e das campanhas.</li>
        <li>Manter a trilha de auditoria de quem aprovou e o que foi executado.</li>
      </ul>
      <p>
        Não vendemos dados, não montamos perfis de terceiros e não usamos as
        informações para finalidades diferentes destas.
      </p>

      <h2>3. Compartilhamento</h2>
      <p>
        Os dados transitam apenas com as plataformas necessárias à operação —
        Meta (Instagram/Facebook), TikTok e Google — por meio das APIs oficiais,
        nos escopos autorizados. O servidor do painel guarda o estado da operação
        e os tokens cifrados.
      </p>

      <h2>4. Cookies</h2>
      <p>
        Usamos apenas cookies essenciais: o cookie de estado do OAuth
        (<code className="font-mono text-[12px]">kapon_oauth_state</code>), com
        validade de 10 minutos, e a sessão do painel. Não há cookies de
        publicidade ou rastreamento.
      </p>

      <h2>5. Retenção</h2>
      <ul>
        <li>Tokens: mantidos enquanto a conta estiver conectada.</li>
        <li>Registros de aprovação e execução: até 24 meses, para auditoria.</li>
        <li>Métricas: mantidas de forma agregada.</li>
      </ul>

      <h2>6. Segurança</h2>
      <p>
        O acesso ao painel é restrito a administradores do Kapon. Os tokens são
        cifrados em repouso e nunca são devolvidos ao navegador; o tráfego usa
        HTTPS.
      </p>

      <h2>7. Seus direitos (LGPD)</h2>
      <p>
        O titular pode solicitar confirmação de tratamento, acesso, correção,
        portabilidade ou exclusão dos dados, além de revogar a autorização de
        uma conta conectada. Para exercer, escreva para{" "}
        <a
          href="mailto:contatokapon@gmail.com"
          className="font-medium text-zinc-800 underline underline-offset-2"
        >
          contactokapon@gmail.com
        </a>
        . Respondemos em até 15 dias.
      </p>

      <h2>8. Exclusão de dados</h2>
      <ul>
        <li>
          <strong>Revogar o acesso:</strong> abra a tela Conexões do painel e
          use <strong>Desconectar</strong> na plataforma desejada — o token é
          apagado do servidor na hora.
        </li>
        <li>
          <strong>Apagar todo o histórico:</strong> envie um pedido para{" "}
          <a
            href="mailto:contatokapon@gmail.com?subject=Exclus%C3%A3o%20de%20dados"
            className="font-medium text-zinc-800 underline underline-offset-2"
          >
            contactokapon@gmail.com
          </a>{" "}
          com o assunto “Exclusão de dados”. A remoção dos registros de operação
          é feita em até 30 dias.
        </li>
        <li>
          <strong>Nas plataformas:</strong> a autorização também pode ser
          removida em Instagram/Facebook (Apps e sites) e TikTok (Gerenciar
          apps), no perfil conectado.
        </li>
      </ul>

      <h2>9. Contato do responsável</h2>
      <p>
        Kapon · Prado/BA —{" "}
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
