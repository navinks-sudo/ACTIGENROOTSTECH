# Signing in and accounts: what works, and which settings turn each part on

Every setting below lives in the settings file (`.local/env` on this computer, your secret store in production). `.env.example` lists them with empty values. No setting has a real default for a secret.

## At a glance

| Method                                     | On this computer (`ACTIGEN_ENV=local`)                                                                    | Production needs                                                              | Without it                                                                |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| E-mail + password                          | Works                                                                                                     | Nothing extra                                                                 | -                                                                         |
| Sign-up with e-mail confirmation           | Works; the mail waits in the local mailbox at `/dev/mail`                                                 | `ACTIGEN_SMTP_URL`, `ACTIGEN_MAIL_FROM`                                       | "E-mail is not set up." Sign-up, Forgot password and Change e-mail refuse |
| Forgot / reset password                    | Works through `/dev/mail`                                                                                 | SMTP as above                                                                 | Refused with "E-mail is not set up."                                      |
| Invitations                                | Mail in `/dev/mail`; the link is also shown to the person inviting                                        | SMTP as above                                                                 | The link is shown to the person inviting, who passes it on                |
| Notices (password changed, passkey added…) | In `/dev/mail`                                                                                            | SMTP as above                                                                 | Skipped quietly; the change itself still happens                          |
| Google, Microsoft, Apple, Facebook         | With `ACTIGEN_DEV_IDP=1` every button goes to a pretend provider page on this computer (made-up people)   | That provider's keys (see below)                                              | The button says "Not connected: Google sign-in" (etc.)                    |
| Passkeys                                   | Works when the app is opened by a name, e.g. `http://localhost:8090` (see below). Browsers refuse numbers | Nothing extra: `ACTIGEN_PUBLIC_ORIGIN` must be the https address people open  | -                                                                         |
| Single sign-on for an organisation (OIDC)  | Works against any OpenID Connect service an Admin sets up; there is no pretend one for the browser        | The organisation's issuer, client id and secret, set by its Admin in Settings | "Single sign-on is not set up for this address."                          |
| Two-step code (authenticator app)          | Works                                                                                                     | Nothing extra (`ACTIGEN_ADMIN_MFA` is on by default in production)            | -                                                                         |

## E-mail

- `ACTIGEN_SMTP_URL` — `smtp://user:password@host:587` (the client upgrades with STARTTLS whenever the server offers it) or `smtps://user:password@host:465` (TLS from the start). Characters `@ : /` inside the user or password are written `%40 %3A %2F`.
- `ACTIGEN_MAIL_FROM` — the sender address, e.g. `no-reply@example.org`. Use one your SMTP provider allows (SPF/DKIM set up on that domain).
- Both or neither: the server will not start with only one.
- The client is written on `node:net`/`node:tls` (no extra package): EHLO, STARTTLS, AUTH PLAIN or LOGIN, MAIL FROM, RCPT TO, DATA with dot-stuffing, a multipart/alternative message (plain text and simple HTML), 15-second time-outs. It refuses to send a password over an unencrypted connection to any machine other than this one.
- Neither set: in `local` and `test` runs every message is kept in the `mail_outbox` table and shown at `/dev/mail` (and `GET /api/dev/mail`). Both refuse in production and whenever SMTP is set. In production without SMTP, anything that must send mail says "E-mail is not set up."
- Message bodies (which carry one-use links) are never written to the server log. A failed send logs only "mail failed" and a short reason.

## Sign-up

`POST /api/auth/signup` takes name, e-mail, password, account type, organisation name, the accepted terms version and the news choice. It makes the person as **unconfirmed** (no workspace yet) and mails a one-use link (`/verify/<token>`, stored hashed, 24 hours). The answer is the same whether or not the address already has an account; an existing owner is mailed "someone tried to sign up with your address" instead. Opening the link confirms the address, makes the workspace, records the terms version, the time and the news choice, signs the person in and opens the first-run guide (`/welcome`). An unconfirmed person who signs in with the right password is told to confirm first and offered "Send the confirmation link again". Limits: 10 sign-ups per address of the caller per sign-in window, 3 mails per e-mail address per day (more get the same answer and no mail), 3 resends per address per hour. Sign-ups never confirmed are removed after 7 days. `POST /api/auth/signup-local` (instant, no mail) still exists for `local` only; the screens no longer use it.

