# ACTIGENROOTSTECH

The ACTIGEN Roots front end: the React app that family-history customers (Individual accounts) use, plus the screens for Enterprise (Studio) and Archives accounts.

This repository holds the front end only. It talks to a separate ACTIGEN service over `/api`, and that service is not part of this repository.

## What is in here

- `web/` is the React app (React 19, TypeScript 5.9, Vite 7). `web/src/features/` has one folder for each part of the product: files, people and tree, the record screen, search and ask, sharing, credits and plan, tools, Roots pages, archives and Studio.
- `shared/` holds the request and answer shapes (zod) that the app and the service both read, so a change to an answer shows up as a type error here.

## Run it

You need Node 24.7 or newer.

```
npm ci
npm run dev
```

The dev server opens on `http://127.0.0.1:5173` and passes `/api` to `http://127.0.0.1:8090`. Change that address in `web/vite.config.ts` if your service runs elsewhere. Without a service the sign-in page loads and every call fails with a plain message.

```
npm run check
```

runs the type check, the lint, the format check, the tests and the production build.

## What is real and what is a sample

- **Working:** screens that read and write the person's own data through the service (files, pages typed by hand, people and links, sharing, credits, roles).
- **Preview:** a real screen over prepared sample content. Every such result carries a visible "Sample" tag.
- **Not connected:** anything that needs a reading engine, AI engine, payments or e-mail. These say so on the screen. No result is presented as made by an engine that is not there.

The sample family, organisations and records are made up. The pictures under `web/public` are old public-domain photographs and documents; their credit lines still have to be confirmed by the owner before this is used outside a demonstration.

## Not in this repository

The service (database, sign-in, roles, audit, exports), the browser test runs and the sample data seed. Four tests that compare the screens with the service's feature list and role matrix (`samplePlan`, `samples`, `tools`, `tools-page`) stay with the service, because they read its data files. Roles are enforced by the service, not by this app: hiding a button here is never the only guard.
