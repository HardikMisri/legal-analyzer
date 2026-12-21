import { Results } from "../../components/results.tsx";
import { Analysis } from "../../lib/analysis/schema.ts";
import saved from "../../samples/employment-contract.result.json";

// A saved result for samples/employment-contract.pdf, so trying the sample uses no AI request.
export default function Sample() {
  return <Results result={Analysis.parse(saved)} />;
}
