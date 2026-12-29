"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  Camera,
  Film,
  Images,
  RefreshCcw,
  Square,
  Upload,
  User,
} from "lucide-react";
import {
  type CameraFilterId,
  formatRetroDateStamp,
  getSupportedVideoMimeType,
} from "@/lib/camera-filters";
import {
  MAX_GUEST_PHOTOS,
  MAX_GUEST_VIDEOS,
  MAX_VIDEO_DURATION_SECONDS,
  type GuestMediaItemDto,
  type GuestQuota,
  type MediaType,
  type MomentsSessionResponse,
} from "@/lib/moments-constants";
import {
  CameraFilterRenderer,
  drawDateStampOverlay,
  exportFilteredPhotoBlob,
} from "@/lib/webgl-filter-renderer";
import { showToastError, showToastSuccess } from "@/lib/swal";
import {
  CaptureReviewModal,
  type PendingCapture,
} from "@/components/camera/capture-review-modal";
import { FilterStrip } from "@/components/camera/filter-strip";
import { GuestNameModal } from "@/components/camera/guest-name-modal";
import { MyRollModal } from "@/components/camera/my-roll-modal";

const INITIAL_QUOTA: GuestQuota = {
  photosUsed: 0,
  photosLimit: MAX_GUEST_PHOTOS,
  videosUsed: 0,
  videosLimit: MAX_GUEST_VIDEOS,
};

async function safeJson<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function putWithProgress(
  url: string,
  blob: Blob,
  mimeType: string,
  onProgress: (pct: number) => void
): Promise<{ status: number; bodyText: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", mimeType);
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) {
        onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
      }
    };
    xhr.onload = () => resolve({ status: xhr.status, bodyText: xhr.responseText });
    xhr.onerror = () => reject(new Error("NETWORK_ERROR"));
    xhr.send(blob);
  });
}

function loadImageFromFile(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Tidak dapat membaca gambar."));
    };
    img.src = url;
  });
}

