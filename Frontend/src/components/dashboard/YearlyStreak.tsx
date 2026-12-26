interface StreakData {
  date: string;
  count: number;
  weekday: number;
  week: number;
  month: string;
}

const getColor = (count: number) => {
  if (count === 0) return "rgba(255,255,255,0.045)";
  if (count === 1) return "rgba(96,165,250,0.32)";
  if (count === 2) return "rgba(96,165,250,0.58)";
  if (count === 3) return "#3B82F6";
  return "#60A5FA";
};

const YearlyStreak = ({ data }: { data: StreakData[] }) => {
  const totalSubmissions = data.reduce((a, b) => a + b.count, 0);
  const activeDays = data.filter((d) => d.count > 0).length;

  let streak = 0;
  let maxStreak = 0;
  data.forEach((d) => {
    if (d.count > 0) {
      streak++;
      maxStreak = Math.max(maxStreak, streak);
    } else {
      streak = 0;
    }
  });

  const weeks = data.reduce((acc: any, day) => {
    acc[day.week] = acc[day.week] || [];
    acc[day.week].push(day);
    return acc;
  }, {});

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 text-[12px] text-zinc-500">
        <span>{totalSubmissions} activities in the last year</span>
        <div className="flex gap-5">
          <span>
            Active <span className="text-zinc-200 font-medium tabular-nums ml-1">{activeDays}d</span>
          </span>
          <span>
            Best Streak <span className="text-zinc-200 font-medium tabular-nums ml-1">{maxStreak}d</span>
          </span>
        </div>
      </div>

      <div className="flex overflow-x-auto custom-scrollbar pb-2">
        {Object.keys(weeks).map((weekIndex) => (
          <div key={weekIndex} className="flex flex-col mr-[3px] gap-[3px]">
            {weeks[weekIndex].map((day: StreakData) => (
              <div
                key={day.date}
                title={`${day.date} — ${day.count} tasks`}
                className="w-[10px] h-[10px] rounded-[2px] transition-premium hover:ring-1 hover:ring-[#60A5FA]"
                style={{ backgroundColor: getColor(day.count) }}
              />
            ))}
          </div>
        ))}
      </div>

      <div className="flex mt-1.5 text-zinc-600 text-[10px] relative h-3.5">
        {Object.keys(weeks).map((weekIndex) => {
          const wIdx = parseInt(weekIndex);
          const firstDay = weeks[weekIndex][0];
          const prevWeek = weeks[wIdx - 1];
          const nextWeek = weeks[wIdx + 1];
          const isNewMonth =
            (!prevWeek || prevWeek[0].month !== firstDay.month) &&
            !(wIdx === 0 && nextWeek && nextWeek[0].month !== firstDay.month);
          return (
            <div key={weekIndex} className="w-[10px] mr-[3px] relative">
              {isNewMonth && (
                <span className="absolute left-0 top-0 whitespace-nowrap">
                  {firstDay.month}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default YearlyStreak;
