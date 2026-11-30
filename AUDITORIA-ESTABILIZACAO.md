# Poker Royale — revisão de estabilização (30/11/2026)

## Identidade preservada
A mesa roxa original, aro dourado, avatares, fichas, efeitos especiais, motor de poker, modalidades, rake, carteiras e o inicializador INICIAR-POKER-ROYALE.bat permanecem.

## Correções
- A rota /carteira abre o componente RoyalWallet, em vez de retornar ao Lobby.
- Testes de cartas atualizados para verificar o componente SVG único atualmente usado. Não exigem mais a marcação antiga .card-emblem.
- Teste browser evita exceção ao consultar elementos de carta intencionalmente removidos.
- Operação administrativa de crédito bloqueia overflow aritmético.
- Duas famílias conflitantes de regras Run-3 removidas do CSS final. Regra ativa e coordenadas inline harmonizadas.

## Limites de verificação
Estas alterações foram auditadas por leitura do código. A homologação só pode ser afirmada após `npm ci`, `npm run build`, `npm test`, `npm run test:browser` e testes de multiplayer com capturas visuais.
O funcionamento de operações de fichas e variantes exóticas deve ser certificado em ambiente isolado antes de disponibilizar a terceiros.
