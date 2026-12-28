import { createApp } from "./app";
import { createServices } from "./services";

const port = Number(process.env.PORT ?? 3000);

createApp(createServices(), ["http://localhost:5173"]).listen(port, () => {
  console.log(`API running on http://localhost:${port}`);
});
