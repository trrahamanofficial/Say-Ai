import React, { useState } from 'react';
import { apiUrl } from '../lib/api';
import { Video, Sparkles, RefreshCw, ArrowRight, Film, Download, AlertCircle } from 'lucide-react';
import { ScreenType } from '../types';

interface VideoGenViewProps { onNavigate: (screen: ScreenType) => void; }

export const VideoGenView: React.FC<VideoGenViewProps> = () => {
  const [prompt, setPrompt] = useState('');
  const [cameraMotion, setCameraMotion] = useState('Orbit 360');
  const [aspect, setAspect] = useState('16:9');
  const [isGenerating, setIsGenerating] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [generationMessage, setGenerationMessage] = useState('');
  const [predictionId, setPredictionId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  const pollVideo = async (id: string) => {
    setIsGenerating(true);
    setGenerationMessage('Video is processing. Checking provider status…');
    try {
      for (let attempt = 0; attempt < 120; attempt++) {
        await new Promise(resolve => window.setTimeout(resolve, 5000));
        const check = await fetch(apiUrl('/api/video-status?id=' + encodeURIComponent(id)));
        const state = await check.json();
        if (!check.ok) throw new Error(state.error || 'Could not check video status.');
        const percent = Math.min(95, Math.round(((attempt + 1) / 120) * 95));
        setProgress(percent);
        if (state.status === 'succeeded' && state.videoUrl) {
          setVideoUrl(state.videoUrl);
          setPredictionId(null);
          setProgress(100);
          setGenerationMessage('Video generated successfully.');
          return;
        }
        if (state.status === 'failed' || state.status === 'canceled') {
          setPredictionId(null);
          throw new Error(state.error || 'Video generation failed at the provider.');
        }
        setGenerationMessage('Video status: ' + String(state.status || 'processing') + ' · ' + percent + '%');
      }
      setGenerationMessage('The provider is still processing. You can check this job again below.');
    } catch (error) {
      setGenerationMessage(error instanceof Error ? error.message : 'Video status check failed.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!prompt.trim() || isGenerating) return;
    setIsGenerating(true);
    setGenerationMessage('Submitting video request…');
    setVideoUrl(null);
    setPredictionId(null);
    setProgress(0);
    try {
      const response = await fetch(apiUrl('/api/generate-video'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, cameraMotion, aspectRatio: aspect })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Video request failed.');
      if (data.videoUrl) {
        setVideoUrl(data.videoUrl);
        setProgress(100);
        setGenerationMessage('Video generated successfully.');
        return;
      }
      if (!data.predictionId) throw new Error('Video provider did not return a job ID.');
      setPredictionId(data.predictionId);
      setGenerationMessage('Video job created. Waiting for the provider…');
      await pollVideo(data.predictionId);
    } catch (error) {
      setGenerationMessage(error instanceof Error ? error.message : 'Video generation failed.');
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadVideo = async () => {
    if (!videoUrl) return;
    try {
      const response = await fetch(videoUrl);
      if (!response.ok) throw new Error('Could not download video.');
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = 'SAY-AI-generated-video.mp4';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      window.open(videoUrl, '_blank', 'noopener,noreferrer');
      setGenerationMessage('Opened the provider video link. Use the video player menu to save it if direct download is blocked.');
    }
  };

  return (
    <div className="flex-1 max-w-4xl mx-auto w-full p-3 sm:p-6 space-y-6">
      <div className="relative rounded-3xl p-5 bg-gradient-to-r from-purple-900/80 via-indigo-900/80 to-blue-950/80 border border-purple-500/30 overflow-hidden shadow-[0_0_25px_rgba(147,51,234,0.3)]">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-fuchsia-600/30 border border-fuchsia-400/40 flex items-center justify-center text-fuchsia-300"><Film className="w-6 h-6"/></div>
          <div><h2 className="text-xl font-bold text-white">AI Video Generator</h2><p className="text-xs text-purple-200/80">Generate, preview and save videos with your connected provider</p></div>
        </div>
      </div>

      <form onSubmit={handleGenerate} className="space-y-4">
        <div className="rounded-2xl bg-[#090d29]/90 border border-purple-600/40 p-4">
          <label className="text-xs font-semibold text-purple-300 flex items-center gap-1.5 mb-2"><Sparkles className="w-4 h-4"/>Video Scene Prompt</label>
          <textarea value={prompt} onChange={event => setPrompt(event.target.value.slice(0, 2000))} placeholder="Describe your video scene…" rows={4} maxLength={2000} className="w-full bg-transparent text-sm text-white placeholder-slate-400 focus:outline-none resize-none"/>
          <p className="text-right text-[11px] text-slate-500">{prompt.length}/2000</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-2xl p-4 bg-[#0a0e2a]/80 border border-purple-900/30 space-y-2">
            <label className="text-xs font-semibold text-slate-300">Camera Motion</label>
            <div className="grid grid-cols-2 gap-2">{['Orbit 360','Slow Pan','Zoom In','FPV Drone'].map(motion => <button key={motion} type="button" onClick={() => setCameraMotion(motion)} className={`py-2 px-3 rounded-xl text-xs font-semibold ${cameraMotion === motion ? 'bg-purple-600 text-white' : 'bg-[#0d1238] text-slate-400'}`}>{motion}</button>)}</div>
          </div>
          <div className="rounded-2xl p-4 bg-[#0a0e2a]/80 border border-purple-900/30 space-y-2">
            <label className="text-xs font-semibold text-slate-300">Aspect Ratio</label>
            <div className="grid grid-cols-3 gap-2">{['16:9','9:16','1:1'].map(ratio => <button key={ratio} type="button" onClick={() => setAspect(ratio)} className={`py-2 px-3 rounded-xl text-xs font-semibold ${aspect === ratio ? 'bg-purple-600 text-white' : 'bg-[#0d1238] text-slate-400'}`}>{ratio}</button>)}</div>
          </div>
        </div>

        <button type="submit" disabled={!prompt.trim() || isGenerating} className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-fuchsia-600 via-purple-600 to-indigo-600 disabled:opacity-40 text-white font-bold text-sm shadow-[0_0_20px_rgba(217,70,239,0.5)] flex items-center justify-center gap-2">
          {isGenerating ? <><RefreshCw className="w-5 h-5 animate-spin"/>Generating…</> : <><Video className="w-5 h-5"/>Generate Video<ArrowRight className="w-5 h-5"/></>}
        </button>
      </form>

      {generationMessage && <div role="status" className="rounded-xl border border-purple-500/30 bg-purple-950/30 p-3 text-xs text-purple-200 flex items-start gap-2"><AlertCircle className="w-4 h-4 shrink-0 mt-0.5"/><span>{generationMessage}</span></div>}
      {(isGenerating || (predictionId && !videoUrl)) && <div className="space-y-2"><div className="h-2 rounded-full bg-slate-800 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 to-indigo-500 transition-all" style={{width: progress + '%'}}/></div><p className="text-right text-[11px] text-slate-400">Provider processing · {progress}%</p></div>}
      {predictionId && !isGenerating && <button type="button" onClick={() => void pollVideo(predictionId)} className="w-full rounded-xl border border-purple-500/40 py-3 text-sm font-semibold text-purple-200 flex items-center justify-center gap-2"><RefreshCw className="w-4 h-4"/>Check video status again</button>}

      <div className="rounded-2xl p-5 bg-[#0a0e2a]/80 border border-purple-900/30 space-y-3">
        <div className="flex items-center justify-between gap-2"><h3 className="text-base font-bold text-white">Video Preview</h3>{videoUrl && <button type="button" onClick={() => void downloadVideo()} className="rounded-xl bg-purple-600 hover:bg-purple-500 text-white px-3 py-2 text-xs font-semibold flex items-center gap-2"><Download className="w-4 h-4"/>Download</button>}</div>
        <div className="rounded-2xl overflow-hidden aspect-video bg-black/60 border border-purple-900/40 flex items-center justify-center">
          {videoUrl ? <video src={videoUrl} controls playsInline preload="metadata" className="w-full h-full object-contain"/> : <div className="text-center p-6 space-y-2"><Film className="w-12 h-12 text-purple-400/40 mx-auto"/><p className="text-sm font-semibold text-slate-300">No video generated yet</p><p className="text-xs text-slate-500">Your finished video will appear here.</p></div>}
        </div>
      </div>
    </div>
  );
};
