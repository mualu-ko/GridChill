import { STEPS_PER_HOUR } from "@/lib/sim";
export const fmt = (n: number, d = 0) => n.toLocaleString("en-KE", { maximumFractionDigits: d, minimumFractionDigits: d });
export const stepLabel = (i: number) => {
  const h = Math.floor(i / STEPS_PER_HOUR);
  const m = (i % STEPS_PER_HOUR) * (60 / STEPS_PER_HOUR);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};
