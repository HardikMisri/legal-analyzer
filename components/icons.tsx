const icon = (...paths: string[]) => () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">{paths.map((d) => <path key={d} d={d} />)}</svg>
);

// Shapes from Lucide (ISC licence), the icon set shadcn/ui uses.
export const Scales = icon("m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z", "m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z", "M7 21h10M12 3v18M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2");
export const Chevron = icon("m6 9 6 6 6-6");
