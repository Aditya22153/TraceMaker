/** A sample page. Every third word gap carries one bit: right nudge for 1, left for 0. */
const TEXT = [
  "Unit 3 covers the motion of rigid bodies about a fixed axis",
  "and the way torque changes angular momentum over time. Read each",
  "worked example before you attempt the practice set that follows it.",
  "A disc rolling without slipping has both linear and rotational energy,",
  "so the total depends on its mass, radius and speed together.",
  "Check your units at every step and keep three significant figures.",
  "When the net external torque is zero the angular momentum stays",
  "constant, which explains why a skater spins faster with arms drawn in.",
];

export default function PaperPage({ bits, lit = false }: { bits: number[]; lit?: boolean }) {
  let slot = 0;
  return (
    <div className={`flex h-full flex-col justify-between gap-6 p-4 sm:p-6 ${lit ? "bg-[#131209] text-[#666666]" : "bg-[#f4f1e6] text-[#272727]"}`}>
      <p className="title-4">Physics notes, sample page</p>
      <div className="space-y-2">
        {TEXT.map((line, li) => (
          <p key={li} className="caption-5 flex flex-wrap gap-x-1 sm:justify-between">
            {line.split(" ").map((word, wi) => {
              const carrier = wi % 3 === 1;
              const bit = carrier ? bits[slot++ % bits.length] : 0;
              return (
                <span
                  key={wi}
                  className={`transition-transform duration-500 ${lit && carrier ? "text-[#d4ff4f]" : ""}`}
                  style={lit && carrier ? { transform: `translateX(${bit ? 2 : -2}px)` } : undefined}
                >
                  {word}
                </span>
              );
            })}
          </p>
        ))}
      </div>
      <p className="caption-5 opacity-60">Licensed copy. Please do not share.</p>
    </div>
  );
}
