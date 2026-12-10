const colors = [
  ["#9ac5ff", "#4f86f7"],
  ["#b9ed91", "#65b947"],
  ["#ffcd9a", "#f16f1b"],
  ["#d3bdff", "#9770dc"],
  ["#9ae1dd", "#40a6a5"],
];

export function barFill(prefix: string, index: number) {
  return `url(#${prefix}-${index % colors.length})`;
}

export function BarPalette({ prefix }: { prefix: string }) {
  return (
    <defs>
      {colors.map(([light, dark], index) => (
        <linearGradient key={index} id={`${prefix}-${index}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={light} />
          <stop offset="100%" stopColor={dark} />
        </linearGradient>
      ))}
    </defs>
  );
}
