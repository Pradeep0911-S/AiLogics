import express, { Response } from "express";
import swaggerUi from "swagger-ui-express";
import routes from "./routes";
import { HTTP_STATUS } from "./constants/httpStatus.constant";
import { globalErrorHandler, notFound } from "./handlers/errorHandler";
import type { RawBodyRequest } from "./types/custom/request.type";
import { swaggerSpec } from "./swagger/swagger";
import type { Request } from "express";

export const app = express();

app.use(
  express.json({
    verify: (req, _res, buf) => {
      const request = req as Request;
      (request as RawBodyRequest).rawBody = buf;
      // if (request.originalUrl === "/api/zoom/webhook") {
      //   (request as RawBodyRequest).rawBody = buf;
      // }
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