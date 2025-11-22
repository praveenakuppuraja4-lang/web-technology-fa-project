# Skincare Site (Simple)

This is a minimal example project that provides:
- A simple Express server (`server.js`) with MongoDB (Mongoose) user storage
- Static pages in `public/` including `login.html` and `index.html`
- A `/products` endpoint that returns recommendations by skin type

Quick start

1. Install dependencies

```bash
cd "path/to/your/project"
npm install
```

2. Run a local MongoDB instance (e.g., `mongod`). If you don't have one, install MongoDB Community or use Atlas.

3. Start the server

```bash
export MONGO_URI="mongodb://127.0.0.1:27017/skincare"
npm start
```

4. Open the site in your browser:
- `http://localhost:3000/login.html` to sign up or log in
- `http://localhost:3000/index.html` for the main product recommendations page

Mongo shell example commands

```js
use skincare
db.users.find().pretty()
// To remove the test DB
// use skincare
// db.dropDatabase()
```

Notes
- Passwords are hashed using bcrypt.

Products in DB and Admin

- Products are now stored in MongoDB. If the `products` collection is empty the server seeds it with example items (image URLs use `placehold.co` placeholders).
- There is a minimal admin page at `/admin.html` that allows a logged-in user to create products (POST `/api/products`). The admin page reads the JWT from `localStorage` and includes it in the request.
 - There is a minimal admin page at `/admin.html` that allows a logged-in user to create products (POST `/api/products`). The admin page reads the JWT from `localStorage` and includes it in the request.

Role-based admin notes

- The server supports a simple role approach: users have an `isAdmin` boolean. To mark certain emails as admin at signup, set the environment variable `ADMIN_EMAILS` to a comma-separated list of admin emails before starting the server. Example:

```bash
export ADMIN_EMAILS="admin@example.com,test@domain.com"
```

- Any user who signs up with an email listed in `ADMIN_EMAILS` will have `isAdmin=true`. The `POST /api/products` endpoint requires that the authenticated user is an admin; other authenticated users will receive `403`.

Promoting existing users

- If you already have users and want to promote one to admin, you can use the `POST /admin/promote` endpoint. It is protected by a server-side `ADMIN_SECRET`. Start the server with `ADMIN_SECRET` set, then call the endpoint with the same secret in the `x-admin-secret` header and a JSON body with the `email` to promote.

Example (set secret and restart server):

```bash
export ADMIN_SECRET="my-secret"
nohup node server.js > server.log 2>&1 &
```

Then promote a user:

```bash
curl -X POST http://localhost:3000/admin/promote -H "Content-Type: application/json" -H "x-admin-secret: my-secret" -d '{"email":"user@example.com"}'
```

The endpoint will set `isAdmin=true` for the user if found.

Social sign-in (placeholders)

- The UI now includes a "Sign in with Google" button and a "Continue as Demo" button on the login page. The Google button points to `/auth/google` which is a placeholder route on this demo server and returns 501. To enable real Google OAuth you must implement the OAuth flow (register credentials with Google, add redirect URIs, and implement the /auth/google and callback endpoints).
- The demo sign-in endpoint was removed for security. Implement real OAuth flows or create test users via the database for development.

Security note: this is a simple approach for development. For production, add a proper admin management flow (role assignment by existing admins), email verification, and stricter protections.
Authentication updates

