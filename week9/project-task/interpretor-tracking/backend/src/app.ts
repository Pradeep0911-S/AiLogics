import express, { type Request, type Response } from "express";
import swaggerUi from "swagger-ui-express";

import routes from "./routes";
import { HTTP_STATUS } from "./constants/httpStatus.constant";
import { globalErrorHandler, notFound } from "./handler/errorHandler";
import type { RawBodyRequest } from "./types/custom/request.type";
import { swaggerSpec } from "./swagger/swagger";

export const app = express();

app.use(
  express.json({
    verify: (req, _res, buf) => {
      const request = req as RawBodyRequest;

      if (
        request.originalUrl.startsWith("/api/zoom/webhook") ||
        request.originalUrl.startsWith("/api/webex/webhook")
      ) {
        request.rawBody = Buffer.from(buf);
      }
    },
  })
);

app.get("/healthcheckz", (_req: Request, res: Response) => {
  res.status(HTTP_STATUS.OK).json({ message: "ok" });
});

app.get("/api-docs.json", (_req: Request, res: Response) => {
  res.json(swaggerSpec);
});

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use("/api", routes);

app.use(notFound);

app.use(globalErrorHandler);