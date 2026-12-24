import ArrowRevealButton from "../ArrowRevealButton";

/** The single primary action, identical wherever it appears. */
export default function LaunchButton() {
  return (
    <ArrowRevealButton
      label="Launch dashboard"
      link="/dashboard"
      newTab={false}
      padding="8px 16px 8px 8px"
      gap={12}
      rounded={100}
      colors={{ fill: "#d4ff4f", textColor: "#131209" }}
      border={{ borderWidth: 0 }}
      font={{ fontSize: 16, lineHeight: "24px", fontWeight: 600, fontFamily: "var(--font-geist-sans)" }}
      icon={{ side: "right", type: "icon", icon: "arrow", size: 16, padding: 8, rounded: 100, background: "#131209", color: "#d4ff4f", restAngle: 0, hoverAngle: -45 }}
    />
  );
}
