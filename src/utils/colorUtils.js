export function rgbFromHex(hex) {
  const match = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return match
    ? match.slice(1).map((value) => parseInt(value, 16))
    : [255, 255, 255];
}

export function hexFromRgb(red, green, blue) {
  return `#${[red, green, blue]
    .map((value) =>
      Math.max(0, Math.min(255, Math.round(Number(value) || 0)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}
