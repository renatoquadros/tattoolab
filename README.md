# TattooLab

Busque o **desenho** de uma tatuagem, envie a **foto do seu próprio corpo**, posicione/redimensione/gire a
tatuagem até ficar como quiser, salve no perfil e baixe o teste pronto. Feito para funcionar bem no celular.

## O fluxo

1. **Escolher a tatuagem** — por palavra-chave (`/buscar`), filtros (categoria/estilo/arte) ou pelas categorias da
   home (5 desenhos sorteados, com "Ver outras 5"). Tocar no desenho abre o editor.
2. **Enviar a foto do corpo** — no editor, **"Tirar foto"** (câmera) ou **"Escolher da galeria"**. Não existe mais corpo
   artificial: o teste é sempre na sua foto.
3. **Editar** — arraste a tatuagem; no celular use **dois dedos** para aumentar/diminuir e girar (no computador, as alças
   dos cantos). Também há controles de tamanho, rotação, **opacidade**, espelhar e "remover fundo branco".
   Para a tatuagem **acompanhar o corpo**, use "Ajuste à pele" (curvatura, direção do braço/perna, realismo da pele e
   deformação manual; veja a seção própria abaixo).
4. **Salvar e baixar** — "Salvar" (perfil), "Baixar teste" (a foto com a tatuagem) e "Baixar só a tatuagem".

**Decalque próprio:** já baixou o desenho de uma tatuagem em outro lugar? Use "Envie o seu decalque"
(`/try-on/upload`), ou "Usar meu próprio decalque" dentro do editor. PNG com fundo transparente funciona melhor; fundo
branco é removido sozinho.

No **perfil** ficam os testes salvos: **Editar**, baixar as duas imagens ou excluir.

---

## Instalação (sobre o seu projeto atual)

```bash
# 1. Extraia este zip POR CIMA da pasta do projeto (sobrescreva quando perguntar).
#    NÃO vão no zip (então não são tocados): .env, node_modules e package-lock.json.
#    Arquivos seus que eu não alterei (src/lib/prisma.ts, prisma.config.ts, schema.prisma...) vão idênticos.

# 2. Apague os arquivos da versão anterior (o zip não apaga nada sozinho; veja "Limpeza" abaixo)
node scripts/limpar-arquivos-antigos.mjs

# 3. Instale as dependências
npm install

# 4. Adicione a chave do Pixabay ao seu .env (ver próxima seção)

# 5. Reinicie o servidor
npm run dev
```

**Não há migração de banco**: o `schema.prisma` não mudou.

> **Limpeza (importante):** extrair um zip por cima do projeto **não apaga** arquivos que deixaram de existir.
> Esta versão removeu os corpos artificiais, e os arquivos antigos que sobrarem na sua pasta (por exemplo
> `src/constants/bodyParts.ts`) **quebram o `next build`**. O comando `node scripts/limpar-arquivos-antigos.mjs`
> apaga só essa lista fixa (`public/body`, `tools`, `src/lib/body`, `bodyParts.ts`, `BodyPartPicker.tsx`,
> `TattooPickerModal.tsx`), em qualquer sistema, e pode ser rodado mais de uma vez sem problema.

### Chave do Pixabay (obrigatória para a busca)

1. Crie uma conta gratuita em <https://pixabay.com>.
2. Abra <https://pixabay.com/api/docs/> — a chave aparece logo no topo da página (logado).
3. Cole no `.env`:

```
PIXABAY_API_KEY="sua-chave-aqui"
```

Sem a chave, a tela mostra um aviso amarelo dizendo exatamente isso (antes a busca falhava em silêncio).
`UNSPLASH_ACCESS_KEY` e `PEXELS_API_KEY` **não são mais usadas** na busca.

### Onde as imagens salvas ficam

- **Sem Cloudinary** (seu caso hoje): pasta `.uploads/` na raiz do projeto, servida em `/api/uploads/...`.
  Já está no `.gitignore`. Ótimo para desenvolvimento.
- **Com Cloudinary**: preencha `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` e `CLOUDINARY_API_SECRET`
  e passa a usar automaticamente. **Em produção (Vercel etc.) use o Cloudinary**: o disco lá é efêmero.

---

## Login com Google (entrar ou criar conta)

O botão **"Entrar com o Google"** (login) e **"Cadastrar com o Google"** (cadastro) só aparece quando as duas
variáveis abaixo estão no `.env`. Sem elas o app continua funcionando só com e-mail/senha (em desenvolvimento
a tela mostra um aviso cinza explicando o que falta).

