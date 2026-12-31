const palette = [
  "#4CAF50", // green
  "#9C27B0", // purple
  "#2196F3", // blue
  "#FF5722", // deep orange
  "#009688", // teal
  "#F44336", // red
  "#FF9800", // orange
  "#3F51B5", // indigo
];

/** Returns a stable background color for an avatar based on the name string. */
export function avatarColor(name: string): string {
  if (!name) return palette[0];
  const code = name.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return palette[code % palette.length];
}
