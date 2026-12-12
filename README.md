<div align="center">

<img src="https://i.imgur.com/ivadBx5.png" width="140" alt="Lockou-Bot">

# Lockou-Bot

### O canivete suíço do Roblox no Discord <img src="https://cdn.discordapp.com/emojis/1314141291621126165.png" width="28">

Perfis completos de jogadores, calculadora de DevEx com as taxas de 2026, roupas clássicas em 2D, OCR, localização de fotos por IA, câmbio ao vivo e muito mais, tudo em comandos de barra que funcionam no servidor, na DM e direto no seu perfil

<br>

![Bun](https://img.shields.io/badge/Bun-runtime-000000?style=for-the-badge&logo=bun&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![discord.js](https://img.shields.io/badge/discord.js-v14-5865F2?style=for-the-badge&logo=discord&logoColor=white)
![Roblox](https://img.shields.io/badge/Roblox-APIs-E2231A?style=for-the-badge&logo=roblox&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini-IA-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)
![Oracle Cloud](https://img.shields.io/badge/Oracle_Cloud-24%2F7-F80000?style=for-the-badge&logo=oracle&logoColor=white)
![PM2](https://img.shields.io/badge/PM2-online-2B037A?style=for-the-badge&logo=pm2&logoColor=white)
![Idiomas](https://img.shields.io/badge/Idiomas-32-00B06F?style=for-the-badge&logo=googletranslate&logoColor=white)

</div>

---

## <img src="https://cdn.discordapp.com/emojis/1315623596730880001.png" width="24"> Por que ele é insano

| Recurso | Na prática |
|---|---|
| ⚡ **Rápido de verdade** | Perfil completo de um jogador do Roblox em ~0,3 s, com uma única chamada à API de perfil |
| 🪶 **Leve** | Roda com ~85 MB de RAM: só os comandos de barra, sem cache inútil, bibliotecas pesadas carregadas só quando alguém usa |
| 🌍 **Em todo lugar** | Funciona em servidores, na DM do bot e instalado no perfil do usuário (User Install), até em grupos de mensagem |
| 🗣️ **Fala a sua língua** | Todos os comandos em 32 idiomas, com nomes, opções e respostas no idioma do Discord de cada pessoa |
| 🛡️ **Não cai** | Reconecta sozinho se o Discord derrubar a sessão, ignora interações expiradas e responde automaticamente se um comando demorar |
| 🔐 **Comandos protegidos** | Comandos sensíveis só funcionam para quem o dono autorizou |
| 🚀 **Atualização instantânea** | Cada mudança vai para o servidor e reinicia o bot em ~8 segundos, com checagem de erro antes de enviar |

---

## 🌍 Fala 32 idiomas

Cada pessoa vê o bot no idioma do próprio Discord, sem configurar nada: o nome dos comandos, as descrições, as opções e todas as respostas mudam sozinhos, e datas e números seguem o formato de cada país

| Idioma | O `/procurar` vira | Jogador inexistente |
|---|---|---|
| 🇧🇷 Português | `/procurar` | Usuário não encontrado |
| 🇺🇸 Inglês | `/search` | User not found |
| 🇪🇸 Espanhol | `/buscar` | Usuario no encontrado |
| 🇫🇷 Francês | `/rechercher` | Utilisateur introuvable |
| 🇩🇪 Alemão | `/suchen` | Benutzer nicht gefunden |
| 🇷🇺 Russo | `/поиск` | Пользователь не найден |
| 🇯🇵 Japonês | `/検索` | ユーザーが見つかりません |
| 🇰🇷 Coreano | `/검색` | 유저를 찾을 수 없어요 |
| 🇨🇳 Chinês | `/搜索` | 未找到用户 |
| 🇮🇳 Hindi | `/खोजें` | यूज़र नहीं मिला |

<details>
<summary><b>Ver os 32 idiomas</b></summary>

<br>

🇧🇷 Português · 🇺🇸 Inglês (EUA) · 🇬🇧 Inglês (Reino Unido) · 🇪🇸 Espanhol (Espanha) · 🌎 Espanhol (América Latina) · 🇫🇷 Francês · 🇮🇹 Italiano · 🇷🇴 Romeno · 🇩🇪 Alemão · 🇳🇱 Holandês · 🇩🇰 Dinamarquês · 🇳🇴 Norueguês · 🇸🇪 Sueco · 🇫🇮 Finlandês · 🇵🇱 Polonês · 🇨🇿 Tcheco · 🇭🇷 Croata · 🇭🇺 Húngaro · 🇱🇹 Lituano · 🇬🇷 Grego · 🇧🇬 Búlgaro · 🇷🇺 Russo · 🇺🇦 Ucraniano · 🇹🇷 Turco · 🇮🇩 Indonésio · 🇻🇳 Vietnamita · 🇮🇳 Hindi · 🇹🇭 Tailandês · 🇨🇳 Chinês simplificado · 🇹🇼 Chinês tradicional · 🇯🇵 Japonês · 🇰🇷 Coreano

</details>

- 💱 **Moedas com nome traduzido** no `/converter`, direto do próprio sistema de idiomas do Bun
- 🧠 **A IA do `/localizar` responde no seu idioma**, com as pistas e a explicação traduzidas
- 🛟 **Nunca fica sem resposta:** se faltar alguma tradução, o bot cai para um idioma próximo e depois para o inglês

---

## <img src="https://cdn.discordapp.com/emojis/1314141291621126165.png" width="24"> Roblox

### `/procurar` · Perfil completo de qualquer jogador

Digite o nickname e o bot monta a ficha inteira do jogador, com avatar em corpo inteiro e foto de perfil

| Informação | O que mostra |
|---|---|
| <img src="https://cdn.discordapp.com/emojis/1315270644107182140.png" width="18"> **ID do Jogador** | O ID único da conta |
| <img src="https://cdn.discordapp.com/emojis/1315331180521979904.png" width="18"> **Conta Banida** | Se a conta foi banida pelo Roblox |
| <img src="https://cdn.discordapp.com/emojis/1581139302581014558.png" width="18"> **Roblox Plus** | Se o jogador assina o Roblox Plus, a assinatura que substituiu o Premium em 2026, e avisa quando é um Premium antigo |
| <img src="https://cdn.discordapp.com/emojis/1315278306425438248.png" width="18"> **Data de Criação** | O dia em que a conta nasceu, no fuso horário de quem vê |
| <img src="https://cdn.discordapp.com/emojis/1315277832871739413.png" width="18"> **Idade da Conta** | Quantos dias a conta tem |
| <img src="https://cdn.discordapp.com/emojis/1315623571619446784.png" width="18"> **Status** | <img src="https://cdn.discordapp.com/emojis/1315623596730880001.png" width="14"> Online · <img src="https://cdn.discordapp.com/emojis/1315623571619446784.png" width="14"> Jogando · <img src="https://cdn.discordapp.com/emojis/1315623586903621632.png" width="14"> No Studio · <img src="https://cdn.discordapp.com/emojis/1315623606176190505.png" width="14"> Offline |
| <img src="https://cdn.discordapp.com/emojis/1315278590685745205.png" width="18"> **Conexões** | Total de conexões (o novo nome dos amigos no Roblox) |
| <img src="https://cdn.discordapp.com/emojis/1315279069029601371.png" width="18"> **Seguidores** | Com separador de milhar, até para quem tem 69.923.347 seguidores |
| <img src="https://cdn.discordapp.com/emojis/1315280134244401204.png" width="18"> **Seguindo** | Quantas pessoas o jogador segue |

> Contadores que o jogador escondeu na privacidade aparecem como **Oculto**, contas verificadas ganham um ☑️ no título, e a bio do perfil aparece na descrição

### `/devex` · Calculadora do Developer Exchange

Converte Robux Ganhos em dinheiro de verdade já com as taxas oficiais de 2026, mostrando as três de uma vez

| Taxa | Valor por Robux | 30.000 Robux viram |
|---|---|---|
| <img src="https://cdn.discordapp.com/emojis/1311957287178469447.png" width="16"> **Padrão** | US$ 0,0038 | **US$ 114,00** |
| 🇺🇸 **EUA 18+ verificados** | US$ 0,0054 | **US$ 162,00** |
| 🕰️ **Saldo antigo** (antes de 05/09/2025) | US$ 0,0035 | **US$ 105,00** |

- 💱 **23 moedas** com cotação ao vivo: BRL, USD, EUR, GBP, JPY, AUD, CAD, CHF, CNY, SEK, NZD, MXN, SGD, HKD, NOK, KRW, TRY, INR, ZAR, PLN, DKK, VND e AED
- 🧾 **Taxas opcionais:** desconto fixo de US$ 5 e FX Fee de câmbio (2,5% até US$ 4.999,99 e 1,9% acima disso)
- ⚠️ **Avisa quando o valor está abaixo** do mínimo de 30.000 Robux Ganhos para sacar
- 🗣️ **32 idiomas**, como todos os outros comandos do bot
- 🧠 **Cotação guardada em cache** por 24 horas, para responder na hora

### `/porcentagem` · Preço certo da Gamepass

O Roblox fica com 30% de cada venda, então diga quanto você quer receber e o bot calcula o preço exato para colocar na Gamepass

> Quer receber <img src="https://cdn.discordapp.com/emojis/1311957287178469447.png" width="14"> **700**? Coloque a Gamepass por <img src="https://cdn.discordapp.com/emojis/1311957287178469447.png" width="14"> **1.000**

### `/roupa` · Roupas clássicas em 2D

Mande o ID de uma Shirt ou Pants do catálogo e receba a **textura 2D original** da roupa em PNG, pronta para baixar, editar ou se inspirar, com nome, tipo e link do catálogo

---

## 🤖 Inteligência e imagens

### `/localizar` · Onde essa foto foi tirada?

Envie uma foto e o bot tenta descobrir o lugar em duas etapas

1. 📍 **GPS escondido no arquivo:** se a foto tiver coordenadas nos metadados, o bot responde na hora, sem usar IA
2. 🧠 **Análise visual com Gemini:** se não tiver, a IA estuda placas, arquitetura, vegetação e paisagem e devolve país, região, cidade e ponto de referência, com nível de confiança e as pistas que usou

- 🗺️ **Link para o Google Maps** com as coordenadas encontradas
- 🔁 **Troca de modelo automática** se o Gemini estiver sobrecarregado
- 🖼️ **Aceita JPG, PNG, WebP, GIF, TIFF, AVIF e HEIC** de até 10 MB, reduzidas automaticamente antes de enviar à IA
- 🙅 **Não inventa lugar:** se não houver pistas suficientes, diz que não conseguiu identificar

### `/ocr` · Texto de imagens e PDFs

Envie uma imagem ou PDF e o bot extrai todo o texto, imagens grandes são comprimidas sozinhas para caber no limite da API, e textos longos chegam também como arquivo `.txt`

---

## 🧰 Utilidades

| Comando | O que faz |
|---|---|
| 🖼️ `/avatar` | Mostra o avatar de qualquer usuário em alta resolução, por menção ou por ID |
| 🎨 `/banner` | Mostra o banner do perfil, inclusive os animados em GIF |
| 💱 `/converter` | Converte entre 22 moedas e criptomoedas com cotação ao vivo: BRL, USD, EUR, GBP, JPY, AUD, CAD, CHF, CNY, INR, KRW, MXN, NZD, RUB, ZAR, SGD, ₿ BTC, ETH, LTC, SOL, BNB e XRP |
| 🏓 `/ping` | Mostra a latência do bot com o Discord |
| 💚 `/doar` | Abre as chaves Pix com botões para copiar com um clique: <img src="https://cdn.discordapp.com/emojis/1389994298233323614.png" width="16"> NuBank · <img src="https://cdn.discordapp.com/emojis/1389994643680395354.png" width="16"> Mercado Pago · <img src="https://cdn.discordapp.com/emojis/1389994870189592766.png" width="16"> PicPay · <img src="https://cdn.discordapp.com/emojis/1389995433656451233.png" width="16"> RecargaPay |

### 🔐 Comandos do dono

| Comando | O que faz |
|---|---|
| 💸 `/gerarpix` | Gera uma cobrança Pix pelo Mercado Pago, com QR Code e código copia e cola |
| 🛂 `/autorizar` | Libera ou remove o acesso de alguém aos comandos protegidos e lista quem tem permissão |

---

## ⚙️ Por dentro

```mermaid
flowchart TD
    U["👤 Usuário digita /comando"] --> D["💬 Discord"]
    D --> B["⚡ Lockou-Bot · Bun + discord.js"]
    B --> R["🟥 APIs do Roblox"]
    B --> G["🧠 Gemini"]
    B --> C["💱 Cotações"]
    B --> O["📄 OCR"]
    R --> E["✨ Embed com a resposta"]
    G --> E
    C --> E
    O --> E
    E --> D
```

- 🧩 **Comandos carregados sozinhos:** cada arquivo em `Commands/` vira um comando de barra, e o bot sincroniza com o Discord só o que mudou (cria, atualiza ou remove)
- 💤 **Desligar sem apagar:** um comando com `.disabled` no nome fica fora do ar e é removido do Discord automaticamente
- 🔤 **Guarda de UTF-8:** antes de ligar, o bot confere se nenhum arquivo tem acento corrompido, para nunca mostrar `Ã©` no lugar de `é`
- ⏱️ **Auto-defer:** se um comando passar de 1,2 s, o bot avisa o Discord que está pensando, então nenhuma interação expira
- 🔁 **Recuperação automática:** em queda de conexão ou erro inesperado, o bot refaz o login sozinho, com limite de tentativas para não entrar em loop
- 🧪 **Testes automatizados** com `bun test` para o processamento de imagens e o `/localizar`
- ☁️ **Hospedado na Oracle Cloud** com PM2, rodando 24 horas por dia no modo econômico do Bun (`--smol`)

---

<div align="center">

<img src="https://cdn.discordapp.com/emojis/1314141291621126165.png" width="40">

**Feito com 💚 por Lockou**

</div>