**Criando as credenciais (precisa ser na sua conta Google; leva uns 5 minutos):**

1. Abra <https://console.cloud.google.com/> e crie (ou escolha) um projeto.
2. Configure a **tela de consentimento OAuth** (no console novo aparece como *Google Auth Platform*):
   tipo de usuário **Externo**, informe nome do app e e-mail de suporte. Os escopos usados são só
   `openid`, `email` e `profile` (não sensíveis; não exigem verificação do Google).
3. Vá em **APIs e serviços → Credenciais → Criar credenciais → ID do cliente OAuth → Aplicativo da Web**.
4. Em **URIs de redirecionamento autorizados** adicione exatamente:
   `http://localhost:3000/api/auth/callback/google`
   (em produção, adicione também `https://SEU-DOMINIO/api/auth/callback/google` e defina `AUTH_URL=https://SEU-DOMINIO`).
5. Copie o **ID do cliente** e a **Chave secreta** para o `.env`:

```
AUTH_GOOGLE_ID="....apps.googleusercontent.com"
AUTH_GOOGLE_SECRET="GOCSPX-...."
```

6. Reinicie `npm run dev`.

> Enquanto o app do Google estiver em modo **"Testando"**, só e-mails cadastrados como *usuários de teste* na
> tela de consentimento conseguem entrar. Para liberar para qualquer pessoa, clique em **Publicar app**.
> Os nomes exatos dos menus do console do Google mudam de tempos em tempos; se algo estiver diferente,
> o importante são os 3 itens: tela de consentimento, ID do cliente "Aplicativo da Web" e a URI de redirecionamento.

**Como funciona:**
- Primeira vez com o Google => cria a conta (nome, sobrenome e e-mail do Google) e leva para **"Falta pouco"**,
  onde a pessoa escolhe o *nome de usuário* e informa a *data de nascimento* (regra de 16+ anos, igual ao cadastro
  por senha). Até concluir, **não dá para salvar** (o servidor também bloqueia, não só a tela).
- Já tem conta por e-mail/senha com o **mesmo e-mail**? O Google é vinculado a ela (veja "Decisões" abaixo).
- Nas próximas vezes entra direto. Os tokens do Google **não são guardados**.

---

## Roteiro de teste

1. Home → **Animais**: devem aparecer **5 desenhos**; **Ver outras 5** sorteia outros.
2. Busque `dragão`; depois `borboleta` com *Realismo* + *Colorida*: só devem aparecer borboletas (menos resultados é normal;
   se poucos cumprirem os filtros, aparece um aviso amarelo).
3. Toque em um desenho → abre o editor pedindo a **foto do corpo**. Envie uma foto (de preferência uma tirada na vertical
   e uma na horizontal: o quadro se ajusta à proporção de cada uma).
4. Arraste a tatuagem. No celular, **pince com dois dedos**: afastar/aproximar muda o tamanho e girar os dedos gira a
   tatuagem. Teste também **Opacidade** (~40%), **Espelhar** e **Resetar**.
5. **Ajuste à pele** (use uma foto de braço, perna ou pescoço): aumente a **Curvatura** e veja o desenho "virar" nas bordas, como
   num membro visto de frente; mova **Direção do braço/perna** até a linha azul ficar paralela ao membro; suba o
   **Realismo da pele** e veja o brilho/textura da sua foto aparecerem por cima da tinta preta. Toque em **Deformar
   manualmente** e arraste os pontos azuis (cotovelo, joelho). Salve, abra pelo perfil em **Editar** e envie a foto de novo:
   curvatura, direção, realismo e deformação devem voltar iguais.
6. **Baixar teste** e **Baixar só a tatuagem** (dois arquivos). No celular o botão fica numa barra fixa embaixo.
7. Crie uma conta (ou entre com o Google) → **Salvar** → **Ver meu perfil**. Salve de novo sem sair da tela: deve
   **atualizar** o mesmo item, não duplicar.
8. No perfil → **Editar**: o editor pede a foto de novo (por privacidade guardamos só o resultado). Teste excluir.
9. **Google:** em `/login` clique em "Entrar com o Google"; na primeira vez você cai em "Falta pouco" (usuário + data de
   nascimento). Tentar salvar antes de completar deve ser bloqueado. Ao tocar em **Concluir cadastro** você deve ir
   **direto para o perfil**, já com o cadastro concluído (sem voltar ao formulário).
