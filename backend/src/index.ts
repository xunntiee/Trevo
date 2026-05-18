import { env } from "./config/env";
import { app } from "./app";
import { startPublicOrderCleanupJob } from "./modules/public-order/public-order.cleanup";
const port = env.PORT;

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});

startPublicOrderCleanupJob();
