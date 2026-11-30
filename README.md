# Sistema de Ficha de Ordem Paranormal 2

# 🎲 RPGedia — Mesa Virtual de RPG

<p align="center">
  <img src="https://img.shields.io/badge/React-18.3.1-61DAFB?style=for-the-badge&logo=react&logoColor=black" />
  <img src="https://img.shields.io/badge/Three.js-3D-black?style=for-the-badge&logo=threedotjs" />
  <img src="https://img.shields.io/badge/Supabase-Backend-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white" />
  <img src="https://img.shields.io/badge/Vite-5.4.11-646CFF?style=for-the-badge&logo=vite&logoColor=white" />
  <img src="https://img.shields.io/badge/Vitest-Testing-6E9F18?style=for-the-badge&logo=vitest&logoColor=white" />
</p>

<p align="center">
  Uma plataforma digital para criação e gerenciamento de mesas de RPG, com ambientes tridimensionais e ferramentas interativas.
</p>

<p align="center">
  <a href="https://rpgedia.vercel.app/">Acessar aplicação</a> •
  <a href="https://github.com/brenodev2007/breno-op">Repositório</a>
</p>

---
## Objetivos
- Desenvolver uma mesa virtual de RPG com ambiente tridimensional.
- Facilitar a organização e o gerenciamento de campanhas.
- Proporcionar ferramentas interativas para mestres e jogadores.
- Implementar recursos visuais para aumentar a imersão.
- Criar uma aplicação modular e preparada para futuras expansões.

---
## Funcionalidades

- **Ambiente 3D:** utilização de renderização tridimensional para construção da mesa virtual.
- **Gerenciamento de campanhas:** organização dos elementos relacionados às aventuras.
- **Mapas e cenários:** suporte à criação e utilização de ambientes.
- **Tokens:** representação visual dos personagens na mesa.
- **Fichas de personagens:** organização das informações dos personagens.
- **Movimentação:** interação com os elementos presentes no tabuleiro.
- **Ambientação:** efeitos visuais para proporcionar experiências mais imersivas.

---

## 🛠️ Tecnologias utilizadas

| Tecnologia | Aplicação no projeto |
|---|---|
| React 18 | Desenvolvimento da interface e componentes reutilizáveis |
| JavaScript | Implementação das regras e funcionalidades |
| Three.js | Renderização e manipulação de elementos 3D |
| React Three Fiber | Integração do Three.js com a estrutura do React |
| React Three Drei | Componentes e abstrações auxiliares para cenas 3D |
| Supabase | Integração com serviços de backend e banco de dados |
| Vite | Inicialização e compilação da aplicação |
| Vitest | Execução de testes automatizados |

---

## 🏗️ Arquitetura e estrutura do projeto

O RPGedia foi desenvolvido utilizando uma arquitetura baseada em React, organizando a aplicação em componentes e recursos reutilizáveis.

A renderização tridimensional é construída com Three.js e React Three Fiber, permitindo integrar elementos 3D à interface da aplicação.

O Supabase é utilizado como serviço de backend, enquanto o Vite gerencia o ambiente de desenvolvimento e a compilação.

### Estrutura de diretórios

```text
breno-op/
│
├── public/
│   └── Arquivos estáticos e recursos públicos
│
├── scripts/
│   └── gerar-icones.mjs
│
├── src/
│   └── Código-fonte da aplicação
│
├── supabase/
│   └── Configurações e recursos do Supabase
│
├── Pendencias.md
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
├── vercel.json
└── .gitignore
```

### Responsabilidade dos diretórios

**`src/` — Código-fonte**

Principal diretório da aplicação, responsável por concentrar a implementação da interface, funcionalidades, componentes React e recursos relacionados à experiência tridimensional.

**`public/` — Recursos públicos**

Armazena arquivos estáticos disponibilizados diretamente pela aplicação.

**`scripts/` — Automação**

Contém scripts auxiliares para automatizar tarefas do projeto. Um exemplo é o gerador de ícones implementado em `gerar-icones.mjs`.

**`supabase/` — Backend**

Diretório destinado aos recursos e configurações relacionados à integração com o Supabase.

---

## ⚙️ Como o projeto funciona

### 1. Construção da interface

O React é responsável pela construção da interface, utilizando componentes reutilizáveis e gerenciamento de estados para controlar as interações da aplicação.

### 2. Renderização tridimensional

O Three.js é utilizado como base gráfica para a criação dos ambientes 3D.

Por meio do React Three Fiber, os elementos tridimensionais podem ser construídos e controlados utilizando a estrutura declarativa do React.

O React Three Drei complementa essa implementação, oferecendo ferramentas e componentes que facilitam o desenvolvimento das cenas.

### 3. Integração com backend

O Supabase é utilizado para integrar a aplicação aos serviços de backend, permitindo trabalhar com dados e recursos persistentes.

### 4. Desenvolvimento e compilação

O Vite é responsável por disponibilizar o servidor local durante o desenvolvimento e gerar os arquivos otimizados para produção.

### 5. Testes

O Vitest é utilizado para executar testes automatizados, auxiliando na validação do comportamento das funcionalidades implementadas.

---

## 🔄 Fluxo de desenvolvimento

```text
Desenvolvimento
      |
      v
React + JavaScript
      |
      v
Construção dos componentes
      |
      v
React Three Fiber
      |
      v
Renderização com Three.js
      |
      v
Integração com Supabase
      |
      v
Testes com Vitest
      |
      v
Build com Vite
      |
      v
Deploy na Vercel
```

---

## 🚀 Como executar o projeto

### Pré-requisitos

- Node.js
- npm
- Git

### 1. Clonar o repositório

```bash
git clone https://github.com/brenodev2007/breno-op.git
```

### 2. Acessar o diretório

```bash
cd breno-op
```

### 3. Instalar as dependências

```bash
npm install
```

### 4. Configurar as variáveis de ambiente

Configure as credenciais necessárias para a integração com o Supabase, conforme os arquivos de configuração do projeto.

### 5. Executar a aplicação

```bash
npm run dev
```

O Vite disponibilizará um endereço local no terminal para acessar a aplicação.

---

## 🧪 Testes e scripts disponíveis

| Comando | Descrição |
|---|---|
| `npm run dev` | Inicializa o ambiente de desenvolvimento |
| `npm run build` | Gera a versão de produção |
| `npm run preview` | Executa uma prévia da versão compilada |
| `npm test` | Executa os testes automatizados |
| `npm run test:watch` | Executa os testes em modo de observação |
| `npm run icones` | Executa o script de geração de ícones |

---

## 🌐 Deploy

A aplicação está publicada na Vercel, permitindo o acesso diretamente pelo navegador.

**Acesse:** https://rpgedia.vercel.app/

---

## 🔮 Melhorias futuras

- Expansão das ferramentas de edição de cenários.
- Aprimoramento da experiência de movimentação dos personagens.
- Otimização da renderização tridimensional.
- Expansão das ferramentas de gerenciamento de campanhas.
- Implementação de novos recursos de interação e ambientação.

---

## 👨‍💻 Desenvolvedores

Desenvolvido por: 
[brenodev2007](https://github.com/brenodev2007)
[@jotapedrodev](https://github.com/jotapedrodev)


<p align="center">
  <i>Transformando histórias em experiências.</i>
</p>

