"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import {
  Camera,
  Clock,
  Film,
  ImagePlus,
  Images,
  SlidersHorizontal,
  Square,
  SwitchCamera,
  User,
} from "lucide-react";
import {
  type CameraFilterId,
  formatRetroDateStamp,
  getAdaptiveCameraProfile,
  getSupportedVideoMimeType,
} from "@/lib/camera-filters";
import {
  MAX_GUEST_PHOTOS,
  MAX_GUEST_VIDEOS,
  MAX_VIDEO_BYTES,
  MAX_VIDEO_DURATION_SECONDS,
  formatDurationClock,
  isAllowedMimeForType,
  type GuestMediaItemDto,
  type GuestQuota,
  type MediaType,
  type MomentsSessionResponse,
} from "@/lib/moments-constants";
import {
  CameraFilterRenderer,
  disposeOffscreenFilterRenderer,
  drawDateStampOverlay,
  exportFilteredPhotoBlob,
} from "@/lib/webgl-filter-renderer";
import { showToastError, showToastSuccess } from "@/lib/swal";
import type { PendingCapture } from "@/components/camera/capture-review-modal";
import { FilterStrip } from "@/components/camera/filter-strip";
import { GuestNameModal } from "@/components/camera/guest-name-modal";
import { LiveClockBadge } from "@/components/camera/live-clock-badge";

const CaptureReviewModal = dynamic(
  () => import("@/components/camera/capture-review-modal").then((m) => m.CaptureReviewModal),
  { ssr: false }
);
const MyRollModal = dynamic(
  () => import("@/components/camera/my-roll-modal").then((m) => m.MyRollModal),
  { ssr: false }
);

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

function readVideoDurationSeconds(file: Blob): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    let settled = false;
    const finish = (value: number | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      URL.revokeObjectURL(url);
      resolve(value);
    };
    const timer = window.setTimeout(() => finish(null), 2500);
    video.onloadedmetadata = () => {
      finish(Number.isFinite(video.duration) ? video.duration : null);
    };
    video.onerror = () => finish(null);
    video.src = url;
  });
}

