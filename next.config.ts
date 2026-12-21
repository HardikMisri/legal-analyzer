import type { NextConfig } from "next";

const config: NextConfig = {
  serverExternalPackages: ["@napi-rs/canvas", "mammoth", "unpdf"],
};

export default config;
