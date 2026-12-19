# API and interview guide

Use /v3/api-docs for the generated OpenAPI contract. Import that URL into Postman. Send JSON and use the login response token as a Bearer credential.

| Method | Route | Purpose |
|---|---|---|
| POST | /api/v1/auth/register | name, email, password. Always creates USER |
| POST | /api/v1/auth/login | email and password. Returns a one-hour JWT |
| GET | /health | PostgreSQL probe |
| GET | /api/store/products | Active catalog with prices, histories and stock |
| GET | /api/store/me | Profile, saved items, quantities and order snapshots |
| PUT | /api/store/me/{id} | Replace quantity (0–20) and saved flag for a listing |
| POST | /api/store/orders | Submit a map from listing IDs to expected quantities |
| GET | /api/store/admin/orders | All orders |
| PUT | /api/store/admin/orders/{id} | Advance one status |
| POST | /api/store/admin/products | Add a listing |
| PUT / DELETE | /api/store/admin/products/{id} | Update or retire a listing |

## Questions to rehearse

**How is order ownership enforced?** The service resolves the user from the signed principal. The purchase query filters by that database ID. Customers cannot choose a customer ID in the checkout payload.

**What happens if two shoppers want the last watch?** Checkout locks the customer row and reads listing rows in ID order with FOR UPDATE. A conditional stock decrement must succeed for each line. The transaction rolls back on failure. Prices come from PostgreSQL. Existing orders keep a JSON snapshot of names, prices and quantities.

**Why are there two catalogs?** The original normalized JPA watch model requires a full set of material and specification records. The storefront uses curated listings with their own inventory instead of inventing unknown values. Legacy favorites and watches are separate from storefront selections. A future migration should reconcile both using verified manufacturer references.

**Where does authorization live?** Spring Security restricts store management and legacy catalog writes to ADMIN. BCrypt hashes passwords. The browser holds the JWT in session storage. Role changes can take up to one hour to invalidate old claims. Use a restrictive content security policy and short token lifetimes before handling sensitive traffic.
