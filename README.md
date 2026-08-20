# Compras & Presupuestos

App para gestionar compras y presupuestos de proyectos de interiorismo, organizadas por espacio, con resumen de totales y cronograma de pedidos.

Esta guía asume que nunca desplegaste nada — anda paso a paso, no te saltees ninguno.

## 1. Crear la base de datos (Supabase, gratis)

1. Andá a [supabase.com](https://supabase.com) y creá una cuenta (podés entrar con GitHub o Google).
2. Creá un **New project**. Elegí una contraseña de base de datos (guardala, no la vas a necesitar de nuevo para esto pero por las dudas) y una región cercana (Europa/Frankfurt, por ejemplo).
3. Esperá 1-2 minutos a que el proyecto termine de crearse.
4. En el menú izquierdo, andá a **SQL Editor** → **New query**.
5. Abrí el archivo `supabase-setup.sql` de esta carpeta, copiá todo su contenido, pegalo ahí y tocá **Run**. Esto crea la tabla donde se guardan tus proyectos y compras.
6. Andá a **Project Settings** (ícono de engranaje) → **API**. Ahí vas a ver dos datos que necesitás:
   - **Project URL** (algo como `https://abcxyz.supabase.co`)
   - **anon public key** (una clave larga)

## 2. Configurar el proyecto en tu computadora

Necesitás tener [Node.js](https://nodejs.org) instalado (versión 18 o más nueva). Si no lo tenés, descargalo e instalalo primero.

1. Abrí la terminal dentro de esta carpeta (`compras-app`).
2. Instalá las dependencias:
   ```
   npm install
   ```
3. Copiá el archivo `.env.example` y renombralo a `.env`.
4. Abrí `.env` y completá con los datos que copiaste de Supabase:
   ```
   VITE_SUPABASE_URL=https://abcxyz.supabase.co
   VITE_SUPABASE_ANON_KEY=tu-clave-larga-aca
   ```
5. Probá que funcione localmente:
   ```
   npm run dev
   ```
   Se abre en `http://localhost:5173`. Creá un proyecto de prueba y fijate que al recargar la página siga ahí — eso confirma que está guardando en Supabase.

## 3. Publicarla online (Vercel, gratis)

1. Subí esta carpeta a un repositorio de GitHub (podés arrastrar los archivos desde [github.com/new](https://github.com/new) sin usar la terminal, o usar `git` si ya lo conocés). **No subas el archivo `.env`** — ya está excluido por el `.gitignore`.
2. Andá a [vercel.com](https://vercel.com), entrá con tu cuenta de GitHub.
3. **Add New Project** → elegí el repositorio que acabás de subir.
4. En **Environment Variables**, agregá las mismas dos variables de tu `.env`:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Tocá **Deploy**. En un par de minutos te da una URL tipo `compras-presupuestos.vercel.app`.

Esa URL es la que le compartís al cliente. Cualquiera que la abra ve y edita los mismos proyectos — no hay usuarios ni login.

## Notas importantes

- **No hay login ni permisos**: cualquiera con el link puede ver y editar todo. Está bien para compartir con un cliente puntual, pero no la uses para algo que necesite privacidad entre distintos clientes al mismo tiempo. Si más adelante querés separar accesos por cliente, se puede sumar autenticación de Supabase — avisame y te ayudo con eso.
- **Detección automática de datos del link**: al pegar un link de producto y tocar "Detectar", la app intenta traer nombre/imagen/precio del sitio. Funciona en algunos proveedores y en otros no (por restricciones del navegador), así que a veces vas a tener que completar a mano.
- **Costos**: tanto Supabase como Vercel tienen plan gratuito de sobra para este uso (un estudio chico, pocos proyectos). No deberías pagar nada salvo que crezca mucho el uso.
