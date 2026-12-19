# Audit and release checklist

The original main snapshot d120fd2 contained a Java 21 Spring Boot 3.5.4 service with JPA entities, lookup repositories, JWT support, favorites and springdoc 2.8.9. Frontend had no React package. The planning documents were empty. No resume was supplied for comparison. IDE files are excluded from this branch.

The original database password and JWT key were committed. Treat previous values as compromised. Rotate the database password wherever it was used, generate a fresh signing key and invalidate old sessions. Removing the properties from the current version does not erase Git history.

## Deployment

Deploy the root Dockerfile as one web service. It builds React, embeds the output in Spring and runs as a non-root user. This avoids cross-origin authentication. Vercel is optional for the separate static demo. Use the free tier only after confirming its limits and account eligibility. Configure /health and the provider PORT. On Neon use a fresh database and supply DB_URL in JDBC format with SSL required, DB_USER and DB_PASSWORD through the hosting secret manager. Never put secrets in VITE variables. Set JWT_SECRET independently. Verify account creation, sign-in, access denial, a stock change and order retrieval after restart.

This is a demonstration build. Hibernate schema updates and startup scripts are suitable for a clean demo database. Before production, introduce reviewed versioned migrations and backups, disable public API docs if appropriate, patch dependencies, add rate limiting and monitoring, test concurrent purchases and verify product photo rights. There is no payment processor, email delivery or fulfillment integration. The hero image comes from https://images.unsplash.com/photo-1523170335258-f5ed11844a49.
