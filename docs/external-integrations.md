# External Integrations

Trevo is the ERP/API platform. External storefronts and partner apps are
separate deployments that connect to Trevo through org-scoped API keys.

## Boundary

Trevo owns:

- organization, members, products, stock, orders, payments, and API keys
- `https://app.example.com`
- `https://api.example.com`
- `/api/public/*` for public org-slug flows
- `/api/external/*` for API-key integrations

External apps own:

- their own domain, hosting, UI, SEO, and checkout experience
- their own server-side env file
- their own `TREVO_API_KEY`
- any app-specific Caddy/reverse-proxy routing

Do not add one `LANDING_*` block per storefront to Trevo `.env.production`.
That makes Trevo depend on every external app and does not scale.

## Correct Runtime Flow

```text
Browser
  -> External app UI
  -> External app backend
  -> Trevo /api/external/* with x-api-key
  -> Trevo organization resolved from the API key
```

The browser must not receive the API key. If an app is frontend-only, use
Trevo public endpoints by org slug or add a small backend/proxy before using
`/api/external/*`.

## Required Env For An External App Backend

```env
TREVO_API_BASE_URL=https://api.example.com
TREVO_FRONTEND_BASE_URL=https://app.example.com
TREVO_ORG_SLUG=your-org-slug
TREVO_API_KEY=trv_xxx
TREVO_API_ORIGIN=https://storefront.example.com
```

`TREVO_API_KEY` is generated inside Trevo:

1. Login to Trevo as owner.
2. Open system settings for the target organization.
3. Create an API key.
4. Set an allowed origin such as `https://storefront.example.com`.
5. Copy the raw key once and store it in the external app backend env.

## Example Calls

```bash
curl https://api.example.com/api/external/products \
  -H "x-api-key: trv_xxx" \
  -H "Origin: https://storefront.example.com"
```

```bash
curl -X POST https://api.example.com/api/external/orders \
  -H "Content-Type: application/json" \
  -H "x-api-key: trv_xxx" \
  -H "Origin: https://storefront.example.com" \
  -d '{
    "recipientName": "Nguyen Van A",
    "recipientPhone": "0986123456",
    "recipientAddress": "Ha Noi",
    "paymentMethod": "bank_transfer",
    "items": [
      { "productId": "product-id", "quantity": 1 }
    ]
  }'
```

## Same VPS Deployment

It is fine to host Trevo and external apps on the same Azure VM, but keep their
deployments separate:

- Trevo compose runs `postgres`, `redis`, `backend`, `frontend`, and `caddy`.
- Each external app has its own compose/env file.
- Reverse-proxy routing for external app domains should live in an edge proxy
  config or an external Caddy include, not in Trevo backend env.

For a quick demo, colocating everything can work, but it should be treated as
temporary deployment glue rather than Trevo architecture.

### Shared Edge Network Pattern

Trevo ships an optional Caddy include directory:

- `deploy/external/*.caddy`

And its `caddy` service joins an external Docker network:

- `trevo-edge`

An external app can join the same network and be reverse-proxied without being
added to Trevo `.env.production` or `docker-compose.prod.yml`.
