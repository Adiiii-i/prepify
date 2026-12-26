import React from "react";

interface Props {
  confidence: number;
  clarity: number;
  accuracy: number;
  speed: number;
  improvements: string[];
}

const MetricBar = ({ label, value }: { label: string; value: number }) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between text-[12px]">
      <span className="text-zinc-400">{label}</span>
      <span className="font-medium text-zinc-200 tabular-nums">{value}%</span>
    </div>
    <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
      <div
        className="h-full rounded-full bg-gradient-to-r from-[#3B82F6] to-[#60A5FA] transition-all duration-500"
        style={{ width: `${Math.min(100, Math.max(4, value))}%` }}
      />
    </div>
  </div>
);

const FeedbackScore: React.FC<Props> = ({
  confidence,
  clarity,
  accuracy,
  speed,
  improvements,
}) => {
  return (
    <div className="w-full space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
        <MetricBar label="Confidence" value={confidence} />
        <MetricBar label="Clarity" value={clarity} />
        <MetricBar label="Accuracy" value={accuracy} />
        <MetricBar label="Speed" value={speed} />
      </div>

      {improvements.length > 0 && (
        <div className="pt-4 border-t border-white/[0.06] space-y-1.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-500 mb-2">
            Next Steps
          </p>
          {improvements.map((item, i) => (
            <p key={i} className="text-[12.5px] text-zinc-400 flex items-center gap-2">
              <span className="h-1 w-1 rounded-full bg-[#60A5FA]/80 shrink-0" />
              {item}
            </p>
          ))}
        </div>
      )}
    </div>
  );
};

export default FeedbackScore;
