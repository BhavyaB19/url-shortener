import { env, isProduction } from "./env.js";
import pino from "pino";


export const logger = pino({
  level: env.LOG_LEVEL ?? (isProduction ? "info" : "debug"),
  formatters: {
    level: (label) => ({ level: label.toUpperCase() }),
  },
  transport: isProduction
    ? undefined
    : {
        target: "pino-pretty",
        options: {
          colorize: true,
          singleLine: false,
        },
      },
});