# Taverna

Estúdio de escrita e organização literária integrado ao **Google Drive** e **Google Docs**, feito em HTML5, CSS3 e JavaScript puro (com servidor Python opcional para uso local).

## Recursos principais

- **Biblioteca por volumes:** capas, status, contagem automática de capítulos e palavras.
- **Integração com Google Docs e Drive:** edição embutida com tela dividida (até 10 guias de referência), importação e **divisão de manuscritos `.docx`/Docs com pré-análise** preservando formatação original, recuos e imagens.
- **Links de leitura:** gere links sem login para leitores/betas (por volume ou multi-volumes), com opção de link fixo e editável via Google Apps Script.
- **Versão física e Anexos:** checklist hierárquico para diagramação/gráfica/ilustrações com criação automática de pastas no Drive e exportação em `.zip`.
- **Mapas interativos:** alfinetes e anotações sobre o mapa de cada volume.
- **Publicação:** controle de plataformas, dias de postagem, reserva e prévia formatada para copiar/colar.
- **Imersão:** sons ambientes (chuva, mar, vento, foco), playlists/Spotify e companheiros animados (Shimejis).

## Como usar

### Opção 1 — Hospedar online (Netlify)
1. Faça upload desta pasta no [Netlify](https://app.netlify.com/) (ou conecte este repositório).
2. Ao abrir o site pela primeira vez, siga o **assistente inicial na tela**:
   - **Passo 1:** Crie um **OAuth Client ID** no [Google Cloud Console](https://console.cloud.google.com/) (ativando a *Google Drive API* e adicionando a URL do seu site em *Origens JavaScript autorizadas*).
   - **Passo 2:** Entre com sua conta Google — a pasta raiz (`Ateliê`) será criada automaticamente no seu Drive (ou informe uma existente).
   - **Passo 3:** Dê um nome para a sua Taverna e para a sua obra principal.

### Opção 2 — Rodar localmente
1. Tenha o **Python 3** instalado.
2. Na pasta do projeto, execute:
   ```bash
   python server.py
   ```
3. Abra `http://localhost:3000/` no navegador.

### Opcional — Links fixos e ranking online (Google Apps Script)
No **Passo 3** ou em **Ajustes → Links de leitura fixos**, clique em **`❓ Tutorial`** e **`⬇ Baixar script (Codigo.gs)`** para configurar seu Web App gratuito no Google Apps Script.
