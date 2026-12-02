# Member 2 integration contract

Use the same XAMPP database configured for this application:
`food_rescue_db`. Do not create a second food database or duplicate the
`food_posts` table.

## Shared tables

### `restaurants`

| Column | Type/meaning |
| --- | --- |
| `id` | Unsigned auto-increment primary key |
| `restaurant_name` | Required restaurant name |
| `address` | Required pickup address |
| `contact` | Optional online contact information |
| `identity_hash` | Internal binary SHA-256 key for restaurant deduplication; do not modify |
| `created_at`, `updated_at` | Database-managed timestamps |

### `food_posts`

| Column | Type/meaning |
| --- | --- |
| `id` | Unsigned auto-increment primary key |
| `restaurant_id` | Foreign key to `restaurants.id` |
| `food_name` | Required name |
| `description` | Optional details |
| `quantity` | Positive decimal quantity |
| `quantity_unit` | `servings`, `kg`, `boxes`, or `items` |
| `pickup_deadline` | Required UTC datetime cutoff |
| `freshness_deadline` | Required UTC freshness cutoff |
| `pickup_instructions` | Optional collection instructions |
| `status` | `available`, `collected`, or `expired` |
| `created_at`, `updated_at` | Database-managed timestamps |
| `collected_at` | Set when status becomes collected |

The `restaurant_id` foreign key connects each food post to its restaurant.
Quantities are decimals with units; do not treat quantity as a count unless its
unit is `items` or `servings`.

## Available food API

`GET http://127.0.0.1:5000/api/food-posts` returns currently available food
posts. Each record includes restaurant name, address/contact, food name,
description, quantity/unit, pickup and freshness deadlines, instructions, and
status.

`GET /api/food-posts/:id` returns an individual post.
`GET /api/food-posts?status=all` returns all statuses for management views.
`PATCH /api/food-posts/:id/status` with `{ "status": "collected" }` records
collection. Only available posts may be collected; expired posts cannot be
reopened.

All deadlines are ISO-8601 datetimes with timezone information. Availability
ends at the earlier of `pickup_deadline` and `freshness_deadline`. The backend
expires overdue available posts; collected posts remain collected.

Member 2 can query the shared tables directly or call the API. Any future
allocation/shelter relationship should reference the existing `food_posts.id`
and must not change this module's food-post statuses or duplicate its records.