function loadImageFromFile(
  file: Blob,
  maxEdge: number
): Promise<HTMLImageElement | HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const longest = Math.max(img.naturalWidth, img.naturalHeight);
      if (longest > maxEdge) {
        const scale = maxEdge / longest;
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas);
          return;
        }
      }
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
  const [rawPickedImage, setRawPickedImage] = useState<HTMLImageElement | HTMLCanvasElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const profileRef = useRef(getAdaptiveCameraProfile());
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const compositeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const compositeCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const rendererRef = useRef<CameraFilterRenderer | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isRecordingRef = useRef(false);
  isRecordingRef.current = isRecording;
  const isViewfinderPausedRef = useRef(false);
  isViewfinderPausedRef.current = isRollOpen || Boolean(pendingCapture) || isNameOpen;
  const uploadInFlightRef = useRef(false);
  const captureInFlightRef = useRef(false);
  const cameraRequestIdRef = useRef(0);
  const isMountedRef = useRef(true);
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

  // Lock document scroll so /camera behaves like a native camera app on every device
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevOverscroll = body.style.overscrollBehavior;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    body.style.overscrollBehavior = "none";
    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      body.style.overscrollBehavior = prevOverscroll;
    };
  }, []);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(
    async (facing: "environment" | "user") => {
      const requestId = ++cameraRequestIdRef.current;
      stopCameraStream();
      setCameraState("loading");
      setCameraError(null);

      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setCameraState("error");
        setCameraError("Browser tidak mendukung kamera langsung. Gunakan tombol Galeri di bawah.");
        return;
      }

      try {
        const profile = profileRef.current;
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facing },
            width: { ideal: profile.idealWidth },
            height: { ideal: profile.idealHeight },
          },
          audio: false,
        });
        if (!isMountedRef.current || requestId !== cameraRequestIdRef.current || document.hidden) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) {
          videoTrack.onended = () => {
            if (!isMountedRef.current) return;
            setCameraState("error");
            setCameraError(
              "Koneksi kamera terputus. Buka kembali aplikasi atau pilih foto/video dari Galeri."
            );
          };
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        if (isMountedRef.current && requestId === cameraRequestIdRef.current) {
          setCameraState("ready");
        }
      } catch {
        if (!isMountedRef.current || requestId !== cameraRequestIdRef.current) return;
        setCameraState("error");
        setCameraError(
          "Izin kamera belum aktif atau tidak tersedia. Anda tetap dapat mengunggah foto/video dari Galeri."
        );
      }
    },
    [stopCameraStream]
  );

  useEffect(() => {
    isMountedRef.current = true;
    void startCamera(facingMode);
    return () => {
      isMountedRef.current = false;
      cameraRequestIdRef.current += 1;
      stopCameraStream();
    };
  }, [facingMode, startCamera, stopCameraStream]);

  useEffect(() => {
    if (!canvasRef.current) return;
    const renderer = new CameraFilterRenderer(canvasRef.current);
    rendererRef.current = renderer;

    let rafId = 0;
    const startTs = performance.now();
    const minFrameMs = 1000 / profileRef.current.targetFps;
    let lastDrawTs = 0;

    const renderLoop = (nowTs: number) => {
      rafId = window.requestAnimationFrame(renderLoop);
      if (document.hidden || isViewfinderPausedRef.current) return;
      if (nowTs - lastDrawTs < minFrameMs) return;

      const video = videoRef.current;
      if (video && video.readyState >= 2 && video.videoWidth > 0 && rendererRef.current) {
        lastDrawTs = nowTs;
        const cfg = filterRef.current;
        rendererRef.current.renderSource(video, {
          filterId: cfg.activeFilter,
          intensity: cfg.intensity,
          dateStamp: false,
          mirror: cfg.facingMode === "user",
          timeSeconds: (nowTs - startTs) / 1000,
        });

        // Copy filtered frame to composite canvas ONLY while actively recording video
        if (isRecordingRef.current && compositeCanvasRef.current && canvasRef.current) {
          const comp = compositeCanvasRef.current;
          if (comp.width !== canvasRef.current.width || comp.height !== canvasRef.current.height) {
            comp.width = canvasRef.current.width;
            comp.height = canvasRef.current.height;
            compositeCtxRef.current = comp.getContext("2d");
          }
          const ctx = compositeCtxRef.current ?? comp.getContext("2d");
          if (ctx) {
            compositeCtxRef.current = ctx;
            ctx.drawImage(canvasRef.current, 0, 0);
            if (cfg.dateStamp) {
              drawDateStampOverlay(ctx, comp.width, comp.height, formatRetroDateStamp());
            }
          }
        }
      }
    };

    rafId = window.requestAnimationFrame(renderLoop);
    return () => {
      window.cancelAnimationFrame(rafId);
      chunksRef.current = [];
      compositeCtxRef.current = null;
      renderer.dispose();
      rendererRef.current = null;
      disposeOffscreenFilterRenderer();
    };
  }, []);

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    setIsRecording(false);
  }, []);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (isRecordingRef.current) {
          stopRecording();
        }
        cameraRequestIdRef.current += 1;
        stopCameraStream();
      } else {
        void startCamera(filterRef.current.facingMode);
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [startCamera, stopCameraStream, stopRecording]);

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

  const pendingPreviewUrlRef = useRef<string | null>(null);
  pendingPreviewUrlRef.current = pendingCapture?.previewUrl ?? null;

  useEffect(() => {
    return () => {
      if (pendingPreviewUrlRef.current) {
        URL.revokeObjectURL(pendingPreviewUrlRef.current);
      }
    };
  }, []);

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
    if (captureInFlightRef.current) return;
    if (quota.photosUsed >= quota.photosLimit) {
      showToastError(`Kuota foto penuh (${quota.photosLimit}/${quota.photosLimit}). Hapus foto di Rol Saya.`);
      return;
    }
    const video = videoRef.current;
    if (!video || video.readyState < 2) {
      showToastError("Kamera belum siap. Coba lagi atau pilih dari Galeri.");
      return;
    }

    captureInFlightRef.current = true;
    setFlashActive(true);
    window.setTimeout(() => setFlashActive(false), 160);

    try {
      const profile = profileRef.current;
      const blob = await exportFilteredPhotoBlob(
        video,
        {
          filterId: activeFilter,
          intensity,
          dateStamp,
          mirror: facingMode === "user",
          timeSeconds: performance.now() / 1000,
        },
        profile.jpegQuality,
        profile.maxExportEdge
      );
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
    } finally {
      captureInFlightRef.current = false;
    }
  };

  const handleStartRecording = async () => {
    if (quota.videosUsed >= quota.videosLimit) {
      showToastError(`Kuota video penuh (${quota.videosLimit}/${quota.videosLimit}). Hapus video di Rol Saya.`);
      return;
    }
    const viewCanvas = canvasRef.current;
    const compCanvas = compositeCanvasRef.current;
    if (!viewCanvas || viewCanvas.width === 0 || viewCanvas.height === 0) {
      showToastError("Kamera belum siap untuk merekam video.");
      return;
    }
    const sourceCanvas = compCanvas || viewCanvas;
    if (!sourceCanvas || typeof sourceCanvas.captureStream !== "function") {
      showToastError("Browser ini tidak mendukung perekaman video berfilter. Gunakan tombol Galeri.");
      return;
    }

    let micStream: MediaStream | null = null;
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
    } catch {
      micStream = null;
    }

    try {
      // Synchronously prime the composite canvas with the current frame before captureStream()
      if (compCanvas) {
        compCanvas.width = viewCanvas.width;
        compCanvas.height = viewCanvas.height;
        const compCtx = compCanvas.getContext("2d");
        if (compCtx) {
          compositeCtxRef.current = compCtx;
          compCtx.drawImage(viewCanvas, 0, 0);
          if (filterRef.current.dateStamp) {
            drawDateStampOverlay(compCtx, compCanvas.width, compCanvas.height, formatRetroDateStamp());
          }
        }
      }

      isRecordingRef.current = true;
      const profile = profileRef.current;
      const canvasStream = sourceCanvas.captureStream(profile.targetFps);
      const audioTracks = micStream?.getAudioTracks() ?? [];
      const combined = new MediaStream([...canvasStream.getVideoTracks(), ...audioTracks]);

      const mimeType = getSupportedVideoMimeType();
      let recorder: MediaRecorder;
      try {
        recorder = mimeType
          ? new MediaRecorder(combined, {
              mimeType,
              videoBitsPerSecond: profile.videoBitsPerSecond,
            })
          : new MediaRecorder(combined, {
              videoBitsPerSecond: profile.videoBitsPerSecond,
            });
      } catch {
        recorder = mimeType
          ? new MediaRecorder(combined, { mimeType })
          : new MediaRecorder(combined);
      }

      chunksRef.current = [];
      recorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) chunksRef.current.push(evt.data);
      };
      recorder.onstop = () => {
        isRecordingRef.current = false;
        canvasStream.getVideoTracks().forEach((t) => t.stop());
        micStream?.getTracks().forEach((t) => t.stop());
        const finalMime = (mimeType || recorder.mimeType || "video/webm").split(";")[0];
        const blob = new Blob(chunksRef.current, { type: finalMime });
        chunksRef.current = [];
        if (compositeCanvasRef.current) {
          compositeCanvasRef.current.width = 0;
          compositeCanvasRef.current.height = 0;
        }
        compositeCtxRef.current = null;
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
      recorder.start(1000);
      setIsRecording(true);
    } catch {
      isRecordingRef.current = false;
      micStream?.getTracks().forEach((t) => t.stop());
      showToastError("Gagal memulai perekaman video.");
    }
  };

  const handleGalleryPick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (file.size === 0) {
      showToastError("File kosong tidak dapat diunggah.");
      return;
    }
    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
      showToastError("Format file tidak didukung. Pilih foto atau video.");
      return;
    }

    if (file.type.startsWith("video/")) {
      if (quota.videosUsed >= quota.videosLimit) {
        showToastError(`Kuota video penuh (${quota.videosLimit}/${quota.videosLimit}).`);
        return;
      }
      if (!isAllowedMimeForType(file.type, "video")) {
        showToastError("Format video tidak didukung.");
        return;
      }
      if (file.size > MAX_VIDEO_BYTES) {
        showToastError("Ukuran video maksimal 250 MB.");
        return;
      }
      const duration = await readVideoDurationSeconds(file);
      if (duration !== null && duration > MAX_VIDEO_DURATION_SECONDS + 0.5) {
        showToastError("Durasi video maksimal 3 menit per video.");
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
      const profile = profileRef.current;
      const img = await loadImageFromFile(file, profile.maxExportEdge);
      setRawPickedImage(img);
      const filteredBlob = await exportFilteredPhotoBlob(
        img,
        {
          filterId: activeFilter,
          intensity,
          dateStamp,
          mirror: false,
          timeSeconds: 0,
        },
        profile.jpegQuality,
        profile.maxExportEdge
      );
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
    try {
      const profile = profileRef.current;
      const blob = await exportFilteredPhotoBlob(
        rawPickedImage,
        {
          filterId,
          intensity,
          dateStamp,
          mirror: false,
          timeSeconds: 0,
        },
        profile.jpegQuality,
        profile.maxExportEdge
      );
      setActiveFilter(filterId);
      setReviewWithUrl({
        mediaType: "photo",
        blob,
        mimeType: "image/jpeg",
        filterPreset: filterId,
        allowRefilter: true,
      });
    } catch {
      showToastError("Gagal menerapkan filter baru. Coba ulangi.");
    }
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
    if (uploadInFlightRef.current) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setUploadError("Anda sedang offline. Periksa koneksi internet lalu coba simpan lagi.");
      return;
    }

    uploadInFlightRef.current = true;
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
        if (initRes.status === 429) {
          setUploadError(
            "Server sedang sibuk menerima banyak kiriman tamu. Tunggu beberapa detik lalu klik Simpan lagi."
          );
          return;
        }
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
          ? "Video berhasil disimpan ke Google Drive."
          : "Foto berhasil disimpan ke Google Drive."
      );
    } catch {
      setUploadError(
        "Server tidak dapat dijangkau atau koneksi internet terputus. Pastikan koneksi aktif lalu coba lagi."
      );
    } finally {
      uploadInFlightRef.current = false;
      setIsUploading(false);
    }
  };

  const handleSaveGuestName = async (name: string | null): Promise<boolean> => {
    try {
      const res = await fetch("/api/moments/session", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestName: name }),
      });
      if (!res.ok) {
        showToastError("Gagal menyimpan nama tamu.");
        return false;
      }
      const data = await safeJson<{ guestName?: string | null }>(res);
      setGuestName(data?.guestName ?? null);
      showToastSuccess(data?.guestName ? `Nama tamu diatur ke ${data.guestName}.` : "Nama tamu dikosongkan.");
      return true;
    } catch {
      showToastError("Koneksi terputus saat menyimpan nama tamu.");
      return false;
    }
  };

  const handleDeleteRollItem = async (item: GuestMediaItemDto) => {
    try {
      const res = await fetch(`/api/moments/media/${item.id}`, { method: "DELETE" });
      const data = await safeJson<{ message?: string; quota?: GuestQuota | null }>(res);
      if (!res.ok) {
        showToastError(data?.message || "Gagal menghapus item.");
        return;
      }
      setItems((prev) => prev.filter((it) => it.id !== item.id));
      if (data?.quota) setQuota(data.quota);
      showToastSuccess("Item dihapus dan kuota kembali.");
    } catch {
      showToastError("Koneksi terputus saat menghapus item.");
    }
  };

  const lastThumb = items.find((i) => i.mediaType === "photo");
  const [thumbFailed, setThumbFailed] = useState(false);

  useEffect(() => {
    setThumbFailed(false);
  }, [lastThumb?.id]);

  return (
    <div className="fixed inset-0 h-[100dvh] w-full overflow-hidden overscroll-none bg-[#141210] text-[#FAF8F5] flex flex-col select-none">
      <header className="px-3 sm:px-5 py-2 flex items-center justify-between gap-2 border-b border-[#2C2620] shrink-0">
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-bold tracking-tight text-[#FAF8F5] leading-tight truncate">
            Kamera Tamu
          </h1>
          <p className="text-[11px] font-mono tabular-nums text-[#E6DFD3] truncate">
            Foto {quota.photosUsed}/{quota.photosLimit} • Video {quota.videosUsed}/{quota.videosLimit}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setDateStamp((prev) => !prev)}
            aria-pressed={dateStamp}
            aria-label="Toggle cap waktu"
            title="Cap Waktu (Jam)"
            className={`h-11 w-11 sm:w-auto sm:px-3 inline-flex items-center justify-center gap-1.5 rounded-full text-xs font-semibold border transition-colors shrink-0 ${
              dateStamp
                ? "bg-[#8C3B2B] text-white border-[#8C3B2B]"
                : "bg-[#221E1A] text-[#E6DFD3] border-[#3A332C] hover:border-[#C29B52]"
            }`}
          >
            <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Jam</span>
          </button>

          <button
            type="button"
            onClick={() => setIsNameOpen(true)}
            className="h-11 inline-flex items-center gap-1.5 rounded-full bg-[#221E1A] hover:bg-[#312B25] border border-[#3A332C] px-3 text-xs font-semibold text-[#FAF8F5] transition-colors shrink-0"
            aria-label="Atur nama tamu"
          >
            <User className="w-3.5 h-3.5 text-[#C29B52] shrink-0" aria-hidden="true" />
            <span className="max-w-[112px] sm:max-w-[150px] truncate">
              {guestName || "Nama"}
            </span>
          </button>
        </div>
      </header>

      {!driveReady ? (
        <div className="bg-[#92400E] text-[#FEF3C7] text-xs px-3 py-1.5 text-center shrink-0 leading-snug">
          Drive belum terhubung. Anda tetap bisa mencoba filter dan pratinjau kamera.
        </div>
      ) : null}

      <main className="flex-1 min-h-0 w-full flex flex-col [@media(max-height:500px)_and_(orientation:landscape)]:flex-row overflow-hidden">
        <div className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden bg-[#0E0C0A]">
          <div className="flex-1 min-h-0 min-w-0 relative flex items-center justify-center sm:p-2.5 bg-[#0E0C0A]">
            <div className="relative w-full h-full sm:max-w-[920px] sm:rounded-2xl overflow-hidden bg-[#0E0C0A] sm:border sm:border-[#2C2620] flex items-center justify-center">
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
                <LiveClockBadge
                  positionClass={activeFilter !== "asli" ? "top-3" : "bottom-3"}
                />
              ) : null}

              {isRecording ? (
                <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-[#991B1B] text-white text-xs font-mono font-bold px-3 py-1 tabular-nums">
                  <span className="h-2 w-2 rounded-full bg-white animate-pulse" aria-hidden="true" />
                  REC {formatDurationClock(recordSeconds)} / {formatDurationClock(MAX_VIDEO_DURATION_SECONDS)}
                </span>
              ) : null}

              {flashActive ? (
                <div className="pointer-events-none absolute inset-0 bg-white/85" aria-hidden="true" />
              ) : null}

              {cameraState !== "ready" ? (
                <div className="p-4 text-center space-y-2.5 max-w-xs">
                  <Camera className="w-8 h-8 sm:w-10 sm:h-10 text-[#C29B52] mx-auto" aria-hidden="true" />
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
                    <ImagePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Pilih dari Galeri</span>
                  </button>
                </div>
              ) : null}

              {activeFilter !== "asli" ? (
                <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 bg-[#141210]/80 backdrop-blur-sm border border-[#3A332C] rounded-full px-3 py-1 flex items-center gap-2 w-[min(240px,84%)]">
                  <SlidersHorizontal
                    className="w-3.5 h-3.5 text-[#C29B52] shrink-0"
                    aria-hidden="true"
                  />
                  <label htmlFor="camera-filter-intensity" className="sr-only">
                    Intensitas Filter
                  </label>
                  <input
                    id="camera-filter-intensity"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={Math.round(intensity * 100)}
                    onChange={(e) => setIntensity(Number(e.target.value) / 100)}
                    className="flex-1 min-w-0 accent-[#C29B52] cursor-pointer"
                  />
                  <span className="text-[11px] font-mono tabular-nums text-[#E6DFD3] w-8 text-right shrink-0">
                    {Math.round(intensity * 100)}%
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          <div className="shrink-0 bg-[#141210] border-t border-[#2C2620] px-3 sm:px-4 py-1.5">
            <div className="max-w-[920px] w-full mx-auto">
              <FilterStrip
                activeFilter={activeFilter}
                onSelectFilter={setActiveFilter}
              />
            </div>
          </div>
        </div>

        <div className="shrink-0 bg-[#141210] px-3 sm:px-4 pt-1 pb-safe [@media(max-height:500px)_and_(orientation:landscape)]:border-l [@media(max-height:500px)_and_(orientation:landscape)]:border-[#2C2620] [@media(max-height:500px)_and_(orientation:landscape)]:w-[136px] [@media(max-height:500px)_and_(orientation:landscape)]:px-2 [@media(max-height:500px)_and_(orientation:landscape)]:py-2 [@media(max-height:500px)_and_(orientation:landscape)]:flex [@media(max-height:500px)_and_(orientation:landscape)]:flex-col [@media(max-height:500px)_and_(orientation:landscape)]:items-center [@media(max-height:500px)_and_(orientation:landscape)]:justify-between">
          <div className="max-w-[920px] w-full mx-auto flex flex-col gap-1.5 [@media(max-height:500px)_and_(orientation:landscape)]:h-full [@media(max-height:500px)_and_(orientation:landscape)]:justify-between [@media(max-height:500px)_and_(orientation:landscape)]:items-center">
            <div className="flex items-center justify-center gap-1.5">
              <button
                type="button"
                disabled={isRecording}
                onClick={() => setMode("photo")}
                className={`min-h-[38px] sm:min-h-[40px] inline-flex items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                  mode === "photo"
                    ? "bg-[#C29B52] text-[#141210]"
                    : "bg-[#221E1A] text-[#E6DFD3] hover:bg-[#312B25]"
                }`}
              >
                <Camera className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Foto</span>
              </button>
              <button
                type="button"
                disabled={isRecording}
                onClick={() => setMode("video")}
                className={`min-h-[38px] sm:min-h-[40px] inline-flex items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                  mode === "video"
                    ? "bg-[#C29B52] text-[#141210]"
                    : "bg-[#221E1A] text-[#E6DFD3] hover:bg-[#312B25]"
                }`}
              >
                <Film className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Video</span>
              </button>
            </div>

            <div className="grid grid-cols-3 items-center gap-2 pb-1 [@media(max-height:500px)_and_(orientation:landscape)]:flex [@media(max-height:500px)_and_(orientation:landscape)]:flex-col [@media(max-height:500px)_and_(orientation:landscape)]:items-center [@media(max-height:500px)_and_(orientation:landscape)]:justify-around [@media(max-height:500px)_and_(orientation:landscape)]:flex-1 [@media(max-height:500px)_and_(orientation:landscape)]:w-full [@media(max-height:500px)_and_(orientation:landscape)]:pb-0">
              <button
                type="button"
                onClick={() => setIsRollOpen(true)}
                className="justify-self-start [@media(max-height:500px)_and_(orientation:landscape)]:order-2 inline-flex flex-col items-center gap-0.5 text-[#E6DFD3] hover:text-white transition-colors"
                aria-label={`Buka Rol Saya (${items.length} file)`}
              >
                <span className="h-11 w-11 rounded-xl bg-[#221E1A] hover:bg-[#312B25] border border-[#3A332C] flex items-center justify-center overflow-hidden relative">
                  {lastThumb && !thumbFailed ? (
                    <Image
                      src={lastThumb.previewUrl}
                      alt="Foto terakhir Anda"
                      width={44}
                      height={44}
                      unoptimized
                      onError={() => setThumbFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Images className="w-4 h-4 sm:w-5 sm:h-5 text-[#E6DFD3]" aria-hidden="true" />
                  )}
                  {items.length > 0 ? (
                    <span className="absolute top-0.5 right-0.5 rounded-full bg-[#8C3B2B] text-white text-[11px] font-bold font-mono tabular-nums px-1.5 leading-tight">
                      {items.length}
                    </span>
                  ) : null}
                </span>
                <span className="text-[11px] font-medium leading-none">Rol</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (mode === "photo") {
                    void handleCapturePhoto();
                  } else if (isRecording) {
                    stopRecording();
                  } else {
                    void handleStartRecording();
                  }
                }}
                aria-label={
                  mode === "photo"
                    ? "Ambil foto"
                    : isRecording
                    ? "Hentikan rekaman video"
                    : "Mulai rekam video"
                }
                className="justify-self-center [@media(max-height:500px)_and_(orientation:landscape)]:order-1 h-[62px] w-[62px] sm:h-[68px] sm:w-[68px] [@media(max-height:500px)_and_(orientation:landscape)]:h-[60px] [@media(max-height:500px)_and_(orientation:landscape)]:w-[60px] rounded-full border-4 border-[#FAF8F5] flex items-center justify-center transition-transform active:scale-95 shrink-0"
              >
                {mode === "photo" ? (
                  <span className="h-[46px] w-[46px] sm:h-[50px] sm:w-[50px] [@media(max-height:500px)_and_(orientation:landscape)]:h-[44px] [@media(max-height:500px)_and_(orientation:landscape)]:w-[44px] rounded-full bg-[#FAF8F5]" />
                ) : isRecording ? (
                  <Square className="w-6 h-6 fill-[#DC2626] text-[#DC2626]" aria-hidden="true" />
                ) : (
                  <span className="h-[46px] w-[46px] sm:h-[50px] sm:w-[50px] [@media(max-height:500px)_and_(orientation:landscape)]:h-[44px] [@media(max-height:500px)_and_(orientation:landscape)]:w-[44px] rounded-full bg-[#8C3B2B]" />
                )}
              </button>

              <div className="justify-self-end [@media(max-height:500px)_and_(orientation:landscape)]:order-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex flex-col items-center gap-0.5 text-[#E6DFD3] hover:text-white transition-colors"
                  aria-label="Pilih foto atau video dari galeri"
                  title="Pilih dari Galeri"
                >
                  <span className="h-11 w-11 rounded-xl bg-[#221E1A] hover:bg-[#312B25] border border-[#3A332C] flex items-center justify-center">
                    <ImagePlus className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-medium leading-none">Galeri</span>
                </button>
                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() =>
                    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"))
                  }
                  className="inline-flex flex-col items-center gap-0.5 text-[#E6DFD3] hover:text-white transition-colors disabled:opacity-50"
                  aria-label="Ganti kamera depan atau belakang"
                  title="Balik Kamera"
                >
                  <span className="h-11 w-11 rounded-xl bg-[#221E1A] hover:bg-[#312B25] border border-[#3A332C] flex items-center justify-center">
                    <SwitchCamera className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-medium leading-none">Balik</span>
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
        </div>
      </main>

      <GuestNameModal
        isOpen={isNameOpen}
        initialName={guestName}
        onClose={() => setIsNameOpen(false)}
        onSave={handleSaveGuestName}
      />

      {pendingCapture ? (
        <CaptureReviewModal
          capture={pendingCapture}
          isUploading={isUploading}
          uploadProgress={uploadProgress}
          uploadError={uploadError}
          onDiscard={handleDiscardCapture}
          onSave={handleSaveCapture}
          onRefilterPhoto={handleRefilterPhoto}
        />
      ) : null}

      {isRollOpen ? (
        <MyRollModal
          isOpen={isRollOpen}
          onClose={() => setIsRollOpen(false)}
          items={items}
          quota={quota}
          onDeleteItem={handleDeleteRollItem}
        />
      ) : null}
    </div>
  );
}
