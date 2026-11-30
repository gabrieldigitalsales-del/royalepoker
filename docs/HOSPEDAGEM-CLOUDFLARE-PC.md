# Poker Royale — hospedagem gratuita no PC com Cloudflare

## Isolamento

- **GitHub:** repositório exclusivo `gabrieldigitalsales-del/royalepoker`.
- **Cloudflare:** túnel reservado **`poker-royale-pc`**, ID `32e8909c-e628-45ca-bfe5-f9086ca6418d`, criado na conta existente. O túnel nomeado está **inativo** até receber um domínio/subdomínio dedicado e um conector instalado no computador.
- **Windows:** porta local `127.0.0.1:4190`; dados locais em `data/poker-royale-pc.sqlite` caso não seja configurado um `DATABASE_URL` PostgreSQL.
- **Arquivos dos demais aplicativos:** não são alterados. Nenhum registro DNS existente foi modificado.
- **Sem domínio exclusivo disponível agora:** usa-se **Quick Tunnel** `https://...trycloudflare.com` temporário, que NÃO é o túnel nomeado. O endereço muda a cada inicialização.

## 1. Instalação no Windows (somente uma vez)

Instale:

1. [Node.js 24 ou superior](https://nodejs.org/) — precisa incluir `npm`.
2. [Python 3.11 ou superior](https://www.python.org/downloads/windows/) — marque **Add Python to PATH**.
3. `cloudflared` oficial da Cloudflare, no Terminal/PowerShell:

```powershell
winget install --id Cloudflare.cloudflared -e
```

Feche e reabra o terminal depois da instalação.

Baixe o código de **https://github.com/gabrieldigitalsales-del/royalepoker** (Code > Download ZIP), extraia numa pasta exclusiva, por exemplo `C:\PokerRoyale\`. Alternativamente: `git clone https://github.com/gabrieldigitalsales-del/royalepoker.git C:\PokerRoyale`.

## 2. Iniciar jogo e publicar link gratuitamente

Dê dois cliques no arquivo `scripts\INICIAR-POKER-ROYALE.cmd` dentro do projeto.

O script:
- verifica Node e Python;
- executa `npm ci` apenas se as dependências ainda não estiverem presentes;
- gera o build React + servidor, caso ainda não exista;
- inicia o servidor real do jogo, incluindo WebSocket e motor Python, **somente em `127.0.0.1:4190`**;
- confirma `/health`;
- executa `cloudflared tunnel --url http://127.0.0.1:4190`;
- imprime no terminal o **link público temporário** `https://<aleatorio>.trycloudflare.com`.

Copie o endereço e envie aos jogadores. **Deixe o computador ligado e a janela aberta enquanto jogam.** Ctrl+C encerra o túnel e o servidor iniciado por ele. Não é necessário abrir portas no roteador.

Para jogar **somente no próprio computador**, sem publicar na internet:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\poker-royale-windows.ps1 -Modo local
```

Se alterou arquivos do jogo e quer recompilar:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\poker-royale-windows.ps1 -Recompilar
```

## Dados, contas e segurança

- **Atenção:** sem `DATABASE_URL` no arquivo privado `.env`, as contas, fichas, salas e históricos ficam no banco SQLite **local**, não são importados automaticamente do Render/Supabase. Os jogadores podem precisar se cadastrar novamente. Para reutilizar as contas existentes, configure `DATABASE_URL` no `.env` **privado** com a conexão PostgreSQL já preparada para o Poker Royale, observando o esquema `pokeroyale_private`. Nunca envie esse arquivo ao GitHub.
- Para controlar quem pode se cadastrar, configure `CLUB_BETA_CODE` no arquivo privado `.env` **antes** de expor a URL.
- Faça cópias de segurança de `data/` com o jogo desligado. O arquivo `.gitignore` exclui essa pasta e `.env` do Git.
- O navegador deve acessar o jogo **pela URL do túnel**. Mantenha `VITE_SERVER_URL` vazio na compilação para API e WebSocket usarem a própria origem. Não exponha a porta 4190 no roteador.
- O link `trycloudflare.com` é para **testes**, não representa disponibilidade permanente ou compromisso de uptime da Cloudflare.
- O nome `poker-royale-pc` no Cloudflare está reservado para um **túnel gerenciado permanente**. Para publicar uma URL fixa será necessário um domínio próprio adequado ao Poker Royale, criar um hostname DNS dedicado, configurar o serviço de origem `http://127.0.0.1:4190` e instalar o conector `cloudflared` no PC usando o token de túnel obtido diretamente do painel Cloudflare. **Não publique o token em scripts, GitHub ou mensagens.**
- O domínio `giftexcellence.com.br` pertence a outro projeto e **não será usado nem modificado**.
- O antigo Render suspenso não foi apagado; o GitHub continua íntegro.

## Diagnóstico

1. Verifique `http://127.0.0.1:4190/health` no próprio PC. Deve responder JSON com `"ok":true` e `"active":true`.
2. Se o jogo não abrir localmente, verifique Node 24+, Python 3.11+, dependências e a saída de `npm run build`.
3. Se abrir localmente mas o público não acessar, confira a conexão do `cloudflared` e se o endereço temporário atual foi copiado corretamente.
4. Se aparecer erro de porta em uso, feche a instância *anterior do Poker Royale*. O script evita encerrar outros aplicativos.
5. Se jogadores perderem contas ao mudar do Render para o PC, verifique se está usando o **mesmo PostgreSQL**, ou se passou a usar o SQLite local. Não apague bancos nem saldos para tentar corrigir o acesso.
