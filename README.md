# Tetris ESP32 — Pocket Arcade

## Hospedagem na Vercel

O arquivo `vercel.json` configura o site estático sem instalação de dependências nem compilação, publicando a pasta `dist` na raiz do domínio.

Para publicar pela interface da Vercel, importe `CaioOlliveira/game_tetris`, mantenha a raiz do projeto em `./` e clique em Deploy. A configuração de saída já está no repositório. Alternativamente, com a CLI autenticada, execute `vercel --prod` na raiz do projeto.

## Abrir e jogar

Abra `dist/index.html` diretamente no Chrome ou em outro navegador moderno. Não exige servidor, instalação, ESP32 ou internet. Clique em **INICIAR** no display. Os arquivos `index.html`, `style.css` e `script.js` ficam juntos em `dist/`, prontos para copiar para o celular ou hospedar. A interface utiliza fontes locais e não faz requisições externas.

## Controles e regras

| Ação | Teclado | ESP32 |
|---|---|---|
| Mover | ← / → | Esquerda / Direita, uma vez por clique |
| Girar horário | ↑ | Girar |
| Queda acelerada | ↓ | Descer; segure para repetir |
| Queda instantânea | Espaço | Disponível pelo teclado |
| Pausar / continuar | P | Botão Pausar / Continuar na tela |
| Nova partida | Ativar Jogar novamente na tela | Toque em Jogar novamente |

São sete peças embaralhadas pelo sistema 7-bag (cada conjunto contém todas as sete). No modo offline, a rotação usa os ajustes SRS de parede e piso para I e demais peças; O não muda. A sombra indica onde a peça cairá. Há 500 ms para ajustar uma peça no chão, com até 15 reinicializações desse tempo por peça. Peças fixadas acima do topo ou uma nova peça bloqueada encerram a partida. Ao trocar de janela, a partida local pausa.

Uma, duas, três ou quatro linhas simultâneas valem 100, 300, 500 ou 800 pontos multiplicados pelo nível atual. Descida manual soma 1 por célula; queda instantânea soma 2. A cada 10 linhas o nível aumenta. No modo offline, o intervalo de gravidade começa em 800 ms e é multiplicado por 0,8 por nível, limitado a 65 ms. O primeiro gesto no navegador habilita os efeitos Web Audio da partida local.

## Display

O Canvas tem resolução interna **240 × 320**, ampliada por CSS em proporção 3:4. Isso simula os pixels do TFT; o tamanho físico de 2,4 polegadas depende da densidade e escala da tela do usuário. Tabuleiro 10 × 20, células de 15 pixels, pontuação, nível, linhas e próxima peça cabem no próprio Canvas. O menu inicial fica sobre a área do display. Não há rolagem interna.

## Jogo pelo Wi-Fi do ESP32

Grave o sketch **TetrisESP32_WiFi** com o `site.h` desta versão. Conecte o celular à rede **TETRIS-ESP32**, senha **tetris1234**, e permaneça conectado ao receber o aviso de rede sem internet. Abra **http://192.168.4.1/** no Safari ou no Chrome e toque em **INICIAR**. [Montagem, gravação e tamanho da Flash](firmware/README.md)

O ESP32 lê os botões e executa a partida. No menu, Esquerda seleciona Como jogar, Descer seleciona Iniciar e Girar confirma ou fecha o manual. O botão abaixo do display pausa ou continua. Ao reabrir a página, ela exibe a partida atual da placa.

## Integração HTTP

| Método | Caminho | Comportamento |
|---|---|---|
| GET | `/` | Serve HTML, CSS e JavaScript de `SITE_HTML` na Flash. |
| GET | `/api/state` | Retorna o estado completo em JSON. |
| POST | `/api/action?action=COMANDO` | Aplica um comando. Responde 200 com `{"ok":true}` ou 400 para um comando desconhecido. |

Os comandos originais são `start`, `restart`, `left`, `right`, `rotate`, `down`, `drop` e `pause`. Esta integração acrescenta `help` e `back` para abrir e fechar o manual. `board` é a matriz 20 × 10 de peças fixas. `active` contém `id`, `x`, `y` e a matriz 4 × 4 `m`. O firmware mantém `v`, `next`, `score`, `lines`, `level` e `status` do protocolo original. O campo adicional `screen` distingue menu, ajuda, partida, pausa e fim de jogo. `menuSelection` é 0 para Iniciar e 1 para Como jogar.

A cópia embutida usa caminhos relativos e consulta o estado a cada 100 ms após a resposta anterior e logo após cada comando. Se a rede cair, ela volta a consultar o estado sem repetir comandos. Na Vercel, o motor local responde pelos movimentos e pela pontuação. O botão **Conectar ESP32** abre o endereço da placa como uma nova navegação.

## Atualizar o site embutido

Edite os arquivos da interface em `dist/`. Na raiz do repositório, execute:

```sh
python scripts/embed_site.py
node --test tests/engine.test.cjs
```

O gerador inclui o CSS e o JavaScript da mesma versão em [site.h](firmware/TetrisESP32_WiFi/site.h), adiciona a identificação de hospedagem pelo ESP32 e informa o número de bytes do conteúdo. Recompile e grave a placa após regenerar o cabeçalho. A Vercel publica diretamente a pasta `dist/`. No Windows com Edge e Node com WebSocket nativo, `node tests/browser-check.cjs` testa o site offline e o cabeçalho embutido contra uma API HTTP simulada.
