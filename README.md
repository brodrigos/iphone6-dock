# iPhone6 Dock

Transforma um iPhone 6 em dockstation via Wi-Fi: mostra o monitoramento do PC (CPU, GPU, memória, discos, rede), relógio, clima e um banner com as últimas notícias.

O **PC faz todo o processamento**. O iPhone só abre a página e desenha a tela. O PC envia os dados por WebSocket a cada 1 segundo.

## Recursos

- Monitoramento ao vivo: CPU com donut de uso, barra colorida de temperatura, potência (RAPL) e uso por núcleo; GPU NVIDIA com donut de uso, VRAM, temperatura e potência (com limite); memória em GiB (soma dos pentes instalados) com donut de usada/total colorido por faixa e desenho dos slots de RAM da placa-mãe; discos locais, mapeamentos de rede e pen drives USB (entram sozinhos ao conectar) com tamanho total e barra por uso (verde até 25%, verde claro até 50%, amarelo até 75%, vermelho acima); rede; tempo ligado.
- Relógio e data sincronizados com o PC (o relógio anda no iPhone).
- Clima por Open-Meteo (sem chave de API), cidade configurada pelo PC, com previsão do dia seguinte (mín/máx).
- Notícias do Google News RSS: modo **Local** (manchetes da região) ou **Internacional** (mundo), com escolha de região e busca personalizada opcional.
- 9 temas prontos (Neon, Minimal, Âmbar, Ocean, Matrix, Pôr do sol, Nord, Sakura, Carmesim) + tema personalizado com suas cores. O botão ◐ no iPhone troca o tema na hora.
- Idioma do app: Português, English ou Italiano (dock, data, clima e página de configuração).
- Layout para iPhone 6 deitado (667×375), compatível com Safari 12 (iOS 12).
- Atualização automática a partir das releases do GitHub.

## Instalação no PC

Requisitos: Linux, Python 3.10+ com `python3-venv`, `nvidia-smi` (opcional, para GPU NVIDIA). A potência da CPU (RAPL) precisa de leitura em `/sys/class/powercap/intel-rapl:*/energy_uj`; sem essa permissão o dock mostra `PWR —`.

```bash
cd /dados/AI/Iphone6-Dock
scripts/install.sh
```

O script cria `.venv`, instala as dependências, registra os serviços de usuário do systemd (`iphone6-dock.service` e `iphone6-dock-update.timer`) e inicia o servidor na porta **8787**.

Para rodar sem systemd (teste):

```bash
.venv/bin/python -m dock --host 127.0.0.1
```

Sem `--host`, o servidor escuta em `0.0.0.0` para aceitar a conexão do iPhone pela rede local.

## Uso no iPhone 6

1. Conecte o iPhone na mesma rede Wi-Fi do PC.
2. No Safari, abra `http://<IP-do-PC>:8787/` (o instalador mostra o IP; por exemplo `http://192.168.1.114:8787/`).
3. Toque em Compartilhar → **Adicionar à Tela de Início**. Abra pelo ícone para ficar em tela cheia.
4. Deixe o iPhone deitado no suporte. Ative **Acesso Guiado** (Ajustes → Acessibilidade) para travar na tela do dock.

Se a página não abrir, libere a porta 8787 no firewall do PC.

## Configuração (no PC)

Abra `http://127.0.0.1:8787/config` no navegador do PC:

- **Idioma**: Português, English ou Italiano. Muda os textos do dock e desta página.
- **Cidade do clima**: busque a cidade e clique no resultado. Escolha Celsius ou Fahrenheit. Padrão: Brookfield, Connecticut (EUA).
- **Notícias**: escolha Local ou Internacional, a região (Brasil, Portugal, EUA, etc.) e, se quiser, uma busca (ex.: "inteligência artificial").
- **Visual**: escolha o tema, ajuste as cores do tema personalizado, a velocidade do banner, o tamanho da fonte das notícias e o tamanho da fonte dos cards (um só ajuste para todos os cards, de 70% a 110%).

Ao salvar, o iPhone recebe a mudança na hora. A configuração fica em `~/.config/iphone6-dock/config.json`.

## Atualização automática (GitHub)

Repositório: <https://github.com/brodrigos/iphone6-dock>

Fluxo:

1. **Commit na `main`** → GitHub Actions roda os testes, gera `iphone6-dock.tar.gz` (+ SHA-256) e publica uma release automática `v<versão>-r<numero>`.
2. **Release manual** → `scripts/release.sh 0.2.0` grava a versão em `VERSION`, faz commit, cria a tag `v0.2.0` e envia. O workflow publica a release `v0.2.0`.
3. **PC** → o timer `iphone6-dock-update.timer` roda a cada 5 minutos, compara a release mais recente com a instalada, baixa o pacote, confere o SHA-256, troca os arquivos (`dock`, `web`, `deploy`, `scripts`, `requirements.txt`, `VERSION`), atualiza dependências e reinicia o serviço. Configuração e `.venv` são preservados.

Para atualizar na hora:

```bash
scripts/update.sh          # baixa e instala a release mais recente
scripts/update.sh --check  # só mostra versão instalada e última release
```

Log das atualizações: `~/.config/iphone6-dock/update.log`.

## Desenvolvimento

```bash
.venv/bin/python -m unittest discover -s tests -v
.venv/bin/python -m dock --host 127.0.0.1
```

Teste da página no PC: abra `http://127.0.0.1:8787/` e ative o modo de dispositivo móvel com 667×375 (iPhone 6 deitado).

### Estrutura

```
dock/            servidor Python (aiohttp + psutil)
  config.py      configuração validada e salva em JSON
  collectors.py  leitura de CPU, GPU, memória, discos e rede
  weather.py     Open-Meteo (geocodificação + previsão)
  news.py        RSS do Google News (local, internacional, busca)
  server.py      HTTP, WebSocket, API de configuração
  updater.py     atualização automática pelas releases do GitHub
web/             página do iPhone (index.html), página de configuração e CSS/JS
deploy/          unidades systemd de usuário
scripts/         install.sh, update.sh, release.sh
tests/           testes unitários e de servidor
.github/workflows/  CI (pull requests) e Release (push na main / tags v*)
```
