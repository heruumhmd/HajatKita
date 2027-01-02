import {
  CAMERA_FILTER_MAP,
  type CameraFilterId,
  formatRetroDateStamp,
} from "@/lib/camera-filters";

export interface FilterRenderOptions {
  filterId: CameraFilterId;
  intensity: number; // 0 to 1
  dateStamp: boolean;
  mirror: boolean;
  timeSeconds: number;
}

type DrawableSource = HTMLVideoElement | HTMLImageElement | HTMLCanvasElement;

const VERTEX_SHADER = `
attribute vec2 a_position;
attribute vec2 a_texCoord;
varying vec2 v_texCoord;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
  v_texCoord = a_texCoord;
}
`;

// Real-time analog film emulation fragment shader (exposure, lifted-black fade,
// temperature/tint, split-toning, warm highlight halation, monochrome mix,
// luminance-weighted film grain, lens vignette, and intensity blend).
const FRAGMENT_SHADER = `
precision mediump float;
varying vec2 v_texCoord;
uniform sampler2D u_image;
uniform float u_mirror;
uniform float u_intensity;
uniform float u_exposure;
uniform float u_contrast;
uniform float u_saturation;
uniform float u_temperature;
uniform float u_tint;
uniform vec3 u_shadowTint;
uniform vec3 u_highlightTint;
uniform float u_grain;
uniform float u_vignette;
uniform float u_halation;
uniform float u_monochrome;
uniform float u_fade;
uniform float u_time;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 uv = v_texCoord;
  if (u_mirror > 0.5) {
    uv.x = 1.0 - uv.x;
  }

  vec3 orig = texture2D(u_image, uv).rgb;
  vec3 color = orig;

  // Exposure
  color *= pow(2.0, u_exposure);

  // Subtle highlight halation (warm red-amber bleed)
  if (u_halation > 0.001) {
    vec2 off = vec2(0.0045, 0.0045);
    vec3 b1 = texture2D(u_image, clamp(uv + vec2(off.x, 0.0), 0.0, 1.0)).rgb;
    vec3 b2 = texture2D(u_image, clamp(uv - vec2(off.x, 0.0), 0.0, 1.0)).rgb;
    vec3 b3 = texture2D(u_image, clamp(uv + vec2(0.0, off.y), 0.0, 1.0)).rgb;
    vec3 b4 = texture2D(u_image, clamp(uv - vec2(0.0, off.y), 0.0, 1.0)).rgb;
    vec3 blur = (b1 + b2 + b3 + b4) * 0.25;
    float lumBlur = dot(blur, vec3(0.299, 0.587, 0.114));
    float hlMask = smoothstep(0.58, 0.96, lumBlur);
    color += vec3(1.0, 0.34, 0.12) * hlMask * u_halation * 0.55;
  }

  // Temperature & tint
  color.r += u_temperature * 0.24;
  color.b -= u_temperature * 0.22;
  color.g -= u_tint * 0.14;
  color.r += u_tint * 0.07;
  color.b += u_tint * 0.07;

  // Split toning (shadows vs highlights)
  float lum = dot(clamp(color, 0.0, 1.0), vec3(0.299, 0.587, 0.114));
  color += u_shadowTint * (1.0 - smoothstep(0.0, 0.58, lum));
  color += u_highlightTint * smoothstep(0.42, 1.0, lum);

  // Analog contrast & lifted blacks (film fade)
  color = (color - 0.5) * u_contrast + 0.5;
  color = mix(color, color * (1.0 - u_fade) + vec3(u_fade * 0.95), 0.85);

  // Monochrome or saturation grading
  float gray = dot(clamp(color, 0.0, 1.0), vec3(0.299, 0.587, 0.114));
  if (u_monochrome > 0.5) {
    color = vec3(gray);
  } else {
    color = mix(vec3(gray), color, u_saturation);
  }

  // Organic luminance-weighted film grain
  if (u_grain > 0.001) {
    float n = hash12(uv * 512.0 + fract(u_time * 17.3) * 100.0) - 0.5;
    float gWeight = 1.0 - abs(gray - 0.45) * 0.9;
    color += vec3(n * u_grain * gWeight);
  }

  // Soft optical vignette
  if (u_vignette > 0.001) {
    float dist = distance(v_texCoord, vec2(0.5, 0.5));
    float vig = 1.0 - smoothstep(0.38, 0.82, dist) * u_vignette;
    color *= vig;
  }

  color = clamp(color, 0.0, 1.0);
  gl_FragColor = vec4(mix(orig, color, clamp(u_intensity, 0.0, 1.0)), 1.0);
}
`;

