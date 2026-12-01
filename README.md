# felipegco.github.io

Meu portfólio pessoal, em português e inglês: [felipegco.github.io](https://felipegco.github.io)

## Stack

- Next.js 16 (App Router, export estático) e React 19 com React Compiler
- three.js para as cenas 3D
- Lenis e GSAP para scroll e animação
- Tailwind CSS v4 e fontes Geist
- Deploy no GitHub Pages via GitHub Actions

## Rodando localmente

```bash
pnpm install
pnpm dev
```

O build estático (`pnpm build`) vai para `dist/`.

## Estrutura

```
src/
├── app/[lang]/      páginas por idioma (início e case do e-Move)
├── components/      seções e componentes de interface
├── dictionaries/    textos em pt e en
└── lib/             cenas 3D, animação e utilitários
```

## Licença

[MIT](LICENSE)
