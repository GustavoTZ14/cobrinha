# Jogo da Cobrinha

Jogo em Astro e TypeScript com controles por teclado e toque. A página inclui o guia, as perguntas frequentes e os dados estruturados no HTML estático.

## Desenvolvimento local

```sh
pnpm install
pnpm exec astro dev --background
```

Use `pnpm exec astro dev status`, `pnpm exec astro dev logs` e `pnpm exec astro dev stop` para gerenciar o servidor.

## Publicação e SEO

1. Defina `SITE_URL` no ambiente de compilação ou copie `.env.example` para `.env` e preencha a variável com a URL pública completa, incluindo HTTPS e a subpasta do jogo, se houver.
2. Para verificar a propriedade pelo método de tag HTML do Google Search Console, defina `GOOGLE_SITE_VERIFICATION` com o valor do atributo `content` fornecido pelo Google. Esse campo é opcional.
3. Execute `pnpm build` e publique o conteúdo de `dist/`. Repita a compilação ao mudar o domínio ou o código de verificação.
4. Confira a página inicial, a imagem `cobrinha.png` e o arquivo `sitemap-index.xml` no endereço público. Se o jogo ocupar uma subpasta, adicione a referência ao sitemap no `robots.txt` da raiz do domínio.
5. Após verificar a propriedade no Search Console, envie o sitemap e use a inspeção de URL na página inicial.

Sem `SITE_URL`, a compilação local omite a URL canônica, o campo `og:url` e os arquivos de sitemap. A imagem de compartilhamento usa um caminho relativo até a definição da URL pública.
