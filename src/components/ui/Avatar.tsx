const TINTS = [
  "bg-[#d9f99d] text-[#1a3a05]",
  "bg-[#fde68a] text-[#4a3200]",
  "bg-[#bfdbfe] text-[#0b2a5b]",
  "bg-[#fbcfe8] text-[#5a0f36]",
  "bg-[#c7d2fe] text-[#1e1b5c]",
];

function initials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function tintFor(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return TINTS[h % TINTS.length];
}

export function Avatar({ name, size = "sm" }: { name: string; size?: "sm" | "md" }) {
  const dims = size === "md" ? "size-11 text-sm" : "size-7 text-[11px]";
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full font-semibold ${dims} ${tintFor(name)}`}>
      {initials(name)}
    </span>
  );
}
