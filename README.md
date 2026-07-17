# React-Comps

React-Comps is a full-stack React UI component platform that combines a modern component library, a component marketplace, and AI-assisted component generation.

## Project Structure

- `client/` — React + Vite frontend
- `lib/` — publishable React component library package
- `server/` — Node.js/Express backend API

## Features

- Browse and preview reusable UI components
- Copy clean JSX code for components
- Publish components to the library package
- Generate UI components with AI assistance
- Authentication, dashboards, and payment integration

## Quick Start

### 1) Client
```bash
cd client
npm install
npm run dev
```

### 2) Library
```bash
cd lib
npm install
npm run build
```

### 3) Server
```bash
cd server
npm install
npm run dev
```

## Package Name

- NPM package: `sai-ui-comps`

## Local Library Note

The library package in the `lib/` folder is intended for local development and packaging workflows. It is not required to be pushed as part of the main app repository, and its build artifacts are ignored by Git.

## Owner

Maintained by sairaghava1318@gmail.com
