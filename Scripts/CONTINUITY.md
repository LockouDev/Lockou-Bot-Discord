# Continuidade: deploy e memória do Lockou-Bot (2026-12-02)

## Estado atual
- Bot roda na VPS Oracle (host e usuário em `deploy.json`), pasta `/home/ubuntu/Lockou-Bot`, pm2 nome `Lockou-Bot`.
- pm2 ids: 0 SpokyBot, 1 kroman, 2 Lockou-Bot (reordenados com `pm2 save && pm2 kill && pm2 resurrect`; backup em `~/.pm2/dump.pm2.bak-ids`).
- Processo criado por `ecosystem.config.cjs` (bun `--smol`, `max_memory_restart` 250M). Mudar esse arquivo exige recriar: `pm2 delete Lockou-Bot && pm2 start ecosystem.config.cjs && pm2 save` (isso muda o id; reordenar de novo com kill/resurrect).
- Memória: 110,6 MB → ~85-89 MB. Base Bun + discord.js ≈ 72 MB.

## Deploy
- `bun run deploy` envia só o que mudou (hash), apaga no servidor o que sumiu, checa sintaxe, roda `bun install` se package.json mudar e reinicia no pm2.
- Config em `deploy.json` (gitignored). Usa o ssh do Git (`C:\Program Files\Git\usr\bin\ssh.exe`) porque o ssh do Windows recusa a chave da VPS (permissões abertas; caminho em `deploy.json`).
- `Registro/` nunca é enviado (autorizações reais ficam no servidor).
- Dono quer deploy só quando houver alteração (não deixar `deploy:watch` rodando).

## Mudanças de memória feitas
- sharp e exifr carregam sob demanda (`loadSharp()` em Services/ImageProcessing.ts).
- index.ts: só intent Guilds, caches zerados (como no Kroman).
- /gerarpix usa fetch direto na API do Mercado Pago (não testado com cobrança real).
- 17 testes (`bun test`) passando.

## /procurar reescrito (2026-12-11)
- Usa `POST apis.roblox.com/profile-platform-api/v1/profiles/get` (cookie + x-csrf-token), componente `UserProfileHeader`: traz `isRobloxPlus`, `isPremium`, `isVerified` e `counts` (com flags `is...CountEnabled` → "Oculto"). Sem 429 em 18 pedidos seguidos
- O antigo `friends.roblox.com/.../followers/count` dá 429 quase sempre pela VPS; ficou só como reserva se a API de perfil falhar
- Campo "Premium" virou "Roblox Plus" (Premium antigo aparece como "Premium antigo"); "Total de Amigos" virou "Conexões"; uma resposta só, sem "Carregando"
- Emoji do Plus: `<:RobloxPlus:1581139302581014558>` (constante `PlusEmoji` em procurar.ts), aplicado em 2026-12-11
- node_modules local está quebrado (discord.js sem `client/BaseClient`); testes foram rodados no servidor. Rodar `bun install` local se precisar testar aqui

## Revisão de chamadas lentas (2026-12-11)
- /roupa: detalhes + XML em paralelo, timeout 10 s, voltou a funcionar com assetdelivery **v1** (0,3-0,6 s). A **v2** dá 429 sempre pela VPS, não usar
- /banner: uma chamada ao Discord em vez de duas
- /pagar: foto e elegibilidade em paralelo, timeout 10 s; o Pagamento.py (login + 2FA) continua sendo a parte lenta
- /converter e /devex: timeout de 8 s na AwesomeAPI (responde em ~0,04 s da VPS)

## /pagar retirado (2026-12-12)
- Renomeado para `Commands/Utilidades/pagar.ts.disabled` (via git mv); o servidor removeu o comando do Discord ("Comando removido: pagar")
- Para voltar: renomear para `pagar.ts` e rodar `bun run deploy`

## Pendências
- Dono testar `/gerarpix` uma vez.
- Utils/ está no .gitignore mas é importado (pagar/autorizar).
- Nada foi commitado.

## /devex atualizado (2026-12-12)
- Fonte oficial: create.roblox.com/docs/pt-br/production/monetization/developer-exchange (help.roblox.com dá 403 para fetch; abrir pelo navegador do app)
- Mostra sempre as 3 taxas: padrão 0,0038 ($114 por 30k), EUA 18+ verificados 0,0054 (só produtos/passes/assinaturas/servidores privados de jogadores dos EUA verificados, jogos elegíveis), saldo antigo 0,0035 (Robux ganhos antes de 05/09/2025)
- Opção `old_conversion_rate` removida; `taxa` (-5 USD) e `fx_fee` mantidas
- Aviso quando o valor está abaixo do mínimo de 30.000 Robux Ganhos
- Textos novos só em pt-BR e en-US; outros idiomas caem no en-US
