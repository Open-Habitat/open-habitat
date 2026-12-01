// The review state page.tsx reads: which direction is shown and the toast.
// page.tsx stands in for app/ServerAccessSettings inside production's
// settings frame, so it cannot take the direction as a prop.
let direction = 0;
let toastSink: (text: string) => void = () => {};
export const setDirection = (d: number) => { direction = d; };
export const getDirection = () => direction;
export const setToastSink = (f: (text: string) => void) => { toastSink = f; };
export const toast = (text: string) => toastSink(text);