export function drawDateStampOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  dateText: string
): void {
  const fontSize = Math.max(14, Math.round(Math.min(width, height) * 0.042));
  const padX = Math.round(width * 0.045);
  const padY = Math.round(height * 0.045);

  ctx.save();
  ctx.font = `700 ${fontSize}px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  ctx.shadowColor = "rgba(255, 102, 24, 0.85)";
  ctx.shadowBlur = Math.max(4, Math.round(fontSize * 0.35));
  ctx.fillStyle = "#FF8B3D";
  ctx.fillText(dateText, width - padX, height - padY);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#FFB46A";
  ctx.fillText(dateText, width - padX, height - padY);
  ctx.restore();
}

function getSourceDimensions(source: DrawableSource): { width: number; height: number } {
  if (source instanceof HTMLVideoElement) {
    return { width: source.videoWidth || 0, height: source.videoHeight || 0 };
  }
  if (source instanceof HTMLImageElement) {
    return { width: source.naturalWidth || source.width || 0, height: source.naturalHeight || source.height || 0 };
  }
  return { width: source.width || 0, height: source.height || 0 };
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export class CameraFilterRenderer {
  private canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private ctx2d: CanvasRenderingContext2D | null = null;
  private program: WebGLProgram | null = null;
  private texture: WebGLTexture | null = null;
  private posBuffer: WebGLBuffer | null = null;
  private texBuffer: WebGLBuffer | null = null;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private usingFallback = false;
  private texWidth = 0;
  private texHeight = 0;
  private lastFilterKey = "";
  private handleContextLost: (event: Event) => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.handleContextLost = (event: Event) => {
      event.preventDefault();
      this.switchToFallback();
    };
    this.initWebGL();
  }

  public isWebGLActive(): boolean {
    return !this.usingFallback && this.gl !== null && this.program !== null;
  }

  private initWebGL(): void {
    try {
      const gl = this.canvas.getContext("webgl", {
        preserveDrawingBuffer: false,
        antialias: false,
        alpha: false,
      });
      if (!gl) {
        this.switchToFallback();
        return;
      }

      const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      if (!vs || !fs) {
        this.switchToFallback();
        return;
      }

      const program = gl.createProgram();
      if (!program) {
        this.switchToFallback();
        return;
      }
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);

      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        this.switchToFallback();
        return;
      }

      gl.useProgram(program);

      const posBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW
      );
      const aPos = gl.getAttribLocation(program, "a_position");
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      const texBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, texBuffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([0, 1, 1, 1, 0, 0, 1, 0]),
        gl.STATIC_DRAW
      );
      const aTex = gl.getAttribLocation(program, "a_texCoord");
      gl.enableVertexAttribArray(aTex);
      gl.vertexAttribPointer(aTex, 2, gl.FLOAT, false, 0, 0);

      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      const uniformNames = [
        "u_image",
        "u_mirror",
        "u_intensity",
        "u_exposure",
        "u_contrast",
        "u_saturation",
        "u_temperature",
        "u_tint",
        "u_shadowTint",
        "u_highlightTint",
        "u_grain",
        "u_vignette",
        "u_halation",
        "u_monochrome",
        "u_fade",
        "u_time",
      ];
      for (const name of uniformNames) {
        this.uniforms[name] = gl.getUniformLocation(program, name);
      }

      this.gl = gl;
      this.program = program;
      this.texture = texture;
      this.posBuffer = posBuffer;
      this.texBuffer = texBuffer;
      this.usingFallback = false;
      this.canvas.addEventListener("webglcontextlost", this.handleContextLost, false);
    } catch {
      this.switchToFallback();
    }
  }

  private switchToFallback(): void {
    this.usingFallback = true;
    this.gl = null;
    this.program = null;
    this.ctx2d = this.canvas.getContext("2d");
  }

  public renderSource(source: DrawableSource, options: FilterRenderOptions): void {
    const dims = getSourceDimensions(source);
    if (dims.width === 0 || dims.height === 0) return;

    if (this.canvas.width !== dims.width || this.canvas.height !== dims.height) {
      this.canvas.width = dims.width;
      this.canvas.height = dims.height;
    }

    const preset = CAMERA_FILTER_MAP[options.filterId] ?? CAMERA_FILTER_MAP.asli;

    if (!this.usingFallback && this.gl && this.program && this.texture) {
      const gl = this.gl;
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.useProgram(this.program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      if (this.texWidth !== dims.width || this.texHeight !== dims.height) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        this.texWidth = dims.width;
        this.texHeight = dims.height;
      } else {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
      }

      const u = preset.uniforms;
      const filterKey = `${options.filterId}:${options.intensity.toFixed(3)}:${options.mirror ? 1 : 0}`;
      if (this.lastFilterKey !== filterKey) {
        gl.uniform1i(this.uniforms.u_image, 0);
        gl.uniform1f(this.uniforms.u_mirror, options.mirror ? 1 : 0);
        gl.uniform1f(this.uniforms.u_intensity, options.intensity);
        gl.uniform1f(this.uniforms.u_exposure, u.exposure);
        gl.uniform1f(this.uniforms.u_contrast, u.contrast);
        gl.uniform1f(this.uniforms.u_saturation, u.saturation);
        gl.uniform1f(this.uniforms.u_temperature, u.temperature);
        gl.uniform1f(this.uniforms.u_tint, u.tint);
        gl.uniform3f(this.uniforms.u_shadowTint, u.shadowTint[0], u.shadowTint[1], u.shadowTint[2]);
        gl.uniform3f(
          this.uniforms.u_highlightTint,
          u.highlightTint[0],
          u.highlightTint[1],
          u.highlightTint[2]
        );
        gl.uniform1f(this.uniforms.u_grain, u.grain);
        gl.uniform1f(this.uniforms.u_vignette, u.vignette);
        gl.uniform1f(this.uniforms.u_halation, u.halation);
        gl.uniform1f(this.uniforms.u_monochrome, u.monochrome);
        gl.uniform1f(this.uniforms.u_fade, u.fade);
        this.lastFilterKey = filterKey;
      }
      if (u.grain > 0) {
        gl.uniform1f(this.uniforms.u_time, options.timeSeconds);
      }

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return;
    }

    const ctx = this.ctx2d ?? this.canvas.getContext("2d");
    if (!ctx) return;
    this.ctx2d = ctx;
    const { width, height } = this.canvas;
    ctx.save();
    ctx.clearRect(0, 0, width, height);
    ctx.filter = options.intensity > 0.05 ? preset.cssFilterFallback : "none";
    if (options.mirror) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(source, 0, 0, width, height);
    ctx.restore();

    if (preset.uniforms.vignette > 0.01 && options.intensity > 0.05) {
      const grad = ctx.createRadialGradient(
        width / 2,
        height / 2,
        Math.min(width, height) * 0.34,
        width / 2,
        height / 2,
        Math.max(width, height) * 0.72
      );
      grad.addColorStop(0, "rgba(0,0,0,0)");
      grad.addColorStop(
        1,
        `rgba(16,12,8,${(preset.uniforms.vignette * options.intensity * 0.75).toFixed(3)})`
      );
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }

    if (options.dateStamp) {
      drawDateStampOverlay(ctx, width, height, formatRetroDateStamp());
    }
  }

  public dispose(): void {
    this.canvas.removeEventListener("webglcontextlost", this.handleContextLost);
    if (this.gl) {
      if (this.texture) this.gl.deleteTexture(this.texture);
      if (this.posBuffer) this.gl.deleteBuffer(this.posBuffer);
      if (this.texBuffer) this.gl.deleteBuffer(this.texBuffer);
      if (this.program) this.gl.deleteProgram(this.program);
      this.gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
    this.gl = null;
    this.program = null;
    this.texture = null;
    this.posBuffer = null;
    this.texBuffer = null;
    this.ctx2d = null;
    this.texWidth = 0;
    this.texHeight = 0;
    this.lastFilterKey = "";
  }
}

let sharedOffscreenCanvas: HTMLCanvasElement | null = null;
let sharedOffscreenRenderer: CameraFilterRenderer | null = null;
let sharedExportCanvas: HTMLCanvasElement | null = null;

export function disposeOffscreenFilterRenderer(): void {
  sharedOffscreenRenderer?.dispose();
  sharedOffscreenRenderer = null;
  if (sharedOffscreenCanvas) {
    sharedOffscreenCanvas.width = 0;
    sharedOffscreenCanvas.height = 0;
    sharedOffscreenCanvas = null;
  }
  if (sharedExportCanvas) {
    sharedExportCanvas.width = 0;
    sharedExportCanvas.height = 0;
    sharedExportCanvas = null;
  }
}

export async function exportFilteredPhotoBlob(
  source: DrawableSource,
  options: FilterRenderOptions,
  quality = 0.88,
  maxEdge = 1600
): Promise<Blob> {
  const dims = getSourceDimensions(source);
  if (dims.width === 0 || dims.height === 0) {
    throw new Error("Sumber gambar belum siap untuk disimpan.");
  }

  const scale = Math.min(1, maxEdge / Math.max(dims.width, dims.height));
  const outW = Math.max(1, Math.round(dims.width * scale));
  const outH = Math.max(1, Math.round(dims.height * scale));

  if (!sharedOffscreenCanvas || !sharedOffscreenRenderer) {
    sharedOffscreenCanvas = document.createElement("canvas");
    sharedOffscreenRenderer = new CameraFilterRenderer(sharedOffscreenCanvas);
  }
  sharedOffscreenRenderer.renderSource(source, options);

  if (!sharedExportCanvas) {
    sharedExportCanvas = document.createElement("canvas");
  }
  sharedExportCanvas.width = outW;
  sharedExportCanvas.height = outH;
  const ctx = sharedExportCanvas.getContext("2d");
  if (!ctx) {
    throw new Error("Tidak dapat menyiapkan kanvas ekspor foto.");
  }
  ctx.drawImage(sharedOffscreenCanvas, 0, 0, outW, outH);
  if (options.dateStamp) {
    drawDateStampOverlay(ctx, outW, outH, formatRetroDateStamp());
  }

  return new Promise<Blob>((resolve, reject) => {
    sharedExportCanvas?.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Gagal mengonversi foto ke JPEG."));
        }
      },
      "image/jpeg",
      quality
    );
  });
}
