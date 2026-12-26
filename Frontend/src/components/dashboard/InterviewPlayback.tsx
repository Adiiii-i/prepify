const InterviewPlayback = ({
  audioUrl,
  transcript,
  highlights,
}: any) => (
  <div className="bg-[#070b14]/65 backdrop-blur-md border border-white/10 p-5 shadow-lg rounded-xl">
    <h3 className="text-xl font-bold mb-4 text-white"> Interview Playback</h3>

    {audioUrl && (
      <audio controls className="w-full mb-4">
        <source src={audioUrl} type="audio/mp3" />
      </audio>
    )}

    <h4 className="font-semibold mb-2 text-white"> Transcript</h4>
    <p className="text-slate-300 whitespace-pre-wrap">{transcript}</p>

    <h4 className="font-semibold mt-4 text-white"> AI Highlights</h4>
    <ul className="list-disc pl-5 text-blue-400">
      {highlights.map((h: string, i: number) => (
        <li key={i}>{h}</li>
      ))}
    </ul>
  </div>
);

export default InterviewPlayback;
