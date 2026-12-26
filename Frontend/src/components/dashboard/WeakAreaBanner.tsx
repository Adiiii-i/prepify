const WeakAreaBanner = ({ topic }: { topic: string | null }) => {
  if (!topic) return null;

  return (
    <div className="bg-rose-500/10 p-4 rounded-xl border border-rose-500/30 mt-4">
      <p className="text-rose-300 font-semibold">
        ⚠️ You are weak in <strong>{topic}</strong>.
      </p>
      <p className="text-rose-400">Start targeted practice today.</p>
    </div>
  );
};

export default WeakAreaBanner;
