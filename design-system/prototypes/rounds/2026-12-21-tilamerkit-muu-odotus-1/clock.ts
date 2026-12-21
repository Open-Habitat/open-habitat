// The page always opens at 10.05 today, so the sample wakes and ages read the
// same whenever it is opened. Imported before anything that reads the time.
const real = Date.now.bind(Date);
const start = new Date(real());
start.setHours(10, 5, 0, 0);
const shift = start.getTime() - real();
Date.now = () => real() + shift;

/** Today plus `days` at h.mm. */
export const at = (days: number, h: number, m: number) => {
  const d = new Date(Date.now());
  d.setDate(d.getDate() + days);
  d.setHours(h, m, 0, 0);
  return d.getTime();
};
