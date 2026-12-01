# Turma da Galochinha — Player Interativo na Poça d'Água (InnPro Kids)

Experiência web interativa construída sob medida para o clipe oficial **Turma da Galochinha** (versão aprovada **Omni 1.2 Flash + Legendas Karaokê + Efeitos Sonoros Reais dos Animais**), com foco em fluidez a `60 fps` no desktop e celular.

## O que a página faz

1. **Entrada pulando na poça (`0%` de scroll):** Os 5 personagens oficiais (Unicórnio, Macaco, Astronauta, Dino e Vaquinha) entram pulando em cascata na poça d'água com ondas concêntricas e gotas reais.
2. **Reação ao mouse e ao toque:** Passar o mouse (no PC) ou tocar/deslizar o dedo (no celular) perto dos personagens faz cada um pular com física de mola, trocar para a pose de ação (*ROOOAR!*, *UH UH!*, *3, 2, 1!*, *MAGIA!*, *MUUU!*), inclinar em direção ao cursor e agitar a água da poça.
3. **Botinha Scrollbar que pisa (*Signature Move*):** A barra de rolagem lateral (e o botão flutuante inferior) é uma galochinha real da InnPro que balança deixando pegadas molhadas conforme você rola e, ao clicar/tocar, **pisa com compressão elástica (*squash & stretch*)**, espirra água na poça e avança suavemente a câmera. Você também pode trocar a cor da botinha (Rosa, Azul Royal ou Preta).
4. **Transição de câmera para vista aérea (*Top-Down*) + Player no meio da água:** Conforme a tela desce, os personagens saem pulando pelas laterais, o horizonte sobe e a câmera inclina até `90°` (*top-down*), centralizando a poça d'água na tela e revelando o **Player Líquido** no centro da água (com alternância entre o **Clipe Oficial 16:9** e a **Versão Reels 9:16**).

## Referências Awwwards estudadas (Princípios aplicados)

- **KODE Sports Club** (*Merci-Michel — Awwwards SOTD & SOTM*): transição contínua entre câmera ao nível dos personagens e vista aérea (*top-down*).
- **Choonsik's Diary** (*Does Interactive — Awwwards SOTD*): narrativa ilustrada 2.5D com reação física imediata ao ponteiro/toque.
- **Maple from Canada | Kids** (*Locomotive*) & **Iheartcomix** (*Developer SOTY*): direção de arte vibrante sem cara de template, tipografia arredondada e física elástica.
- **Forms** (*Beaucoup.*): o vídeo como protagonista com poster rápido (`LCP < 1s`), áudio opt-in, legenda WebVTT (`<track>`) e controles acessíveis próprios.

## Como rodar localmente e testar no celular (Wi-Fi)

```bash
npm install
npm run dev
```

Com o computador e o celular na mesma rede Wi-Fi, abra no navegador do celular o endereço exibido em `Network:` (ex.: `http://192.168.100.69:4321`).

Para gerar o build estático de produção (`dist/`):

```bash
npm run build
npm run preview
```