10. **Sair:** no perfil, toque em **Sair**: deve voltar para a **página inicial**, deslogado.

---

## Uso no celular

**O que foi feito para o celular**

- Alvos de toque de **44 px** (botões, links da barra), campos com **fonte de 16 px** (abaixo disso o iPhone dá zoom ao focar).
- O quadro de edição cabe na **largura e na altura** da tela (no máximo ~72% da altura), então os controles ficam ao alcance;
  a barra **Salvar / Baixar teste** fica fixa embaixo.
- A página **rola normalmente** com o dedo sobre a foto; só o toque que começa na tatuagem arrasta (e a pinça com dois dedos
  é tratada à parte). As alças de redimensionar são maiores em telas de toque.
- Fotos tiradas em pé saem na orientação certa (o navegador aplica o EXIF); fotos de 12 MP são reduzidas para 1600 px antes de
  usar (poupa memória) e o teste é exportado em **JPEG** (um PNG de foto pesaria vários MB para enviar).

**Como testar no seu celular durante o desenvolvimento** (celular e computador na mesma rede Wi-Fi)

```bash
npm run dev -- -H 0.0.0.0      # no computador
# no celular, abra  http://IP-DO-SEU-COMPUTADOR:3000   (ex.: http://192.168.0.15:3000)
```

- "Tirar foto" e "Escolher da galeria" funcionam por esse endereço (abrem o app de câmera/galeria do sistema).
- **O login com Google não funciona por IP da rede**: o Google só aceita `localhost` ou endereços `https`. Para testar no
  celular, use e-mail/senha, ou publique o app com `https` (ex.: Vercel) e cadastre essa URL no console do Google.
- No navegador do computador também dá para simular: DevTools (F12) → ícone de celular.

> **Honestidade sobre a verificação:** eu **não consegui abrir o site num celular nem num navegador** (este ambiente não tem
> navegador e o Next não roda nele). O que foi verificado: geometria do quadro, gesto de pinça, estado do editor e rotas de
> salvar com testes automatizados; que todas as classes responsivas existem no CSS compilado; e uma auditoria do código por
> padrões que quebram em telas pequenas. **O visual em um aparelho real é por sua conta** — se algo sair do lugar, me diga o
> modelo/navegador e o que viu.

---

## Versões do Konva

O `package.json` fixa **`konva ^9.3.15`** e **`react-konva ^9.0.10`**, as versões que você definiu por conflito com o React.
Não consigo instalar pacotes aqui e não validei essas duas versões contra o React do seu projeto: se o editor abrir em branco
ou der erro de `ReactCurrentOwner`/reconciler no console do navegador, me envie a mensagem.

---

## Como funciona (resumo técnico)

**Busca.** A consulta ao Pixabay leva **só a palavra-chave** (traduzida PT→EN); categoria/estilo/arte são **filtros sobre as
tags** de cada imagem (`src/lib/relevance.ts`), com a palavra-chave obrigatória. Misturar tudo na consulta fazia aparecer imagens
sem relação com a palavra. Efeito esperado: combinando muitos filtros há **menos** resultados; se uma categoria casar pouco,
ajuste as `hints` em `src/constants/categories.ts` e `src/constants/styles.ts`. Só Pixabay `vector`/`illustration` (desenhos);
Unsplash/Pexels não são mais usados (são fotos: traziam tatuadores, não tatuagens).

**Editor.** A largura lógica do quadro é fixa (480) e a **altura acompanha a foto** enviada (limitada a 300–900). Ao salvar,
o navegador exporta o teste em JPEG; o servidor confere o formato **pelos bytes** (JPEG/PNG/WEBP; SVG/HTML são recusados) e guarda.
A tatuagem da busca é **copiada** para o seu armazenamento (as URLs do Pixabay são para exibição temporária).

