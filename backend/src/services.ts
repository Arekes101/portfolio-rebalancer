import { SendEmailCommand, SESClient } from "@aws-sdk/client-ses";
import { CognitoJwtVerifier } from "aws-jwt-verify";
import { createMarket } from "./market";
import { createStore } from "./store";
import type { SendEmail, Services, VerifyToken } from "./types";

function setting(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Set the environment variable ${name}`);
  }
  return value;
}

function createEmailSender(region: string, from: string): SendEmail {
  const client = new SESClient({ region });
  return async (to, subject, text) => {
    await client.send(
      new SendEmailCommand({
        Source: from,
        Destination: { ToAddresses: [to] },
        Message: { Subject: { Data: subject }, Body: { Text: { Data: text } } },
      }),
    );
  };
}

function createTokenVerifier(): VerifyToken {
  const verifier = CognitoJwtVerifier.create({
    userPoolId: setting("COGNITO_USER_POOL_ID"),
    clientId: setting("COGNITO_CLIENT_ID"),
    tokenUse: "id",
  });
  return async (token) => {
    const { email, email_verified: verified } = await verifier.verify(token);
    // Cognito lets people change their address, so an unverified one could belong to someone else.
    if (typeof email !== "string" || verified !== true) {
      throw new Error("The email address is not verified");
    }
    return email;
  };
}

/** Connects to the real services. Tests use stand-ins instead. */
export function createServices(): Services {
  const region = process.env.AWS_REGION ?? "ap-south-1";
  return {
    store: createStore(region, process.env.TABLE_NAME ?? "portfolio-rebalancer"),
    market: createMarket({
      bharatStock: setting("BHARATSTOCK_API_KEY"),
      alphaVantage: setting("ALPHA_VANTAGE_API_KEY"),
    }),
    sendEmail: createEmailSender(region, setting("ALERT_EMAIL")),
    verifyToken: createTokenVerifier(),
  };
}
