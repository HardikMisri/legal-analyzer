"use client";

import type { Analysis } from "../lib/analysis/schema.ts";
import { Results } from "./results.tsx";

const FILE = new URL("../samples/employment-contract.pdf", import.meta.url).href;

export const Sample = ({ result }: { result: Analysis }) => <Results result={result} file={FILE} name="employment-contract.pdf" />;