**Ajuste à pele (como funciona).** A tatuagem é uma imagem plana; para acompanhar o corpo ela vira uma **malha** (grade de pontos)
e dois ajustes movem esses pontos: a **curvatura** enrola a imagem em volta de um cilindro (projeção ortográfica: o centro mantém
o tamanho e as bordas se comprimem por cos(ângulo); o enrolamento máximo é ~83° para cada lado) e a **deformação manual** (25
pontos que você arrasta, somados à curvatura). A **direção** é medida **na foto** (é a direção do seu braço), então não muda se
você girar a tatuagem. Depois o **realismo da pele** deixa a tinta "sob a pele": ela nunca é preta pura (piso levemente
azulado), os poros e o brilho da sua foto aparecem por cima, e com realismo 0 o resultado é o "multiply" simples de antes. A prévia
e o arquivo exportado usam **exatamente o mesmo cálculo** (`src/lib/warp/`), então o que você vê é o que salva. Enquanto você
mexe a prévia é desenhada em meia resolução e depois refina.

**Salvar.** Salvar **sem `id`** cria um item novo; com `id` (item aberto pelo perfil ou já salvo nesta sessão) **atualiza** esse item.
A mesma tatuagem em fotos diferentes são itens diferentes. A **foto original do corpo nunca é guardada**: só o resultado final.
Opacidade, curvatura, direção, realismo e deformação ficam no campo `keyword` (sem colunas próprias, para não exigir migração;
ver `src/lib/saved-settings.ts`). Itens salvos antes do "ajuste à pele" reabrem com tudo em 0, exatamente como foram salvos.

**Itens salvos na versão anterior** (com "parte do corpo") continuam aparecendo no perfil com o rótulo antigo e podem ser editados.

### Decisões de segurança/produto do login com Google

- **Sem mudança de banco.** O `User` exige `passwordHash` e `birthDate`, que o Google não fornece: a conta Google recebe uma
  **senha aleatória inutilizável** e `birthDate = 1900-01-01` ("não informada", `src/lib/profile.ts`). Se preferir, torne
  `birthDate` opcional no schema e apague essa convenção.
- **Sem `PrismaAdapter`** (ele tenta criar usuários com campos que o seu modelo não tem). Sessão em JWT; criação/vínculo em
  `src/lib/google-account.ts`.
- **E-mail do Google precisa estar verificado**, senão o login é recusado.
- **Vincular a uma conta existente por senha invalida a senha antiga.** O cadastro por senha não confirma a posse do e-mail;
  sem isso, quem cadastrou o e-mail de outra pessoa continuaria com acesso depois que o dono entrasse pelo Google. Efeito:
  quem tinha senha e passa a usar o Google entra só pelo Google (não há "esqueci a senha").
- **A data de nascimento só pode ser definida uma vez** (`/api/complete-profile`), para não burlar a idade mínima (16 anos).
  Enviar de novo o formulário (duplo clique, ou a tela não avançou) **não dá erro**: o servidor responde ok sem alterar nada.
- **O token de sessão acompanha o banco:** enquanto a sessão diz "cadastro incompleto", ela relê o banco a cada leitura e se
  corrige sozinha assim que o cadastro é concluído (o `update()` do `useSession` **sem argumentos** não atualiza o token no
  Auth.js; por isso o formulário chama `update({})` e há essa segunda camada de proteção).
- **Sair** usa o `signOut` do cliente com destino explícito (`/`), limpando a sessão no navegador e levando à página inicial.

### Segurança das rotas
- `/api/image-proxy` e o download ao salvar só aceitam hosts da lista (`pixabay.com`, `res.cloudinary.com`...), revalidam cada
  redirecionamento, rejeitam SVG/HTML e limitam tamanho (anti-SSRF).
- `/api/uploads/[name]` só serve nomes `uuid.ext` validados por regex (sem path traversal).
- Um usuário não consegue salvar sobre, reaproveitar nem excluir o arquivo de outro; se o banco falhar no meio do salvamento,
  os arquivos recém-criados são apagados.

### Fora do escopo (sua pasta `src/prisma/` e `migrations/`)
São o experimento do Prisma 8 e **não são usados pelo app**. Como `src/prisma/db.ts` tem um erro de tipos, eles estão
**excluídos do type-check** em `tsconfig.json` (nada foi apagado), senão `next build` falharia por causa deles.

---

## Limitações conhecidas (honestas)

- **Reabrir um item salvo pede a foto do corpo de novo.** Guardar a foto original no servidor seria um problema de privacidade
  (é uma foto do corpo da pessoa); guardamos só o resultado final. Se preferir poder continuar a edição sem reenviar, é possível
  guardar a foto (com os cuidados de privacidade que isso exige); me diga.
