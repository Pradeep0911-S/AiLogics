import express, { Request, Response } from "express";
import routes from "./routes";
import { HTTP_STATUS } from "./constants/httpStatus.constant";
import { globalErrorHandler, notFound } from "./handler/errorHandler";


export const app = express();

app.use(
  express.json({
    verify: (req, _res, buf) => {
      (req as Request & { rawBody?: Buffer }).rawBody = Buffer.from(buf);
    },
  })
);

app.get("/healthcheckz",(req: Request,res : Response)=>{
    res.status(HTTP_STATUS.OK).json({message : "ok"})
})

app.use("/api",routes);

app.use(notFound);

app.use(globalErrorHandler);