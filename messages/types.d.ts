import type en from "./en.json";

// Makes a misspelt or missing text key a build error.
declare module "next-intl" {
  interface AppConfig { Locale: "en" | "hi"; Messages: typeof en }
}
