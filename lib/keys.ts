// Made to be public: it only allows what the database's access rules allow. The secret key stays in the environment.
export const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_RRm5xv-UsGIakeMOfCrIiA_OMg8e7v9";

// Page scripts can't read the sign-in cookies, and online they only travel over HTTPS.
export const COOKIES = { httpOnly: true, secure: !!process.env.VERCEL };