## Passwords

Forgot password mails a one-hour, one-use link to `/reset/<token>`; the same answer is given for unknown addresses. A reset or a change ends every other sign-in and mails "your password was changed". The strength rules are `passwordProblem` in `server/src/passwords.ts`.

## Social sign-in

`ACTIGEN_GOOGLE_CLIENT_ID`/`_SECRET`, `ACTIGEN_MICROSOFT_CLIENT_ID`/`_SECRET`/`_TENANT`, `ACTIGEN_APPLE_CLIENT_ID`/`_TEAM_ID`/`_KEY_ID`/`_PRIVATE_KEY`, `ACTIGEN_FACEBOOK_APP_ID`/`_APP_SECRET` (and `ACTIGEN_FACEBOOK_EMAIL_TRUSTED`). Each provider sends people back to `<ACTIGEN_PUBLIC_ORIGIN>/api/auth/social/<provider>/callback`; register that address at the provider.

`ACTIGEN_DEV_IDP=1` switches on a pretend provider for all four buttons. The settings refuse it in production and on any address but this computer. It shows a page of made-up people (a new person, one who already has a sample account, one whose e-mail is not confirmed, an administrator who is refused) and then runs the real checking code (code with PKCE, signed ID token, nonce). New local setups (`npm run setup:local`) switch it on; for an older `.local/env`, add the line `ACTIGEN_DEV_IDP=1`. The browser run (`e2e/flow.ts`) switches it off so the "Not connected" notices are still checked.

## Passkeys

Settings → Passkeys adds one (the device makes a P-256 or RSA key; attestation is not checked, as for "none"), lists, renames and removes them; the last way to sign in cannot be removed. "Sign in with a passkey" on the sign-in page asks the device; the device must be unlocked (fingerprint, face or PIN), which counts as both steps, so no code is asked for. Challenges are one-use and last 5 minutes. The server checks the ceremony type, challenge, origin (`ACTIGEN_PUBLIC_ORIGIN`), the site hash, the presence and unlock flags, the signature and that the counter moves up. Browsers allow passkeys only on https or on `localhost`, never on a number address. In local mode the server accepts the page at `localhost` as well as `127.0.0.1` on the same port, so just open `http://localhost:8090` to try them.

## Account security (Settings)

Password, two-step code (turn it on), social logins, passkeys, where you are signed in (sign out one, or everywhere else), change e-mail (password re-check; the link goes to the new address, the old address is told, every sign-in ends when it is confirmed), download my data (the existing export, feature 151), and delete my account (password or passkey re-check; deleted after 7 days; signing in before then keeps it; the only Admin of a workspace that has other people must make someone else Admin first). Organisation and archives accounts get these under their settings board.

## Single sign-on (OpenID Connect)

An Admin of an organisation sets the issuer address, client id, client secret (sealed with `ACTIGEN_DATA_KEY`, never sent back) and the e-mail domain, in Settings (or Admin → People → Single sign-on). The return address to register at the organisation's service is `<ACTIGEN_PUBLIC_ORIGIN>/api/auth/sso/callback`. "Single sign-on for your organisation" asks the e-mail, finds the space by its domain, reads the service's discovery document, and runs the authorisation code flow with PKCE, a one-use state tied to the browser by a cookie, and a nonce. The ID token is checked with the service's published keys (RS256): issuer, audience, expiry, nonce. Only addresses in the set domain, and only people already in that space, can sign in this way (no accounts are made automatically). Addresses must be https; plain http is allowed only to this computer outside production. Tested in `server/test/sso.test.ts` against a small OpenID Connect provider (`server/test/testIdp.ts`).

## What stays Not connected until keys are given

E-mail in production (until SMTP is set), each social provider (until its keys are set), single sign-on for a space (until its Admin sets it up). Sending "On this day" on a weekly timer is not built; "Try sending now" uses the mail settings above.
