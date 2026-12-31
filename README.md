# AltTab Support Desk

A help desk for [AltTab Technologies](https://alttabtech.com) customers. Customers send a ticket without making an account, then use a private link to follow the conversation and reply.

<img src="images/support-example.png" alt="A support ticket showing a conversation between a customer and AltTab Support" width="600">

## Features

- **Support form** with the product list loaded from the database
- **Private ticket page** where customers read replies and answer back
- **Admin API** to log in, list and view tickets, reply, and add internal notes customers never see
- **Automatic status:** a support reply marks a ticket as waiting, and a customer reply reopens it
- **Light and dark themes** that follow the visitor's system setting

## Tech stack

| Part | Tools |
|---|---|
| Front end | React, TypeScript, React Router, Vite |
| API | Node.js, Express, TypeScript, Zod |
| Database | PostgreSQL with hand-written SQL migrations |
| Testing | Vitest, Supertest |
| Development | Docker Compose, npm workspaces |

## Security choices

- **Private links use 192-bit random tokens,** so ticket addresses can't be guessed.
- **Admin passwords are hashed with argon2.** Login gives the same answer for a wrong password and an unknown email, so it doesn't reveal which accounts exist.
- **Sessions use httpOnly, SameSite cookies.** Only a hash of each session token is stored, and logging out deletes it.
- **The server validates all input with Zod,** and every query is parameterized to prevent SQL injection.
- **Login, ticket and reply routes are rate limited.**

## Run it locally

You need [Node.js 24](https://nodejs.org) and [Docker](https://www.docker.com).

1. Install the packages:

   ```
   npm install
   ```

2. Copy `.env.example` to `.env` and change the password in all three places.

3. Start the database, create the test database, and run the migrations:

   ```
   docker compose up -d --wait
   docker compose exec db psql -U alttab -d alttab_support -c "CREATE DATABASE alttab_support_test;"
   npm run migrate
   ```

4. Create an admin account:

   ```
   npm run create-admin
   ```

5. Start the API and the website in separate terminals:

   ```
   npm run dev
   npm run dev:web
   ```

Then open http://localhost:5173.

## Tests

```
npm test
npm run typecheck
```

The tests run against a separate database and refuse to start unless its name ends in `_test`.

## What's next

- Admin dashboard in React
- Email notifications for replies
- Automated checks with GitHub Actions
- Deployment