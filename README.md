# Portfolio Rebalancer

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

## Run it locally

You need Node.js 22 and AWS credentials with access to the DynamoDB table.

Create `backend/.env`:

```env
BHARATSTOCK_API_KEY=your_key
ALPHA_VANTAGE_API_KEY=your_key
ALERT_EMAIL=verified_sender@example.com
```

```bash
cd backend && npm install && npm run dev     # http://localhost:3000
cd frontend && npm install && npm run dev    # http://localhost:5173
```

The front end calls the deployed API by default. To use your local one, change `API_URL` in `frontend/src/App.jsx`.

## Deploy

Terraform needs the Lambda package and the built front end to exist first.

```powershell
cd backend
npm run build
Compress-Archive -Path dist,node_modules,package.json -DestinationPath ..\terraform\lambda.zip -Force
cd ..\frontend
npm run build
cd ..\terraform
terraform init
terraform apply
```

Provide `bharatstock_api_key`, `alpha_vantage_api_key` and `alert_email` in `terraform/terraform.tfvars`, which Git ignores.

If you rebuild the infrastructure from scratch, update these to the new values, then build and deploy again:

- API URL in `frontend/src/App.jsx`
- Cognito user pool and client IDs in `frontend/src/cognito.js`
- CloudFront URL in the CORS list in `backend/src/app.ts`

## API

| Method | Path | Action |
| --- | --- | --- |
| POST | `/portfolio` | Create a portfolio |
| GET | `/portfolio/:id` | Read a portfolio |
| POST, PUT | `/portfolio/:id/holdings` | Add a holding, or save all holdings |
| DELETE | `/portfolio/:id/holdings/:symbol` | Remove a holding |
| POST | `/portfolio/:id/analyze` | Get suggestions |
| GET, PUT | `/portfolio/:id/settings` | Read or save alert settings |
| POST | `/portfolio/:id/settings/test-email` | Send a test email |

## Limitations

There are no automated tests yet. Suggestions are informational and are not financial advice.
