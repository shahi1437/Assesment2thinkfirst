# Food Left at Closing Time

Food Left at Closing Time is a React/Vite and Express application for
restaurants to post surplus food and for people to find and collect it. Pickup
addresses, instructions, and status updates support coordination online without
requiring phone calls.

## Technology

- React 18 and Vite
- Node.js 20+ and Express
- MySQL2 connection pool
- XAMPP MySQL/MariaDB

The local XAMPP server detected during setup reports MariaDB 10.1.37, which is
the MySQL-compatible database bundled with this XAMPP installation.

## XAMPP and database setup

1. Install XAMPP if it is not already installed.
2. Open XAMPP Control Panel and click **Start** beside **MySQL**. Keep the
   configured port at `3306`, or set `DB_PORT` in `server/.env` to the port
   shown by XAMPP. If MySQL does not start, check `C:\xampp\mysql\bin\my.ini`
   for its configured port and inspect the process listening on the default:

   ```powershell
   Get-NetTCPConnection -LocalPort 3306 -State Listen |
     Select-Object LocalAddress, LocalPort, OwningProcess
   Get-Process -Id <OwningProcess>
   ```

   Do not stop or remove another database process or delete the XAMPP data
   directory. Resolve the port configuration with the process owner, or use
   the actual XAMPP port in `.env`.
3. Copy the environment template if needed:

   ```powershell
   Copy-Item server\.env.example server\.env
   ```

4. Set `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` to match
   the local XAMPP configuration. Do not copy real credentials into source
   control. `server/.env` is ignored by Git.
5. Install dependencies and apply the schema:

   ```powershell
   npm install
   npm run migrate
   ```

`npm run migrate` connects to the MySQL server, creates `food_rescue_db` only if
it does not exist, then applies the idempotent table migration. It does not
drop, truncate, or reset an existing database. The executable schema files are
`server/migrations/000_create_database.sql` and
`server/migrations/001_initial_schema.sql`. To create the default database
manually, run:

```cmd
cd /d "C:\path\to\Food Left at Closing Time"
C:\xampp\mysql\bin\mysql.exe --host=127.0.0.1 --port=3306 --user=root < "server\migrations\000_create_database.sql"
```

In the current development environment, XAMPP MySQL is running on
`127.0.0.1:3306`, the actual local root login was verified, and the database
was created with the migration command. The local `.env` reflects the verified
configuration; update it if the XAMPP password changes.

## Run the application

From the project root:

```powershell
npm run dev
```

The API is at `http://127.0.0.1:5000` and the Vite frontend is at
`http://localhost:5173`. The server starts the deadline-expiry scheduler and
checks the database connection at startup.

For production frontend output:

```powershell
npm run build
```

## Database model

The shared `food_rescue_db` database contains:

- `restaurants`: `id`, `restaurant_name`, `address`, optional `contact`,
  an internal unique `identity_hash`, `created_at`, and `updated_at`. The
  SHA-256 identity hash deduplicates normalized restaurant name/address pairs
  while remaining compatible with the local MariaDB index-size limit.
- `food_posts`: `id`, `restaurant_id`, `food_name`, optional `description`,
  positive `quantity`, `quantity_unit`, `pickup_deadline`,
  `freshness_deadline`, optional `pickup_instructions`, `status`,
  `created_at`, `updated_at`, and `collected_at`.

The foreign key links each food post to one restaurant. Quantity is a decimal
and uses one of `servings`, `kg`, `boxes`, or `items`. The API validates a
positive quantity; restaurant contact is optional, so collection does not
depend on a phone number.

## API

All endpoints are prefixed with `/api`.

| Method | Path | Behavior |
| --- | --- | --- |
| GET | `/health` | Checks API and MySQL connectivity. |
| POST | `/food-posts` | Creates a post and returns `201`. |
| GET | `/food-posts` | Lists available posts by default. |
| GET | `/food-posts?status=all` | Lists posts including collected and expired. |
| GET | `/food-posts/:id` | Retrieves one post or `404`. |
| PATCH | `/food-posts/:id/status` | Marks an available post as collected. |

Example create request:

```json
{
  "restaurantName": "Green Kitchen",
  "address": "12 Market Street",
  "contact": "owner@example.com",
  "foodName": "Vegetable curry",
  "description": "Prepared today",
  "quantity": 4,
  "quantityUnit": "servings",
  "pickupDeadline": "2026-12-02T18:00:00.000Z",
  "freshnessDeadline": "2026-12-02T20:00:00.000Z",
  "pickupInstructions": "Ask for the sealed collection bag at the counter"
}
```

Example status request:

```json
{ "status": "collected" }
```

Statuses are `available`, `collected`, and `expired`. Only available food can
be marked collected; collected food is never changed to expired.

## Deadline expiry

The API marks available posts expired when the earlier of pickup and freshness
deadlines passes. A scheduled server-side job runs once a minute, and overdue
posts are also expired before list, detail, and collection operations. Expired
posts are excluded from the default available listing. The server must remain
running for scheduled expiry; an overdue post is also reconciled on the next
API operation or server startup.

## Member 1 requirements

- FR-01/02/03: Create validated food posts with name, quantity/unit, pickup and
  freshness deadlines.
- FR-04: Browse available posts and view their details.
- FR-12: Mark available posts collected.
- FR-13: Expire posts on schedule and enforce expiry in API operations.
- FR-15: Share pickup address/instructions and collection status in the app;
  contact information is optional.
- FR-16: Keep the posting form short, prefill deadlines, and remember restaurant
  details in the browser for repeat posts.

## Member 2 integration

Member 2 should use this same database and the existing `food_posts` table;
do not create a second food database/table. The schema, API response contract,
status values, quantity units, and deadline rules are documented in
[`docs/member-2-integration.md`](./docs/member-2-integration.md). Shelter
Management, Smart Allocation, and Reliability behavior are not implemented in
this module.

## Testing

With XAMPP MySQL running and migrations applied:

```powershell
npm test
npm run build
Get-ChildItem server\src -Filter *.js | ForEach-Object { node --check $_.FullName }
git diff --check
```

The integration test writes uniquely named test rows and removes only those
rows afterward. It verifies MySQL connectivity, persistence, API validation,
listing/detail retrieval, collection status, scheduled expiry, and preservation
of collected posts.
