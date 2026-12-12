# Continuidade: Lockou-Bot (atualizado em 2026-12-12)

## Estado atual
- Bot roda na VPS Oracle (host e usuário em `deploy.json`), pasta `/home/ubuntu/Lockou-Bot`, pm2 nome `Lockou-Bot`
- pm2 ids: 0 SpokyBot, 1 kroman, 2 Lockou-Bot (reordenados com `pm2 save && pm2 kill && pm2 resurrect`; backup em `~/.pm2/dump.pm2.bak-ids`)
- Processo criado por `ecosystem.config.cjs` (bun `--smol`, `max_memory_restart` 250M). Mudar esse arquivo exige recriar: `pm2 delete Lockou-Bot && pm2 start ecosystem.config.cjs && pm2 save` (isso muda o id; reordenar de novo com kill/resurrect)
- Memória: 110,6 MB → ~85-89 MB. Base Bun + discord.js ≈ 72 MB
- Comandos ativos: ping, avatar, banner, porcentagem, converter, devex, procurar, roupa, doar, ocr, localizar, gerarpix (protegido), autorizar (só dono). Desativados: `ia.ts.disabled`, `pagar.ts.disabled`

## Git e GitHub
- Repositório: `LockouDev/Lockou-Bot-Discord` (público; antigo nome `Kroman`). Remote local já aponta para o nome novo
- Últimos commits enviados: `0eff86f` (Authorizations fora do Utils + /devex bonito), `195e68e` (32 idiomas + README), `314392f` (CONTINUITY) e `9aece03` (imposto dos EUA + layout do /devex). `master` local = `origin/master`
- **Nunca** colocar `Co-Authored-By: Claude` nos commits (dono pediu; está na memória do projeto). Os 2 commits que tinham a linha foram reescritos e enviados com force push
- O Git deste Windows não tem nome/e-mail configurados: commitar com `git -c user.name="Lockou" -c user.email="<e-mail do último commit>"` (pegar com `git log -1 --format=%ae`)
- Não commitar IP da VPS nem caminho de chave (repo é público). `.env`, `deploy.json`, `Utils/` e `Registro/` estão no `.gitignore`
- Contributors do GitHub ainda mostra "claude" e "northflank-cloud-build-run[bot]" por cache; a API de contribuidores já mostra só LockouDev (19). Se não sumir em ~1 semana, pedir ao suporte do GitHub para recalcular

## README (2026-12-12)
- `README.md` em PT-BR, sem ponto final, decorado com avatar do bot, selos shields.io (inclui "Idiomas 32") e emojis do bot via `cdn.discordapp.com/emojis/<id>.png` (33 imagens carregando)
- Seções: Por que ele é insano (tabela Recurso / Na prática), Fala 32 idiomas (tabela do /procurar em 10 idiomas + lista completa em <details>), Roblox (/procurar, /devex, /porcentagem, /roupa), IA e imagens (/localizar, /ocr), Utilidades, Comandos do dono, Por dentro (diagrama mermaid vertical)
- Não mostra Pix, IP nem comandos desativados
- No Windows as bandeiras emoji aparecem como letras (BR, US); é limitação do Windows, não do README

## Deploy
- A VPS e o GitHub às vezes dão timeout (internet instável); repetir uma vez resolve
- Agentes tradutores gravaram os JSON com json.dump: as linhas em branco entre grupos sumiram, conteúdo igual
- `bun run deploy` envia só o que mudou (hash), apaga no servidor o que sumiu, checa sintaxe, roda `bun install` se package.json mudar e reinicia no pm2
- Config em `deploy.json` (gitignored). Usa o ssh do Git (`C:\Program Files\Git\usr\bin\ssh.exe`) porque o ssh do Windows recusa a chave da VPS (permissões abertas; caminho em `deploy.json`)
- `Registro/` nunca é enviado (autorizações reais ficam no servidor)
- Dono quer deploy só quando houver alteração (não deixar `deploy:watch` rodando)
- No PowerShell usar `bun run deploy`; o arquivo `bun` na raiz do projeto atrapalha o `Start-Process bun`
- node_modules local está quebrado (discord.js sem `client/BaseClient`); testes de comandos são feitos no servidor copiando o arquivo para `~/Lockou-Bot/.tmp-test/` e apagando depois. Rodar `bun install` local se precisar testar aqui

## Mudanças de memória
- sharp e exifr carregam sob demanda (`loadSharp()` em Services/ImageProcessing.ts)
- index.ts: só intent Guilds, caches zerados (como no Kroman)
- /gerarpix usa fetch direto na API do Mercado Pago (não testado com cobrança real)
- 17 testes (`bun test`) passando

## /procurar reescrito (2026-12-11)
- Usa `POST apis.roblox.com/profile-platform-api/v1/profiles/get` (cookie + x-csrf-token), componente `UserProfileHeader`: traz `isRobloxPlus`, `isPremium`, `isVerified` e `counts` (com flags `is...CountEnabled` → "Oculto"). Sem 429 em 18 pedidos seguidos
- O antigo `friends.roblox.com/.../followers/count` dá 429 quase sempre pela VPS; ficou só como reserva se a API de perfil falhar
- Campo "Premium" virou "Roblox Plus" (Premium antigo aparece como "Premium antigo"); "Total de Amigos" virou "Conexões"; uma resposta só, sem "Carregando"; contas verificadas ganham ☑️
- Emoji do Plus: `<:RobloxPlus:1581139302581014558>` (constante `PlusEmoji` em procurar.ts)

