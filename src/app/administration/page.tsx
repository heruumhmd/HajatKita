"use client";

import React, { useState } from "react";
import { FileCheck2, CheckCircle2, ExternalLink, ChevronDown } from "lucide-react";
import { useWedding } from "@/context/wedding-context";
import { showToastSuccess, showToastInfo } from "@/lib/swal";
import { PageHeader } from "@/components/ui/page-header";

export default function AdministrationPage() {
  const { adminSteps, toggleAdminRequirement, requireAuth } = useWedding();

  const [openSteps, setOpenSteps] = useState<Record<string, boolean>>({
    "step-1": true,
    "step-2": true,
    "step-3": true,
    "step-4": true,
  });

  const toggleStep = (stepId: string) => {
    setOpenSteps((prev) => ({
      ...prev,
      [stepId]: !(prev[stepId] ?? true),
    }));
  };

  const totalReqs = adminSteps.flatMap((s) => s.requirements);
  const doneReqs = totalReqs.filter((r) => r.isDone).length;
  const percentDone = totalReqs.length > 0 ? Math.round((doneReqs / totalReqs.length) * 100) : 0;

  const handleToggleReq = (
    stepId: string,
    req: { id: string; title: string; isDone: boolean }
  ) => {
    if (!requireAuth()) return;
    toggleAdminRequirement(stepId, req.id);
    if (!req.isDone) {
      showToastSuccess(`Syarat KUA terpenuhi: "${req.title}".`);
    } else {
      showToastInfo(`Status berkas "${req.title}" dikembalikan.`);
    }
  };

  return (
    <div className="space-y-6 min-w-0">
      <PageHeader
        accent="success"
        icon={<FileCheck2 className="w-4 h-4" />}
        eyebrow="Legalitas Resmi"
        title="Administrasi & Berkas KUA"
        description="Panduan berurutan dari surat pengantar RT/RW, Puskesmas/Elsimil, hingga pendaftaran Kemenag."
        meta={
          <div className="w-full sm:w-56 bg-white px-4 py-2.5 rounded-xl border border-[#E6DFD3] shadow-editorial-sm">
            <div className="flex items-center justify-between text-xs font-semibold mb-1">
              <span className="text-[#57534E]">Kelengkapan</span>
              <span className="text-[#166534] font-bold font-mono tabular-nums">
                {percentDone}%
              </span>
            </div>
            <div className="w-full bg-[#F3EFE8] h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-[#166534] h-full rounded-full transition-[width] duration-300"
                style={{ width: `${percentDone}%` }}
              />
            </div>
            <span className="text-[11px] text-[#57534E] mt-1 block tabular-nums">
              {doneReqs} dari {totalReqs.length} berkas siap
            </span>
          </div>
        }
      />

      <div id="tour-admin-portals" className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <a
          href="https://simkah4.kemenag.go.id"
          target="_blank"
          rel="noreferrer"
          className="p-5 bg-white rounded-2xl border border-[#E6DFD3] hover:border-[#8C3B2B] transition-colors shadow-editorial-sm flex items-center justify-between gap-3 group min-w-0"
        >
          <div className="space-y-1 min-w-0">
            <span className="inline-block text-[11px] font-semibold text-[#166534] bg-[#ECFDF5] px-2.5 py-0.5 rounded-md">
              Kementerian Agama RI
            </span>
            <h2 className="text-sm sm:text-base font-bold text-[#1C1917] group-hover:text-[#8C3B2B] transition-colors">
              Portal SIMKAH 4.0 (Daftar Nikah Online)
            </h2>
            <p className="text-xs text-[#57534E] font-mono truncate">simkah4.kemenag.go.id</p>
          </div>
          <ExternalLink
            className="w-4 h-4 text-[#78716C] group-hover:text-[#8C3B2B] transition-colors shrink-0"
            aria-hidden="true"
          />
        </a>

        <a
          href="https://elsimil.bkkbn.go.id"
          target="_blank"
          rel="noreferrer"
          className="p-5 bg-white rounded-2xl border border-[#E6DFD3] hover:border-[#8C3B2B] transition-colors shadow-editorial-sm flex items-center justify-between gap-3 group min-w-0"
        >
          <div className="space-y-1 min-w-0">
            <span className="inline-block text-[11px] font-semibold text-[#8C3B2B] bg-[#F8ECE9] px-2.5 py-0.5 rounded-md">
              BKKBN Official
            </span>
            <h2 className="text-sm sm:text-base font-bold text-[#1C1917] group-hover:text-[#8C3B2B] transition-colors">
              Aplikasi Elsimil (Elektronik Siap Nikah)
            </h2>
            <p className="text-xs text-[#57534E] font-mono truncate">elsimil.bkkbn.go.id</p>
          </div>
          <ExternalLink
            className="w-4 h-4 text-[#78716C] group-hover:text-[#8C3B2B] transition-colors shrink-0"
            aria-hidden="true"
          />
        </a>
      </div>

      <div id="tour-admin-steps" className="space-y-4">
        {adminSteps.map((step) => {
          const stepDone = step.requirements.every((r) => r.isDone);
          const isOpen = openSteps[step.id] ?? true;

          return (
            <section
              key={step.id}
              className={`bg-white rounded-2xl p-5 sm:p-6 border shadow-editorial-sm space-y-4 ${
                stepDone ? "border-[#A7F3D0] bg-[#ECFDF5]/20" : "border-[#E6DFD3]"
              }`}
            >
              <button
                type="button"
                onClick={() => toggleStep(step.id)}
                aria-expanded={isOpen}
                aria-label={`Tahap ${step.stepNumber}: ${step.stageName}`}
                className="w-full min-h-[44px] text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E6DFD3] group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-[#F8ECE9] font-bold font-mono text-[#8C3B2B] flex items-center justify-center text-sm shrink-0">
                    {step.stepNumber}
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-bold text-[#1C1917] text-sm sm:text-base font-serif group-hover:text-[#8C3B2B] transition-colors break-words">
                      {step.stageName}
                    </h2>
                    <p className="text-xs text-[#57534E]">Instansi: {step.agency}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
                  <span className="px-2.5 py-1 rounded-lg bg-[#FAF8F5] text-[#57534E] font-medium">
                    {step.estimatedDays}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-[#FBF5E8] text-[#855F22] font-semibold">
                    {step.cost}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#78716C] transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                    aria-hidden="true"
                  />
                </div>
              </button>

              {isOpen ? (
                <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {step.requirements.map((req) => (
                    <li key={req.id}>
                      <button
                        type="button"
                        onClick={() => handleToggleReq(step.id, req)}
                        aria-pressed={req.isDone}
                        className={`w-full min-h-[44px] text-left flex items-start gap-3 p-3.5 rounded-xl transition-colors ${
                          req.isDone
                            ? "bg-[#ECFDF5] text-[#166534]"
                            : "bg-[#FAF8F5] hover:bg-[#F3EFE8] text-[#1C1917]"
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 mt-0.5 ${
                            req.isDone
                              ? "bg-[#166534] border-[#166534] text-white"
                              : "border-[#D5CBB8] bg-white"
                          }`}
                          aria-hidden="true"
                        >
                          {req.isDone ? <CheckCircle2 className="w-3.5 h-3.5" /> : null}
                        </span>
                        <div className="flex-1 min-w-0">
                          <span
                            className={`text-xs font-semibold block break-words ${
                              req.isDone ? "line-through text-[#57534E]" : ""
                            }`}
                          >
                            {req.title}
                          </span>
                          {req.note ? (
                            <span className="text-[11px] text-[#57534E] block mt-0.5">
                              {req.note}
                            </span>
                          ) : null}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          );
        })}
      </div>
    </div>
  );
}
