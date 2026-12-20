# Corner — como criar o banco no Supabase (uns 10 minutos)

Isto é feito **uma vez só**. O banco fica na **conta do Lucas** no Supabase (ocupa 1 das 2 vagas grátis da conta).
O login do app é do professor: o Lucas cria o usuário dele no passo 4, com o e-mail e uma senha do professor.
Não custa nada e não pede cartão.

## 1. Entrar na conta
Entre em **supabase.com** com a conta do Lucas (se ainda não tiver, *Start your project* e crie com o e-mail ou o GitHub).

## 2. Criar o projeto (o banco)
1. Clique em **New project**.
2. **Name:** `corner`
3. **Database password:** clique em *Generate* e **guarde essa senha** num lugar seguro (não é a senha de entrar no app; é a do banco, quase nunca vai precisar).
4. **Region:** *South America (São Paulo)*.
5. Plano **Free**. Clique em **Create new project** e espere uns 2 minutos.

## 3. Criar as tabelas
1. No menu da esquerda, abra **SQL Editor**.
2. Clique em **New query**.
3. Abra o arquivo `supabase/schema.sql` (vem junto com o app), copie **tudo** e cole ali.
4. Clique em **Run**. Tem que aparecer *Success*.

## 4. Criar o login do professor (o e-mail e a senha que ELE vai usar)
1. Menu da esquerda: **Authentication → Users**.
2. **Add user → Create new user**.
3. Coloque o e-mail e uma senha (é essa que ele usa pra entrar no app).
4. Deixe marcado **Auto Confirm User** e clique em **Create user**.

## 5. Fechar a porta para estranhos
1. Ainda em **Authentication**, abra **Sign In / Providers** (em algumas versões fica em *Settings*).
2. **Desligue** a opção **Allow new users to sign up** e salve.
   Assim ninguém consegue criar conta no app dele.

## 6. Pegar os dois códigos de conexão
1. Abra **Project Settings** (engrenagem) → **API** (ou **Data API / API Keys**).
2. Copie:
   - **Project URL** (algo como `https://abcdxyz.supabase.co`)
   - a chave **anon public** (ou **publishable key**, que começa com `sb_publishable_`)
3. No GitHub (repositório corner-boxe) → Settings → Secrets and variables → Actions → aba Variables, crie `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` com esses valores e rode de novo o "Publicar" (aba Actions). Ou só cole os dois no chat do Claude.

> ⚠️ **Nunca** mande a chave **service_role** / **secret**. Ela dá acesso total ao banco.
> A chave *anon/publishable* pode ser pública: quem protege os dados são as regras de segurança criadas no passo 3 (cada professor só vê os próprios dados).

## Bom saber
- **Pausa:** no plano grátis, se o banco ficar ~1 semana sem uso, o Supabase pausa. Usando todo dia, não acontece. Se acontecer, é só entrar no painel e clicar em **Restore/Resume** — nada se perde.
- **Backup:** o plano grátis não faz backup automático. No app, em **Ajustes → Baixar backup agora**, uma vez por semana. O app lembra.
- **Esqueceu a senha do app?** Painel do Supabase → Authentication → Users → nos três pontinhos do usuário → *Send password recovery* ou crie a senha nova por ali.

---

# Para quem mantém o app (Lucas)

- Rodar local: `npm install` e `npm run dev` (abre em http://localhost:5190). Sem o arquivo `.env`, o app abre em **modo demonstração** (dados só no navegador, com botão "Carregar alunos de exemplo" em Ajustes).
- Ligar no Supabase: copie `.env.example` para `.env` e cole a URL e a chave.
- Testes: `npm test` (regras do negócio) e `npm run testar-banco` (valida o `schema.sql` num Postgres embutido e prova que um professor não enxerga dados de outro).
- Node 24 (`.nvmrc`).
- Publicar: repositório no GitHub + `.github/workflows/publicar.yml` (GitHub Pages, grátis). Instruções no topo desse arquivo.
- Instalar no celular: abrir o link no Safari (iPhone) → Compartilhar → *Adicionar à Tela de Início*; no Android, Chrome → menu ⋮ → *Instalar app*.
