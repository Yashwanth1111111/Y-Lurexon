# Y-Lurexon

[Live full-stack shop](https://y-lurexon.onrender.com/) · [Swagger UI](https://y-lurexon.onrender.com/swagger-ui/index.html) · [Guest-only demo](https://y-lurexon-archive.coralpika262144.chatgpt.site/) · [Catalog and photo sources](Documentation/Catalog.md)

A portfolio project by [Yashwanth1111111](https://github.com/Yashwanth1111111). Explore 36 watches across six categories, read their histories, filter by brand and price, save favourites and place a simulated order. Prices are examples in INR. Historical dates mark milestones in a watch family or brand.

## Two ways to run

The public React demo uses the browser for guest wishlists, bags and orders. Try searching for SSC911, opening its history, adding it to your bag and checking out. No payment or delivery takes place.

The free Render instance may need time to wake up after inactivity. Render currently tracks the feature/ylurexon-store branch. Switch the deployment branch after merging. Neon hosts the PostgreSQL database.

The full application serves the same React build from Spring Boot. Sign in **before** adding products for database persistence. Guest data stays separate. Registered users have an account order history. Administrators can create, edit and retire listings, assign categories, change stock and advance orders from Placed to Shipped to Delivered.

### Local stack

Use Docker Compose v2 with a Linux container engine. Run these commands once in a fresh checkout. Keep the generated environment file private and retain it across restarts.

```sh
umask 077
printf 'DB_PASSWORD=%s\nJWT_SECRET=%s\n' "$(openssl rand -hex 32)" "$(openssl rand -hex 48)" > .env
docker compose up --build
```

Open http://localhost:8080 and check /health or /swagger-ui/index.html. To promote an account you control, register it via the account icon, then connect with the command below. Verify the email and ID before updating the role. Sign out and back in to receive the new role.

```sh
docker compose exec db psql -U postgres -d lurexon
```
```sql
SELECT id,email,role FROM users;
-- Replace the parameter with the verified numeric ID.
UPDATE users SET role='ADMIN' WHERE id = :verified_id;
```

### Development and testing

Use Java **JDK 21**, Node 22, npm and a fresh PostgreSQL 16 test database. Export DB_URL (JDBC PostgreSQL URL), DB_USER, DB_PASSWORD and JWT_SECRET (48 random bytes encoded as hex). Use a dedicated database because startup creates tables and seeds the catalog. PORT defaults to 8080.

```sh
cd Frontend
npm ci
VITE_DEMO=true npm run dev
# For the integrated build, stop Vite and run
npm run build
cd ../Backend/backend
mkdir -p target/classes/static
cp -R ../../Frontend/dist/. target/classes/static/
sh mvnw package
java -jar target/backend-0.0.1-SNAPSHOT.jar
```

Run `sh mvnw test` inside Backend/backend. The transactional integration suite assumes the original seeded prices, stock and identifiers. The standalone storefront uses Frontend/public/watches.json. The corresponding database snapshot is in src/main/resources/data.sql and loads only on an empty listings table. Changes in either source must be reconciled manually.

## Architecture

```mermaid
flowchart LR
 React -->|same origin JSON| Spring[Spring MVC + Security]
 Spring --> Auth[AuthService + JPA]
 Spring --> Store[StoreService + JDBC]
 Auth --> PostgreSQL
 Store --> PostgreSQL
```

```mermaid
erDiagram
 USERS ||--o{ SELECTIONS : owns
 LISTINGS ||--o{ SELECTIONS : contains
 USERS ||--o{ PURCHASES : places
 USERS ||--o{ FAVORITES : legacy
 WATCHES ||--o{ FAVORITES : legacy
```

[API and design notes](Documentation/API.md) · [Audit and deployment](Documentation/Deployment.md)
