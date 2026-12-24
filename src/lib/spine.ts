type Tone = { paper: string; ink: string };

const BLACK: Tone = { paper: "#0A0A0A", ink: "#FFFFFF" };
const WHITE: Tone = { paper: "#F2F2F2", ink: "#0A0A0A" };
const DARK: Tone = { paper: "#2B2B2B", ink: "#FFFFFF" };
const LIGHT: Tone = { paper: "#A6A6A6", ink: "#0A0A0A" };
const RHYTHM = [BLACK, WHITE, BLACK, DARK, BLACK, LIGHT];

export const spineTone = (index: number) => RHYTHM[index % RHYTHM.length];