- **O teste continua sendo uma montagem 2D assistida, não uma simulação 3D do corpo.** A curvatura aproxima o membro por um
  **cilindro** e a deformação manual cobre o resto; **você** ajusta (a direção, a quantidade, os pontos), não é automático. Num cotovelo
  ou joelho com muitas dobras vai precisar da deformação manual, e puxar pontos em sentidos opostos **dobra** a imagem (a malha não
  impede). Funciona melhor com a região de frente para a câmera, boa luz e pele à mostra.
- **O visual do "Ajuste à pele" foi conferido só com fotos SINTÉTICAS** (um braço desenhado por código) e testes automáticos da
  matemática; **nunca com uma foto real nem num celular**. A escolha do brilho (raio de 6%) foi feita olhando essas imagens; se com
  fotos reais o brilho sobre a tinta ficar forte ou fraco demais, o controle "Realismo da pele" resolve na hora, e a constante
  está em `src/lib/warp/shade.ts`.
- **Desempenho no celular não foi medido.** No meu ambiente o pior caso (tatuagem grande, foto de 960×1280) levou ~0,1 s e a prévia
  ~0,03 s; em aparelhos fracos pode ser mais lento (a prévia usa meia resolução enquanto você mexe).
- As bordas externas da tatuagem não têm suavização própria: se o desenho tiver borda **opaca** encostada no limite da imagem
  (decalque com moldura), pode aparecer um leve serrilhado quando está girado/curvado. Desenhos com margem transparente não sofrem isso.
- A posição de um item reaberto vale para a **mesma foto**; com outra foto de proporção diferente, a tatuagem é mantida dentro
  do quadro, mas pode ficar fora do lugar.
- **A qualidade dos desenhos depende do Pixabay** e das tags dos autores (imagens boas e mal etiquetadas ficam de fora). *Realismo*
  tem poucos desenhos. Confira a licença em <https://pixabay.com/service/license-summary/>.
- **Login com Google:** testado só contra um Google **simulado** (fluxo OAuth completo dentro do Auth.js instalado), nunca com as
  suas credenciais. Se falhar na 1ª vez, o mais provável é a **URI de redirecionamento** no console do Google.
- **Salvar exige login** (e cadastro completo, no caso do Google). Sem login, o teste atual se perde ao ir para o login: baixe antes.
- O decalque enviado fica só no navegador até salvar (recarregar `/try-on/upload` o descarta).
- A API da busca já pagina, mas a tela mostra só a 1ª página (12 resultados); falta o botão "carregar mais".
- Em produção serverless (Vercel) use o **Cloudinary**: o disco local (`.uploads/`) é efêmero.

---

## Estrutura (principais arquivos)

```
src/app/(main)/try-on/[imageId]/page.tsx        # entrada do editor (busca, perfil ou decalque)
src/components/tryon/
  TryOnEditor.tsx                               # 3 etapas: tatuagem -> foto do corpo -> editor; barra fixa no celular
  BodyPhotoUploader.tsx                         # "Tirar foto" / "Escolher da galeria"
  TryOnCanvas.tsx                               # Konva: quadro adaptável, pinça, pontos de controle, exportação em JPEG
  TryOnControls.tsx                             # tamanho, rotação, opacidade, espelhar, trocar foto/decalque
  TattooUploader.tsx                            # envio do decalque próprio
src/lib/stage.ts                                # geometria do quadro e pinça (funções puras, testadas)
src/lib/warp/                                   # ajuste à pele (matemática pura, testada):
  mesh.ts                                       #   malha + curvatura cilíndrica + deformação manual
  raster.ts                                     #   desenha a malha (triângulos, mipmap, interpolação)
  shade.ts                                      #   pele atravessando a tinta (piso, poros, brilho)
  compose.ts                                    #   pose + eixo (foto -> imagem) + camada final / exportação
  engine.ts                                     #   única parte com canvas do navegador (fina de propósito)
src/store/useTryOnStore.ts                      # estado do editor (Zustand)
src/lib/relevance.ts, search-terms.ts           # busca: palavra-chave obrigatória + filtros por tags
src/lib/image-providers/pixabay.ts              # fonte das tatuagens
src/lib/safe-fetch.ts, storage.ts               # download seguro e armazenamento (Cloudinary ou .uploads)
src/lib/google-account.ts, auth-callbacks.ts    # login com Google
src/app/api/{save-tattoo,image-proxy,uploads,search,complete-profile,register}/
scripts/limpar-arquivos-antigos.mjs             # apaga os arquivos da versão anterior
```