export function GuestCameraStudio() {
  const [mode, setMode] = useState<MediaType>("photo");
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [activeFilter, setActiveFilter] = useState<CameraFilterId>("asli");
  const [intensity, setIntensity] = useState(0.85);
  const [dateStamp, setDateStamp] = useState(true);

  const [quota, setQuota] = useState<GuestQuota>(INITIAL_QUOTA);
  const [guestName, setGuestName] = useState<string | null>(null);
  const [items, setItems] = useState<GuestMediaItemDto[]>([]);
  const [driveReady, setDriveReady] = useState(true);

  const [cameraState, setCameraState] = useState<"loading" | "ready" | "error">("loading");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [flashActive, setFlashActive] = useState(false);

  const [isRollOpen, setIsRollOpen] = useState(false);
  const [isNameOpen, setIsNameOpen] = useState(false);
  const [pendingCapture, setPendingCapture] = useState<PendingCapture | null>(null);
  const [rawPickedImage, setRawPickedImage] = useState<HTMLImageElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const compositeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<CameraFilterRenderer | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const filterRef = useRef({ activeFilter, intensity, dateStamp, facingMode });
  filterRef.current = { activeFilter, intensity, dateStamp, facingMode };

  const loadSession = useCallback(async () => {
    try {
      const res = await fetch("/api/moments/session", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as MomentsSessionResponse & { success?: boolean };
      if (data.quota) setQuota(data.quota);
      setGuestName(data.guestName ?? null);
      setDriveReady(Boolean(data.driveReady));
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch {
      // Offline / transient network error
    }
  }, []);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(
    async (facing: "environment" | "user") => {
      stopCameraStream();
      setCameraState("loading");
      setCameraError(null);

      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setCameraState("error");
        setCameraError("Browser tidak mendukung kamera langsung. Gunakan tombol Galeri di bawah.");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: true,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraState("ready");
      } catch {
        setCameraState("error");
        setCameraError(
          "Izin kamera belum aktif atau tidak tersedia. Anda tetap dapat mengunggah foto/video dari Galeri."
        );
      }
    },
    [stopCameraStream]
  );

  useEffect(() => {
    void startCamera(facingMode);
    return () => {
      stopCameraStream();
    };
  }, [facingMode, startCamera, stopCameraStream]);

  useEffect(() => {
    if (!canvasRef.current) return;
    const renderer = new CameraFilterRenderer(canvasRef.current);
    rendererRef.current = renderer;

    let rafId = 0;
    const startTs = performance.now();

    const renderLoop = () => {
      const video = videoRef.current;
      if (video && video.readyState >= 2 && video.videoWidth > 0 && rendererRef.current) {
        const cfg = filterRef.current;
        rendererRef.current.renderSource(video, {
          filterId: cfg.activeFilter,
          intensity: cfg.intensity,
          dateStamp: false,
          mirror: cfg.facingMode === "user",
          timeSeconds: (performance.now() - startTs) / 1000,
        });

        // Mirror filtered frame into composite canvas for video recording with date stamp
        if (compositeCanvasRef.current && canvasRef.current) {
          const comp = compositeCanvasRef.current;
          if (comp.width !== canvasRef.current.width || comp.height !== canvasRef.current.height) {
            comp.width = canvasRef.current.width;
            comp.height = canvasRef.current.height;
          }
          const ctx = comp.getContext("2d");
          if (ctx) {
            ctx.drawImage(canvasRef.current, 0, 0);
            if (cfg.dateStamp) {
              drawDateStampOverlay(ctx, comp.width, comp.height, formatRetroDateStamp());
            }
          }
        }
      }
      rafId = window.requestAnimationFrame(renderLoop);
    };

    rafId = window.requestAnimationFrame(renderLoop);
    return () => {
      window.cancelAnimationFrame(rafId);
      renderer.dispose();
      rendererRef.current = null;
    };
  }, []);

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    setIsRecording(false);
  }, []);

  useEffect(() => {
    if (!isRecording) {
      setRecordSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setRecordSeconds((prev) => {
        if (prev + 1 >= MAX_VIDEO_DURATION_SECONDS) {
          stopRecording();
          return MAX_VIDEO_DURATION_SECONDS;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRecording, stopRecording]);

  const setReviewWithUrl = (capture: Omit<PendingCapture, "previewUrl">) => {
    setUploadError(null);
    setUploadProgress(0);
    setPendingCapture((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return {
        ...capture,
        previewUrl: URL.createObjectURL(capture.blob),
      };
    });
  };

  const handleCapturePhoto = async () => {
    if (quota.photosUsed >= quota.photosLimit) {
      showToastError(`Kuota foto penuh (${quota.photosLimit}/${quota.photosLimit}). Hapus foto di Rol Saya.`);
      return;
    }
    const video = videoRef.current;
    if (!video || video.readyState < 2) {
      showToastError("Kamera belum siap. Coba lagi atau pilih dari Galeri.");
      return;
    }

    setFlashActive(true);
    window.setTimeout(() => setFlashActive(false), 160);

    try {
      const blob = await exportFilteredPhotoBlob(video, {
        filterId: activeFilter,
        intensity,
        dateStamp,
        mirror: facingMode === "user",
        timeSeconds: performance.now() / 1000,
      });
      setRawPickedImage(null);
      setReviewWithUrl({
        mediaType: "photo",
        blob,
        mimeType: "image/jpeg",
        filterPreset: activeFilter,
        allowRefilter: false,
      });
    } catch {
      showToastError("Gagal memproses foto. Coba ulangi.");
    }
  };

  const handleStartRecording = () => {
    if (quota.videosUsed >= quota.videosLimit) {
      showToastError(`Kuota video penuh (${quota.videosLimit}/${quota.videosLimit}). Hapus video di Rol Saya.`);
      return;
    }
    const sourceCanvas = compositeCanvasRef.current || canvasRef.current;
    if (!sourceCanvas || typeof sourceCanvas.captureStream !== "function") {
      showToastError("Browser ini tidak mendukung perekaman video berfilter. Gunakan tombol Galeri.");
      return;
    }

    try {
      const canvasStream = sourceCanvas.captureStream(30);
      const audioTracks = streamRef.current?.getAudioTracks() ?? [];
      const combined = new MediaStream([...canvasStream.getVideoTracks(), ...audioTracks]);

      const mimeType = getSupportedVideoMimeType();
      const recorder = mimeType
        ? new MediaRecorder(combined, { mimeType })
        : new MediaRecorder(combined);

      chunksRef.current = [];
      recorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) chunksRef.current.push(evt.data);
      };
      recorder.onstop = () => {
        const finalMime = (mimeType || recorder.mimeType || "video/webm").split(";")[0];
        const blob = new Blob(chunksRef.current, { type: finalMime });
        if (blob.size > 0) {
          setRawPickedImage(null);
          setReviewWithUrl({
            mediaType: "video",
            blob,
            mimeType: finalMime,
            filterPreset: filterRef.current.activeFilter,
            allowRefilter: false,
          });
        }
      };

      recorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
    } catch {
      showToastError("Gagal memulai perekaman video.");
    }
  };

  const handleGalleryPick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (file.type.startsWith("video/")) {
      if (quota.videosUsed >= quota.videosLimit) {
        showToastError(`Kuota video penuh (${quota.videosLimit}/${quota.videosLimit}).`);
        return;
      }
      setRawPickedImage(null);
      setReviewWithUrl({
        mediaType: "video",
        blob: file,
        mimeType: file.type || "video/mp4",
        filterPreset: activeFilter,
        allowRefilter: false,
      });
      return;
    }

    if (quota.photosUsed >= quota.photosLimit) {
      showToastError(`Kuota foto penuh (${quota.photosLimit}/${quota.photosLimit}).`);
      return;
    }

    try {
      const img = await loadImageFromFile(file);
      setRawPickedImage(img);
      const filteredBlob = await exportFilteredPhotoBlob(img, {
        filterId: activeFilter,
        intensity,
        dateStamp,
        mirror: false,
        timeSeconds: 0,
      });
      setReviewWithUrl({
        mediaType: "photo",
        blob: filteredBlob,
        mimeType: "image/jpeg",
        filterPreset: activeFilter,
        allowRefilter: true,
      });
    } catch {
      showToastError("File gambar tidak dapat diproses.");
    }
  };

  const handleRefilterPhoto = async (filterId: CameraFilterId) => {
    if (!rawPickedImage) return;
    const blob = await exportFilteredPhotoBlob(rawPickedImage, {
      filterId,
      intensity,
      dateStamp,
      mirror: false,
      timeSeconds: 0,
    });
    setActiveFilter(filterId);
    setReviewWithUrl({
      mediaType: "photo",
      blob,
      mimeType: "image/jpeg",
      filterPreset: filterId,
      allowRefilter: true,
    });
  };

  const handleDiscardCapture = () => {
    setPendingCapture((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
    setRawPickedImage(null);
    setUploadError(null);
    setUploadProgress(0);
  };

  const handleSaveCapture = async (capture: PendingCapture) => {
    setIsUploading(true);
    setUploadError(null);
    setUploadProgress(5);

    try {
      const initRes = await fetch("/api/moments/upload-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaType: capture.mediaType,
          mimeType: capture.mimeType,
          byteSize: capture.blob.size,
          filterPreset: capture.filterPreset,
          guestName,
        }),
      });
      const initData = await safeJson<{
        success?: boolean;
        message?: string;
        mediaId?: string;
        uploadUrl?: string;
        fallbackDirectUrl?: string | null;
      }>(initRes);
      if (!initRes.ok || !initData?.mediaId || !initData?.uploadUrl) {
        if (initRes.status === 503) setDriveReady(false);
        setUploadError(
          initData?.message || `Gagal menyiapkan unggahan (HTTP ${initRes.status}).`
        );
        return;
      }

      let completedItem: GuestMediaItemDto | null = null;
      let nextQuota: GuestQuota | null = null;

      try {
        const putResult = await putWithProgress(
          initData.uploadUrl,
          capture.blob,
          capture.mimeType,
          setUploadProgress
        );
        if (putResult.status < 200 || putResult.status >= 300) {
          throw new Error("PUT_FAILED");
        }
        const parsedPut = JSON.parse(putResult.bodyText) as { id?: string };
        if (!parsedPut.id) {
          throw new Error("MISSING_DRIVE_ID");
        }

        const completeRes = await fetch(
          `/api/moments/media/${initData.mediaId}/complete`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ driveFileId: parsedPut.id }),
          }
        );
        const completeData = await safeJson<{
          message?: string;
          item?: GuestMediaItemDto;
          quota?: GuestQuota;
        }>(completeRes);
        if (!completeRes.ok || !completeData?.item) {
          setUploadError(
            completeData?.message || `Gagal memverifikasi unggahan Drive (HTTP ${completeRes.status}).`
          );
          return;
        }
        completedItem = completeData.item;
        nextQuota = completeData.quota ?? null;
      } catch {
        if (!initData.fallbackDirectUrl) {
          setUploadError("Koneksi unggah terputus. Silakan coba lagi.");
          return;
        }
        setUploadProgress(50);
        const fallbackRes = await fetch(initData.fallbackDirectUrl, {
          method: "POST",
          headers: { "Content-Type": capture.mimeType },
          body: capture.blob,
        });
        const fallbackData = await safeJson<{
          message?: string;
          item?: GuestMediaItemDto;
          quota?: GuestQuota;
        }>(fallbackRes);
        if (!fallbackRes.ok || !fallbackData?.item) {
          setUploadError(
            fallbackData?.message || `Gagal mengunggah melalui jalur cadangan (HTTP ${fallbackRes.status}).`
          );
          return;
        }
        completedItem = fallbackData.item;
        nextQuota = fallbackData.quota ?? null;
      }

      setUploadProgress(100);
      if (completedItem) {
        setItems((prev) => [completedItem, ...prev]);
      }
      if (nextQuota) {
        setQuota(nextQuota);
      }
      handleDiscardCapture();
      showToastSuccess(
        capture.mediaType === "video"
          ? "Video berhasil disimpan ke Google Drive!"
          : "Foto berhasil disimpan ke Google Drive!"
      );
    } catch {
      setUploadError(
        "Server tidak dapat dijangkau atau koneksi internet terputus. Pastikan server berjalan lalu coba lagi."
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveGuestName = async (name: string | null) => {
    const res = await fetch("/api/moments/session", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ guestName: name }),
    });
    if (!res.ok) {
      showToastError("Gagal menyimpan nama tamu.");
      return;
    }
    const data = (await res.json()) as { guestName?: string | null };
    setGuestName(data.guestName ?? null);
    showToastSuccess(data.guestName ? `Hai, ${data.guestName}!` : "Nama tamu dikosongkan.");
  };

  const handleDeleteRollItem = async (item: GuestMediaItemDto) => {
    const res = await fetch(`/api/moments/media/${item.id}`, { method: "DELETE" });
    const data = (await res.json()) as { message?: string; quota?: GuestQuota | null };
    if (!res.ok) {
      showToastError(data.message || "Gagal menghapus item.");
      return;
    }
    setItems((prev) => prev.filter((it) => it.id !== item.id));
    if (data.quota) setQuota(data.quota);
    showToastSuccess("Item dihapus & jatah kuota kembali.");
  };

  const lastThumb = items.find((i) => i.mediaType === "photo");

  return (
    <div className="min-h-[100dvh] bg-[#141210] text-[#FAF8F5] flex flex-col">
      <header className="px-4 py-3 flex items-center justify-between gap-2 border-b border-[#2C2620] shrink-0">
        <div className="min-w-0">
          <h1 className="font-serif text-lg sm:text-xl font-bold tracking-tight text-[#FAF8F5] truncate">
            Kamera Tamu
          </h1>
          <p className="text-[11px] font-mono tabular-nums text-[#E6DFD3]">
            Foto {quota.photosUsed}/{quota.photosLimit} • Video {quota.videosUsed}/{quota.videosLimit}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsNameOpen(true)}
          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full bg-[#221E1A] hover:bg-[#312B25] border border-[#3A332C] px-3.5 text-xs font-semibold text-[#FAF8F5] transition-colors shrink-0"
          aria-label="Atur nama tamu"
        >
          <User className="w-4 h-4 text-[#C29B52] shrink-0" aria-hidden="true" />
          <span className="max-w-[96px] truncate">{guestName || "Nama Tamu"}</span>
        </button>
      </header>

      {!driveReady ? (
        <div className="bg-[#92400E] text-[#FEF3C7] text-xs px-4 py-2 text-center">
          Google Drive acara belum terhubung. Anda tetap bisa mencoba filter &amp; pratinjau kamera.
        </div>
      ) : null}

      <main className="flex-1 flex flex-col justify-between max-w-2xl w-full mx-auto px-3 sm:px-4 py-3 gap-3 min-w-0">
        <div className="relative w-full aspect-[3/4] sm:aspect-[4/3] max-h-[58dvh] rounded-2xl overflow-hidden bg-[#0E0C0A] border border-[#2C2620] flex items-center justify-center">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className="hidden"
            aria-hidden="true"
          />
          <canvas
            ref={compositeCanvasRef}
            className="hidden"
            aria-hidden="true"
          />
          <canvas
            ref={canvasRef}
            className={`w-full h-full object-cover ${cameraState === "ready" ? "block" : "hidden"}`}
          />

          {cameraState === "ready" && dateStamp ? (
            <span
              className="pointer-events-none absolute bottom-3 right-4 font-mono text-sm font-bold text-[#FFB46A] tracking-wider"
              style={{ textShadow: "0 0 8px rgba(255,102,24,0.85)" }}
              aria-hidden="true"
            >
              {formatRetroDateStamp()}
            </span>
          ) : null}

          {isRecording ? (
            <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-[#991B1B] text-white text-xs font-mono font-bold px-3 py-1 tabular-nums">
              <span className="h-2 w-2 rounded-full bg-white animate-pulse" aria-hidden="true" />
              REC 0:{String(recordSeconds).padStart(2, "0")} / 1:00
            </span>
          ) : null}

          {flashActive ? (
            <div className="pointer-events-none absolute inset-0 bg-white/85" aria-hidden="true" />
          ) : null}

          {cameraState !== "ready" ? (
            <div className="p-6 text-center space-y-3 max-w-xs">
              <Camera className="w-10 h-10 text-[#C29B52] mx-auto" aria-hidden="true" />
              <p className="text-xs sm:text-sm text-[#E6DFD3] leading-relaxed">
                {cameraState === "loading"
                  ? "Menyiapkan lensa kamera..."
                  : cameraError || "Kamera belum dapat diakses."}
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] px-4 text-xs sm:text-sm font-semibold text-white transition-colors"
              >
                <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Pilih dari Galeri</span>
              </button>
            </div>
          ) : null}
        </div>

        <div className="space-y-3 shrink-0 pb-safe">
          <FilterStrip
            activeFilter={activeFilter}
            intensity={intensity}
            dateStamp={dateStamp}
            onSelectFilter={setActiveFilter}
            onChangeIntensity={setIntensity}
            onToggleDateStamp={() => setDateStamp((prev) => !prev)}
          />

          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              disabled={isRecording}
              onClick={() => setMode("photo")}
              className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors ${
                mode === "photo"
                  ? "bg-[#C29B52] text-[#141210]"
                  : "bg-[#221E1A] text-[#E6DFD3] hover:bg-[#312B25]"
              }`}
            >
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Foto</span>
            </button>
            <button
              type="button"
              disabled={isRecording}
              onClick={() => setMode("video")}
              className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors ${
                mode === "video"
                  ? "bg-[#C29B52] text-[#141210]"
                  : "bg-[#221E1A] text-[#E6DFD3] hover:bg-[#312B25]"
              }`}
            >
              <Film className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Video</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 pt-1">
            <button
              type="button"
              onClick={() => setIsRollOpen(true)}
              className="min-h-[52px] min-w-[52px] rounded-xl bg-[#221E1A] hover:bg-[#312B25] border border-[#3A332C] flex items-center justify-center overflow-hidden relative transition-colors"
              aria-label={`Buka Rol Saya (${items.length} file)`}
            >
              {lastThumb ? (
                <Image
                  src={lastThumb.previewUrl}
                  alt="Foto terakhir Anda"
                  width={48}
                  height={48}
                  unoptimized
                  className="w-12 h-12 object-cover"
                />
              ) : (
                <Images className="w-5 h-5 text-[#E6DFD3]" aria-hidden="true" />
              )}
              {items.length > 0 ? (
                <span className="absolute top-0.5 right-0.5 rounded-full bg-[#8C3B2B] text-white text-[10px] font-bold px-1.5 leading-tight">
                  {items.length}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={() => {
                if (mode === "photo") {
                  void handleCapturePhoto();
                } else if (isRecording) {
                  stopRecording();
                } else {
                  handleStartRecording();
                }
              }}
              aria-label={
                mode === "photo"
                  ? "Ambil foto"
                  : isRecording
                  ? "Hentikan rekaman video"
                  : "Mulai rekam video"
              }
              className="h-[72px] w-[72px] rounded-full border-4 border-[#FAF8F5] flex items-center justify-center transition-transform active:scale-95 shrink-0"
            >
              {mode === "photo" ? (
                <span className="h-[54px] w-[54px] rounded-full bg-[#FAF8F5]" />
              ) : isRecording ? (
                <Square className="w-7 h-7 fill-[#DC2626] text-[#DC2626]" aria-hidden="true" />
              ) : (
                <span className="h-[54px] w-[54px] rounded-full bg-[#8C3B2B]" />
              )}
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[48px] min-w-[48px] rounded-xl bg-[#221E1A] hover:bg-[#312B25] border border-[#3A332C] flex items-center justify-center text-[#E6DFD3] transition-colors"
                aria-label="Pilih foto atau video dari galeri"
                title="Pilih dari Galeri"
              >
                <Upload className="w-5 h-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={isRecording}
                onClick={() =>
                  setFacingMode((prev) => (prev === "environment" ? "user" : "environment"))
                }
                className="min-h-[48px] min-w-[48px] rounded-xl bg-[#221E1A] hover:bg-[#312B25] border border-[#3A332C] flex items-center justify-center text-[#E6DFD3] transition-colors disabled:opacity-50"
                aria-label="Ganti kamera depan atau belakang"
                title="Ganti Kamera"
              >
                <RefreshCcw className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,video/*"
            onChange={(e) => void handleGalleryPick(e)}
            className="sr-only"
            aria-label="Unggah foto atau video dari perangkat"
          />
        </div>
      </main>

      <GuestNameModal
        isOpen={isNameOpen}
        initialName={guestName}
        onClose={() => setIsNameOpen(false)}
        onSave={handleSaveGuestName}
      />

      <CaptureReviewModal
        capture={pendingCapture}
        isUploading={isUploading}
        uploadProgress={uploadProgress}
        uploadError={uploadError}
        onDiscard={handleDiscardCapture}
        onSave={handleSaveCapture}
        onRefilterPhoto={handleRefilterPhoto}
      />

      <MyRollModal
        isOpen={isRollOpen}
        onClose={() => setIsRollOpen(false)}
        items={items}
        quota={quota}
        onDeleteItem={handleDeleteRollItem}
      />
    </div>
  );
}