## Revisão de chamadas lentas (2026-12-11)
- /roupa: detalhes + XML em paralelo, timeout 10 s, voltou a funcionar com assetdelivery **v1** (0,3-0,6 s). A **v2** dá 429 sempre pela VPS, não usar
- /banner: uma chamada ao Discord em vez de duas
- /converter e /devex: timeout de 8 s na AwesomeAPI (responde em ~0,04 s da VPS)
- Bun x Rust: conclusão foi ficar no Bun; o tempo dos comandos é rede (Roblox/Discord), não CPU

## /pagar retirado (2026-12-12)
- Renomeado para `Commands/Utilidades/pagar.ts.disabled` (via git mv); o servidor removeu o comando do Discord ("Comando removido: pagar")
- Para voltar: renomear para `pagar.ts` e rodar `bun run deploy`

## /devex atualizado (2026-12-12)
- Fonte oficial: create.roblox.com/docs/pt-br/production/monetization/developer-exchange (help.roblox.com dá 403 para fetch; abrir pelo navegador do app)
- Mostra sempre as 3 taxas: padrão 0,0038 ($114 por 30k), EUA 18+ verificados 0,0054 (só produtos/passes/assinaturas/servidores privados de jogadores dos EUA verificados, jogos elegíveis), saldo antigo 0,0035 (Robux ganhos antes de 05/09/2025)
- Opção `old_conversion_rate` removida; `taxa` (-5 USD) e `fx_fee` mantidas (não confirmado se ainda valem)
- Aviso quando o valor está abaixo do mínimo de 30.000 Robux Ganhos
- Os textos novos agora estão nos 32 idiomas (chaves `devex.*` em `Locales/`)

## Utils e /devex visual (2026-12-12)
- `Utils/authorizations.ts` virou `Services/Authorizations.ts` (no git); autorizar, ia.disabled e pagar.disabled importam de lá. Nada ativo importa mais `Utils/` (o resto são scripts soltos, continuam fora do git)
- /devex: embed novo com autor + ícone do Robux, valor da taxa padrão em destaque (`#` na descrição), 3 taxas lado a lado com o valor em dólar embaixo (`-#`), câmbio usado com bandeira, descontos aplicados, barra de progresso até 30.000 Robux, cor verde (atingiu o mínimo) ou laranja (abaixo), rodapé curto e horário

## Tradução para os 32 idiomas do Discord (2026-12-12)
- `Locales/<idioma>.json` (32 arquivos, chaves iguais ao `en-US.json`, que é a fonte). `pt-BR.json` tem os textos originais
- `Services/I18n.ts`: `T(locale, chave, {vars})` com fallback (en-GB→en-US, es-419→es-ES, zh-TW→zh-CN, depois en-US); `Localize(builder, prefixo)` aplica nome e descrição traduzidos em comando/opção/subcomando; `LocalizedError(chave)` para erros dos serviços, mostrados com `ErrorText(locale, erro)`
- Todos os comandos usam `Interaction.locale`. Nomes dos comandos também traduzidos (ex.: /procurar vira /search em inglês). /converter traduz o nome das moedas com `Intl.DisplayNames`. /localizar pede ao Gemini para responder no idioma do usuário
- /devex mantém o objeto `Translations` próprio (textos antigos e opções); os textos novos vêm de `devex.*` nos JSON
- `Handler/commands.ts` agora compara também `name_localizations`/`description_localizations` (GET com `with_localizations=true`)
- `bun Scripts/check-locales.ts` confere chaves, placeholders, nomes válidos para o Discord e descrições até 100 caracteres. Para texto novo: adicionar a chave no en-US e pt-BR e traduzir nos outros 30
- Deploy agora envia a pasta `Locales/`
- Testado no servidor: 13 comandos carregam, 17 testes passam, Discord aceitou todos ("Comando atualizado")
- Traduções feitas por IA (6 agentes em paralelo), sem revisão de nativos; ajustar frase direto no JSON do idioma
- Para testar outro idioma no Discord: trocar o idioma do app (ex.: inglês → `/search`)
- `/devex` não tem nome traduzido (continua `/devex` em todos os idiomas, de propósito)

## /devex: imposto dos EUA e layout novo (2026-12-12)
- Fonte: create.roblox.com/docs/pt-br/production/monetization/tax-information. DevEx é royalty; criador de fora dos EUA com formulário válido paga 0% a 30% só sobre a parte vinda de jogadores dos EUA (Brasil 30%, sem tratado); sem informação fiscal válida 24% sobre o saque inteiro; criador dos EUA com W-9 válido 0%
- Opções novas: `imposto_eua` (0, 10, 15, 30, backup24) e `vendas_eua` (0-100, padrão 100). A taxa EUA 18+ sempre conta 100% como venda dos EUA. Imposto aplicado antes da taxa de -5 USD e da FX Fee
- Sem `imposto_eua`, o embed mostra um lembrete do imposto
- Layout: sem thumbnail, 3 taxas em campos não inline (uma linha curta cada, valor local · valor em dólar), barra de progresso numa linha própria, câmbio sem bandeira dentro de código. Feito para não quebrar no celular
- Textos novos (`devex.option.*`, `devex.taxChoice.*`, `devex.tax*`) nos 32 idiomas

## Pendências
- Dono testar no Discord: `/devex` no PC e no celular (layout novo e opções `imposto_eua` / `vendas_eua`), `/gerarpix` (cobrança real), `/banner`, `/converter`, `/roupa` e os comandos com o Discord em outro idioma
- Confirmar se a taxa fixa de -5 USD e a FX Fee do `/devex` ainda valem
- Contributors do GitHub: conferir se o cache limpou
