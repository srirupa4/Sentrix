import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../context/DataContext';
import { api } from '../services/api';
import { ProcessingJob, VideoRecord } from '../types';
import { UploadCloud, Film, CheckCircle2, AlertCircle, Loader2, EyeOff, ArrowRight } from 'lucide-react';

export const UploadPage: React.FC = () => {
  const { cameras, refreshVideos, refreshIncidents, refreshJobs } = useData();
  const navigate = useNavigate();

  const [file, setFile] = useState<File | null>(null);
  const [cameraId, setCameraId] = useState<string>('CAM-01');
  const [faceBlur, setFaceBlur] = useState<boolean>(false);
  const [uploadPct, setUploadPct] = useState<number>(0);
  const [job, setJob] = useState<ProcessingJob | null>(null);
  const [uploadedVideo, setUploadedVideo] = useState<VideoRecord | null>(null);
  const [stageText, setStageText] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    return () => {
      wsRef.current?.close();
    };
  }, []);

  const handleFile = (f: File) => {
    const ext = f.name.split('.').pop()?.toLowerCase();
    if (!['mp4', 'mov', 'webm', 'avi', 'mkv'].includes(ext || '')) {
      setErrorMessage('Unsupported file format. Allowed: MP4, MOV, WEBM, AVI, MKV.');
      return;
    }
    setErrorMessage('');
    setFile(f);
  };

  const subscribeJobWs = (jobId: string, videoId: string) => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws/jobs/${jobId}`);
    wsRef.current = ws;

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.type === 'ANALYSIS_PROGRESS' && msg.data?.job_id === jobId) {
          setStageText(msg.data.message || msg.data.status);
          setJob((prev) =>
            prev
              ? { ...prev, status: msg.data.status, progress: msg.data.progress, current_stage: msg.data.status }
              : prev
          );
          if (msg.data.status === 'COMPLETED' || msg.data.status === 'FAILED') {
            refreshVideos();
            refreshIncidents();
            refreshJobs();
            setBusy(false);
          }
        }
      } catch (_) {}
    };

    // Fallback polling in case WS closes early
    const timer = setInterval(async () => {
      try {
        const latestJob = await api.getJob(jobId);
        setJob(latestJob);
        setStageText(latestJob.current_stage);
        if (latestJob.status === 'COMPLETED' || latestJob.status === 'FAILED') {
          clearInterval(timer);
          if (latestJob.status === 'FAILED') {
            setErrorMessage(latestJob.error_message || 'Processing failed.');
          }
          const latestVideo = await api.getVideo(videoId);
          setUploadedVideo(latestVideo);
          await Promise.all([refreshVideos(), refreshIncidents(), refreshJobs()]);
          setBusy(false);
        }
      } catch (_) {}
    }, 1500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setErrorMessage('');
    setUploadPct(0);
    setStageText('Uploading to private storage...');

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('camera_id', cameraId);
      const cam = cameras.find((c) => c.id === cameraId);
      formData.append('camera_location', cam ? cam.location_label : 'Concourse Station');
      formData.append('face_blur_requested', faceBlur ? 'true' : 'false');

      const video = await api.uploadVideo(formData, (pct) => setUploadPct(pct));
      setUploadedVideo(video);
      setStageText('Creating processing job...');

      const createdJob = await api.analyzeVideo(video.id);
      setJob(createdJob);
      setStageText('Job queued for FFmpeg & PyTorch inference...');
      subscribeJobWs(createdJob.id, video.id);
    } catch (err: any) {
      setBusy(false);
      setErrorMessage(err.message || 'Upload or analysis trigger failed.');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Upload CCTV Video & Start Processing
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Files are checksummed (SHA-256), stored privately, normalized via FFmpeg, and scored by PyTorch.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-[#111827] border border-[#1E293B] rounded-lg p-6 space-y-5">
        <div
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-[#1E293B] hover:border-blue-500/70 bg-[#0A0F1E] rounded-lg p-8 text-center cursor-pointer transition-colors"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp4,.mov,.webm,.avi,.mkv"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          />
          <UploadCloud className="w-10 h-10 text-blue-400 mx-auto mb-3" />
          <p className="text-sm font-semibold text-white">
            {file ? file.name : 'Click to select CCTV footage'}
          </p>
          <p className="text-xs text-slate-400 mt-1">MP4, MOV, WEBM, AVI, MKV</p>
          {file && (
            <span className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded bg-blue-950/60 text-xs text-blue-300">
              <Film className="w-3.5 h-3.5" /> {(file.size / (1024 * 1024)).toFixed(2)} MB
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase mb-1.5">
              Camera Source
            </label>
            <select
              value={cameraId}
              onChange={(e) => setCameraId(e.target.value)}
              className="w-full bg-[#0A0F1E] border border-[#1E293B] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
            >
              {cameras.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.id} &bull; {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center">
            <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={faceBlur}
                onChange={(e) => setFaceBlur(e.target.checked)}
                className="rounded border-[#1E293B] bg-[#0A0F1E] text-blue-500"
              />
              <EyeOff className="w-4 h-4 text-blue-400" />
              <span>Apply privacy blur on extracted evidence keyframes</span>
            </label>
          </div>
        </div>

        {errorMessage && (
          <div className="bg-red-950/70 border border-red-800 rounded-md p-3 text-xs text-red-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {(busy || job) && (
          <div className="bg-[#0A0F1E] border border-[#1E293B] rounded-md p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-200 flex items-center gap-2 font-medium">
                {job?.status === 'COMPLETED' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : job?.status === 'FAILED' ? (
                  <AlertCircle className="w-4 h-4 text-red-400" />
                ) : (
                  <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />
                )}
                {stageText}
              </span>
              <span className="font-mono text-blue-400">
                {job ? `${job.progress}%` : `${uploadPct}%`}
              </span>
            </div>
            <div className="w-full bg-[#1E293B] h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-blue-500 h-full transition-all duration-300"
                style={{ width: `${job ? job.progress : uploadPct}%` }}
              />
            </div>
            {job?.status === 'COMPLETED' && uploadedVideo && (
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => navigate(`/review?videoId=${uploadedVideo.id}`)}
                  className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold px-3.5 py-1.5 rounded text-xs"
                >
                  Review Candidates <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!file || busy}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold px-5 py-2.5 rounded-md text-xs disabled:opacity-40"
          >
            <UploadCloud className="w-4 h-4" />
            Upload & Run AI Pipeline
          </button>
        </div>
      </form>
    </div>
  );
};
