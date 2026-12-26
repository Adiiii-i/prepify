import dayjs from "dayjs";

export const generateYearlyStreakData = (activityCounts: Record<string, number> = {}) => {
  const today = dayjs();
  const startDay = today.subtract(364, "day");
  
  const days = [];

  for (let i = 0; i < 365; i++) {
    const date = startDay.add(i, "day");
    const dateStr = date.format("YYYY-MM-DD");

    days.push({
      date: dateStr,
      count: activityCounts[dateStr] || 0,
      weekday: date.day(),
      week: Math.floor((i + startDay.day()) / 7),
      month: date.format("MMM"),
    });
  }

  return days;
};
