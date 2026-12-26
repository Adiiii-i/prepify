import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
} from "recharts";

const SkillRadarChart = ({ data }: { data: any[] }) => (
  <div className="w-full h-full flex items-center justify-center">
    <ResponsiveContainer width="100%" height="100%">
      <RadarChart cx="50%" cy="50%" outerRadius="68%" data={data}>
        <PolarGrid stroke="rgba(255,255,255,0.08)" />

        <PolarAngleAxis
          dataKey="skill"
          tick={{ fill: "#71717A", fontSize: 11, fontWeight: 500 }}
        />

        <PolarRadiusAxis
          angle={30}
          domain={[0, 100]}
          tick={false}
          axisLine={false}
        />

        <Radar
          name="Skill Level"
          dataKey="value"
          stroke="#60A5FA"
          strokeWidth={1.5}
          fill="#60A5FA"
          fillOpacity={0.18}
        />
      </RadarChart>
    </ResponsiveContainer>
  </div>
);

export default SkillRadarChart;
