import serverlessExpress from "@vendia/serverless-express";
import { sendAlerts } from "./alerts";
import { createApp } from "./app";
import { createServices } from "./services";

const services = createServices();

export const handler = serverlessExpress({
  app: createApp(services, (process.env.ALLOWED_ORIGINS ?? "").split(",")),
});

export const scheduledHandler = () => sendAlerts(services);
