# CI/CD e versões

## Workflows (`.github/workflows`)

| Workflow | Quando roda | O que faz |
| --- | --- | --- |
| `ci.yml` | PR para `develop`/`main`, push nessas branches e manual | formatação, lint, tipos dos testes, testes com metas de cobertura (relatório como artefato por 14 dias) e build |
| `pr-title.yml` | abertura/edição de PR | exige título no padrão Conventional Commits, usado no squash merge |
| `release.yml` | push na `main` | [release-please](https://github.com/googleapis/release-please): mantém um PR de release com `CHANGELOG.md` e versão; ao fazer merge, cria a tag `vX.Y.Z` e a release |
| `deploy.yml` | push na `develop` (projeto `golduck-front-develop`) e na `main` (projeto `golduck-front`) | build com a configuração do Angular do ambiente e publicação na Vercel, sempre como produção do projeto do ambiente. **Desligado** até a variável `DEPLOY_ENABLED` ser `true` |

O `npm run verify` roda localmente os mesmos passos do `ci.yml` ([fluxo-de-trabalho.md](fluxo-de-trabalho.md)).
O `.github/dependabot.yml` abre PRs semanais (segundas) para a `develop`, com o mesmo CI dos outros PRs:

- **npm**: um PR com as atualizações pequenas (minor e patch) do Angular (`@angular/*` e `angular-eslint`,
  que precisam subir juntos) e outro com as do resto. Versão grande (major) de outro pacote vem num PR próprio.
- **Ignorados**: major do Angular, do `angular-eslint` e do PrimeNG, e minor/major do TypeScript (a faixa
  aceita é definida pelo Angular). Essas atualizações são feitas à mão, com `ng update`, que roda as migrações.
  Também o major do Vitest e do `@vitest/*` (o `@angular/build` 21 aceita só o Vitest 4) e do `@primeuix/themes`
  (a versão 3 é a do PrimeNG 22); eles sobem junto com o Angular 22.
- **GitHub Actions**: um PR por action com versão nova.

PR do Dependabot com CI verde pode ir para a `develop` (squash). CI vermelho: leia as notas de versão no PR
antes de decidir; se a atualização precisar de mudança no código, feche o PR e faça a atualização numa branch.

## Branches e versões

Fluxo: branch da feature → PR (squash) para `develop` → `develop` levada para a `main` → release-please.

- **Levar a develop para a produção:** `git push origin develop:main`, um avanço direto (fast-forward) da `main`,
  sem PR. O repositório só aceita squash, e um squash da `develop` na `main` faria as duas histórias divergirem.
  O push na `main` publica a produção (`https://golduck-financas.vercel.app`). Publique o back antes do front
  quando o front depender de uma API nova.
- O release-please roda a cada push na `main`, mas abre o PR de release na `develop`, a branch padrão do
  repositório. O merge dele (versão e `CHANGELOG.md`) vai para a produção no próximo `git push origin develop:main`.
- Nunca faça commit direto na `main`: o próximo envio deixaria de ser um avanço direto e seria recusado.
  Um PR de `develop` para `main` com squash também cria um commit novo na `main`. Se acontecer, alinhe trazendo a
  `main` para a `develop` (`git switch develop && git merge origin/main && git push`) e siga com o
  `git push origin develop:main`.
- O `deploy.yml` publica com o `.git` fora da pasta, para a CLI não mandar o autor do commit: no plano Hobby a
  Vercel deixa o deploy `BLOCKED` (e a CLI esperando) quando o autor é uma conta do GitHub fora do time, como nos
  commits feitos pelo site do GitHub (e-mail `noreply`).
- A `main` passou a ser a `develop` em 04/12/2026 (o commit inicial que o GitHub criou foi descartado).

- O título do PR segue o Conventional Commits, em português depois do prefixo (`feat: tabela do resumo`).
- `feat` sobe a versão minor; `fix` sobe a patch; `feat!`/`BREAKING CHANGE` sobe a major (antes da 1.0, `feat`
  sobe a minor).
- A versão do `package.json` aparece no rodapé ([erros-e-observabilidade.md](erros-e-observabilidade.md)).

## O que configurar no GitHub (Settings)

- **Environments** `develop` e `production` (sem secrets próprios: o front não tem segredos), cada um aceitando
  deploy só da sua branch (`develop` e `main`).
- **Secrets** do repositório: `VERCEL_TOKEN`.
- **Variables** do repositório: `VERCEL_ORG_ID` e `DEPLOY_ENABLED=true` quando o deploy estiver pronto.
- **Variable** `VERCEL_PROJECT_ID` dentro de cada environment, com o ID do projeto da Vercel daquele ambiente
  (do `.vercel/project.json` gerado por `npx vercel link`).
- **Ruleset** na `develop`: PR obrigatório, só squash e os checks `Formatação, lint, testes e build` e
  `Título no padrão Conventional Commits`. O administrador do repositório pode passar por cima (por exemplo,
  para um force push).
- **Pull Requests**: só squash merge, com o título do PR como mensagem, e branch apagada depois do merge. Em
  Actions, as workflows podem abrir PRs (necessário para o release-please).
