// Everything that can go wrong, and what the visitor can do next. The words are in messages/*.json under "problems".
export const PROBLEMS = {
  busy: "retry",
  "images-down": "choose",
  "daily-limit": "sample",
  "guest-limit": "signin",
  "too-large": "choose",
  "wrong-type": "choose",
  password: "choose",
  unreadable: "choose",
  "long-scan": "choose",
  failed: "retry",
} as const;

export type ProblemCode = keyof typeof PROBLEMS;

export class Problem extends Error {
  code: ProblemCode;
  constructor(code: ProblemCode, detail = "") {
    super(`${code} ${detail}`.trim());
    this.code = code;
  }
}
