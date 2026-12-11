# Drone Place

Sistema de assistência técnica DJI. A oficina registra clientes, postagem, recebimento, diagnóstico, orçamento, reparo e entrega. O portal exibe o histórico de uma ordem mediante o código e o e-mail registrado naquela ordem.

## Acesso

- `/` abre a oficina. Sem uma sessão autorizada, apresenta uma demonstração com dados fictícios, salvos apenas no navegador. O menu do perfil permite alternar entre proprietário e técnico na demonstração.
- `/entrar` permite à equipe entrar ou ativar um convite. O primeiro proprietário usa o convite de configuração. Um proprietário pode emitir convites vinculados ao e-mail em **Equipe**. A ativação requer uma conta com e-mail confirmado no Supabase Auth.
- `/portal` usa o banco conectado. `/portal?demo=1` abre a simulação.

Em **Clientes**, cadastre pessoas físicas ou jurídicas, CPF ou CNPJ, ramo de atividade, contatos e endereço. Para empresas, a ficha também reúne razão social, responsável pelo contato, porte e frota por modelo. O histórico de ordens fica na ficha do cliente. Na criação da ordem, escolha o cliente e a origem. Os filtros de origem e status podem ser usados juntos. A interface exibe os horários no fuso de Brasília. Receitas e despesas são lançadas pelo proprietário. A baixa financeira ocorre quando a data de liquidação é preenchida. Em **Orçamentos**, baixe o PDF e encaminhe ao cliente pelo canal de atendimento da oficina.

## Executar

Instale as dependências com `npm ci`. Configure `.env.local` conforme `.env.example` e execute `npm run dev`. Para servir a versão compilada, use `npm run build` seguido de `npm start`. A porta padrão é 3000.

O projeto Supabase precisa da migração em `supabase/migrations`. O servidor guarda `DRONE_PORTAL_SECRET`. O banco recebe apenas o SHA-256 dessa chave na entrada `portal` de `dp_private.settings`. No Supabase Auth, configure a URL da aplicação e um remetente SMTP próprio para enviar confirmações a toda a equipe.

## Deploy na Vercel

Importe o repositório GitHub como um projeto Vite. O arquivo `vercel.json` define a compilação para `dist` e o acesso direto às páginas da aplicação. As funções em `api/` usam a mesma API do servidor local.

No ambiente Production do projeto, configure `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` e `DRONE_PORTAL_SECRET`. Marque `DRONE_PORTAL_SECRET` como variável sensível. Para a confirmação de e-mail, adicione o domínio publicado e a rota `/entrar` às URLs permitidas no Supabase Auth. As credenciais locais ficam em `.env.local`.
