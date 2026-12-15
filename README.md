# 🎁 Gift Wishlist (React + Framer Motion)

A beautifully animated and responsive wishlist app built with **React** and **Framer Motion**, designed for managing gift ideas with an elegant UI and smooth animations.

---
## 🌟 Demo

🎥 **Portfolio demo (Clerk Development):** (https://mypresents.netlify.app/)

## ✨ Features

- 🎨 **Responsive Grid Layout** – Automatically adapts cards for desktop, tablet, and mobile screens.  
- 🖱️ **Smooth Animations** – Framer Motion-driven fade-in and staggered card entrance effects.  
- 🖋️ **Gift Management** – Add, edit, delete, and highlight gift items.  
- 🔗 **GraphQL API Integration** – Powered by **Hasura** for instant CRUD operations.  
- 🔒 **Real-Time Updates** (optional with Hasura subscriptions).  
- ⚡ **Clean, Modern UI** – Intuitive design for a seamless experience.

---

## 🛠️ Tech Stack

- **Frontend:**
  - [React](https://react.dev/) (Hooks-based architecture)
  - [Framer Motion](https://www.framer.com/motion/) (Animation library)
  - [CSS Flexbox/Grid](https://developer.mozilla.org/en-US/docs/Learn/CSS/CSS_layout/Flexbox) for layout

- **Backend:**
  - [Hasura](https://hasura.io/) (GraphQL engine for instant APIs)
  - [GraphQL](https://graphql.org/) (Query language for APIs)

- **Other Tools:**
  - Node.js & npm/yarn
  - Deployment: [Netlify](https://www.netlify.com/)

## Branches and releases

The public portfolio at https://mypresents.netlify.app tracks `master`.
Start each change from an up-to-date master and keep one topic per branch.

```sh
git switch master
git pull --ff-only origin master
git switch -c feat/gift-priorities
npm run verify
git push -u origin HEAD
```

Open a pull request into `master`. Review the changes and merge when ready.
Netlify runs the environment check, tests and builds on pushes to master.
Check the published commit in Netlify and smoke-test the dashboard and a public
profile. The previous deployment stays available if the build fails.

Use Node 22.13+ and npm. Copy `.env.example` to `.env`, fill in the public Clerk
key and Hasura URL, then run `npm install` and `npm start`. Never put a Hasura
admin secret or a Clerk secret key in the React app.

The demo uses Clerk Development and shares data with the local app. Its Netlify
production and deploy-preview contexts both set `PRESENTS_PORTFOLIO=true`
along with the two public variables. Changes made in previews affect the same
lists. Only sign in on trusted previews. Each preview importer checks its own
PR origin. See [the importer notes](server/README.md) for deployment details.

Vite serves the app on localhost:3000 and builds to `build/`. Run `npm test`
for Vitest watch mode or `npm run verify` for both server and UI tests.
