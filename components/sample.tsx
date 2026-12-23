"use client";

import { SAMPLE } from "../lib/sample.ts";
import { Results } from "./results.tsx";

const FILE = new URL("../samples/employment-contract.pdf", import.meta.url).href;

export const Sample = () => <Results result={SAMPLE} file={FILE} name="employment-contract.pdf" />;
