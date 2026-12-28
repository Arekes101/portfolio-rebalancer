# Portfolio Rebalancer

[![CI](https://github.com/Arekes101/portfolio-rebalancer/actions/workflows/ci.yml/badge.svg)](https://github.com/Arekes101/portfolio-rebalancer/actions/workflows/ci.yml)

Tracks a portfolio of Indian stocks, US stocks and crypto against the split you want. It suggests what to increase or reduce, and can email you when a holding drifts more than 5 percentage points from its target. It never places trades.

## How it works

```mermaid
flowchart LR
    User --> CF[CloudFront + S3<br>React app]
    CF --> Cog[Cognito<br>sign-in]
    CF --> API[API Gateway] --> L[Lambda<br>Express API]
    L --> DB[(DynamoDB)]
    L --> M[Market data APIs]
    EB[EventBridge Scheduler<br>every hour] --> S[Lambda<br>scheduled check]
    S --> DB
    S --> M
    S --> SES[SES email]
```

1. Prices come from BharatStock (Indian stocks), Alpha Vantage (US stocks and USD/INR) and CoinGecko (crypto). Everything is converted to INR.
2. For each holding, `deviation = current share − target share`.
3. Above +5 points the suggestion is **Reduce**, below −5 it is **Increase**, and otherwise **Hold**.
4. The scheduled check runs hourly (India time) and emails portfolios whose chosen alert hour has come, if targets add up to 100% and something has drifted.

**Built with:** TypeScript, Express, React, Vite, AWS (Lambda, API Gateway, DynamoDB, Cognito, EventBridge, SES, S3, CloudFront), Terraform

## Sign-in and privacy

Cognito signs people in and gives the browser a signed token. The API checks that token on every request and takes the email address from it, so nobody can read or change another person's portfolio. Test emails and alerts only go to the owner's verified address.

## Run it locally

You need Node.js 22 and AWS credentials with access to the DynamoDB table. The sign-in values come from `terraform output`, so deploy once first.

1. Copy `backend/.env.example` to `backend/.env` and fill it in.
2. Copy `frontend/public/config.example.json` to `frontend/public/config.json` and fill it in.
3. Start both parts:

```bash
cd backend && npm install && npm run dev     # http://localhost:3000
cd frontend && npm install && npm run dev    # http://localhost:5173
```

## Test

```bash
cd backend && npm test && npm run typecheck
cd frontend && npm test && npm run lint
```

The tests use stand-ins for AWS and the price services, so they need no keys. CI also checks the Terraform files.

## Deploy

Create `terraform/terraform.tfvars`, which Git ignores:

```hcl
bharatstock_api_key   = "your_key"
alpha_vantage_api_key = "your_key"
alert_email           = "sender@example.com"
```

Build both parts, then apply:

```bash
cd backend && npm ci && npm run build
cd ../frontend && npm ci && npm run build
cd ../terraform && terraform init && terraform apply
```

Terraform packages the API, uploads the site and tells each part where to find the other. AWS then sends a confirmation link to `alert_email`; emails work once you open it.

## API

Every route needs an `Authorization: Bearer <Cognito ID token>` header. Each person has one portfolio, whose ID is `default`.

| Method | Path | Action |
| --- | --- | --- |
| POST | `/portfolio` | Create your portfolio, or return the existing one |
| GET | `/portfolio/:id` | Read it |
| PUT | `/portfolio/:id/holdings` | Save all holdings |
| POST | `/portfolio/:id/holdings` | Add or replace one holding |
| DELETE | `/portfolio/:id/holdings/:symbol?assetType=` | Remove one holding |
| POST | `/portfolio/:id/analyze` | Get suggestions |
| GET, PUT | `/portfolio/:id/settings` | Read or save alert settings |
| POST | `/portfolio/:id/settings/test-email` | Send yourself a test email |

## Known limitations

- The only supported crypto symbols are BTC, ETH and SOL.
- Free price services limit how many requests you can make, so a large portfolio may not get every price.
- New AWS accounts can only email verified addresses until Amazon lifts that restriction.
- Suggestions are informational and are not financial advice.

## License

[MIT](LICENSE)
