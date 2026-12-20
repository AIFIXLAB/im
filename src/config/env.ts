export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  appEnv: (process.env.NEXT_PUBLIC_APP_ENV ?? "production") as "development" | "test" | "production",
};
export const isConfigured = () => Boolean(env.supabaseUrl && env.supabaseAnonKey);
export const isTestEnv = () => env.appEnv !== "production";
/** Demo (browser-only) mode is on when Supabase is not configured, or when forced with NEXT_PUBLIC_DEMO_MODE=true */
export const demoEnabled = () => !isConfigured() || process.env.NEXT_PUBLIC_DEMO_MODE === "true";
