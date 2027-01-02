"use client";

import React, { useId, useRef, useState } from "react";
import { HeartHandshake, CheckCircle2, Plus, Edit2, Trash2, BookOpen } from "lucide-react";
import { useWedding, defaultAlignmentTopics } from "@/context/wedding-context";
import { AlignmentTopic } from "@/types";
import { showToastSuccess, showToastWarning, showToastInfo, showConfirmDialog } from "@/lib/swal";
import { PageHeader } from "@/components/ui/page-header";
import { Modal } from "@/components/ui/modal";

const CATEGORY_LABELS: Record<AlignmentTopic["category"], string> = {
  FINANCIAL: "Finansial",
  LIVING: "Tempat Tinggal",
  PARENTS: "Orang Tua & Mertua",
  CAREER: "Karier & Peran",
};

export default function AlignmentPage() {
  const {
    alignmentTopics,
    updateAlignmentAnswer,
    toggleAlignmentAgreed,
    addAlignmentTopic,
    editAlignmentTopic,
    deleteAlignmentTopic,
    loadRecommendedAlignmentTopics,
    wedding,
    currentUser,
    requireAuth,
    refreshWorkspace,
  } = useWedding();

  const refreshWorkspaceRef = useRef(refreshWorkspace);
  refreshWorkspaceRef.current = refreshWorkspace;

  React.useEffect(() => {
    void refreshWorkspaceRef.current();
  }, []);

  const [isTopicModalOpen, setIsTopicModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<AlignmentTopic | null>(null);
  const [answeringTopicId, setAnsweringTopicId] = useState<string | null>(null);

  const [activeAnswerRole, setActiveAnswerRole] = useState<"GROOM" | "BRIDE">("GROOM");
  const [answerInput, setAnswerInput] = useState("");
  const [question, setQuestion] = useState("");
  const [category, setCategory] = useState<AlignmentTopic["category"]>("FINANCIAL");

  const answerFormId = useId();
  const answerInputId = useId();
  const topicFormId = useId();
  const topicCatId = useId();
  const topicQuestionId = useId();

  const groomNameShort = wedding.groomName ? wedding.groomName.split(" ")[0] : "Pria";
  const brideNameShort = wedding.brideName ? wedding.brideName.split(" ")[0] : "Wanita";

  const agreedCount = alignmentTopics.filter((t) => t.isAgreed).length;
  const agreementPercent =
    alignmentTopics.length > 0 ? Math.round((agreedCount / alignmentTopics.length) * 100) : 0;
  const hasMissingRecommended = React.useMemo(() => {
    const existing = new Set(alignmentTopics.map((t) => t.question.toLowerCase().trim()));
    return defaultAlignmentTopics.some((t) => !existing.has(t.question.toLowerCase().trim()));
  }, [alignmentTopics]);

  const handleOpenAnswer = (topicId: string, role: "GROOM" | "BRIDE", currentVal: string) => {
    if (!requireAuth()) return;
    if (currentUser?.role && currentUser.role !== role) {
      showToastInfo(
        `Anda masuk sebagai ${
          currentUser.role === "GROOM" ? "Calon Suami" : "Calon Istri"
        }. Hanya dapat mengisi kolom jawaban Anda sendiri.`
      );
      return;
    }
    setAnsweringTopicId(topicId);
    setActiveAnswerRole(role);
    setAnswerInput(currentVal);
  };

  const handleToggleAgreed = (topic: AlignmentTopic) => {
    if (!requireAuth()) return;
    toggleAlignmentAgreed(topic.id);
    if (!topic.isAgreed) {
      showToastSuccess("Topik disepakati bersama pasangan.");
    } else {
      showToastInfo("Status kesepakatan topik dibatalkan.");
    }
  };

  const handleOpenAddTopic = () => {
    if (!requireAuth()) return;
    setEditingTopic(null);
    setQuestion("");
    setCategory("FINANCIAL");
    setIsTopicModalOpen(true);
  };

  const handleOpenEditTopic = (t: AlignmentTopic) => {
    if (!requireAuth()) return;
    setEditingTopic(t);
    setQuestion(t.question);
    setCategory(t.category);
    setIsTopicModalOpen(true);
  };

  const handleDeleteTopic = async (topic: AlignmentTopic) => {
    if (!requireAuth()) return;
    const isConfirmed = await showConfirmDialog({
      title: "Hapus Topik Pranikah?",
      text: `Apakah Anda yakin ingin menghapus topik diskusi "${topic.question}"?`,
      confirmButtonText: "Ya, Hapus",
      isDestructive: true,
    });
    if (!isConfirmed) return;
    deleteAlignmentTopic(topic.id);
    showToastSuccess("Topik pranikah berhasil dihapus.");
  };

  const handleLoadRecommended = async () => {
    if (!requireAuth()) return;
    const isConfirmed = await showConfirmDialog({
      title: "Muat Rekomendasi Topik?",
      text: "5 topik penting seputar tempat tinggal, sistem keuangan, batasan keluarga/mertua, dan karir akan dimuat ke pojok bicara.",
      confirmButtonText: "Ya, Muat",
      icon: "question",
      isDestructive: false,
    });
    if (!isConfirmed) return;
    loadRecommendedAlignmentTopics();
    showToastSuccess("Rekomendasi topik pranikah berhasil dimuat.");
  };

  const handleSaveAnswer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth()) return;
    if (!answeringTopicId) return;
    if (currentUser?.role && currentUser.role !== activeAnswerRole) {
      showToastInfo("Anda hanya dapat menyimpan jawaban sesuai peran Anda.");
      return;
    }

    const cleanAnswer = answerInput.trim();
    if (!cleanAnswer) {
      showToastWarning("Tuliskan jawaban diskusi terlebih dahulu sebelum menyimpan.");
      return;
    }

    updateAlignmentAnswer(answeringTopicId, activeAnswerRole, cleanAnswer);
    showToastSuccess("Jawaban Anda berhasil disimpan.");
    setAnsweringTopicId(null);
    setAnswerInput("");
  };

  const handleSaveTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth()) return;
    const cleanQuestion = question.trim();
    if (!cleanQuestion) {
      showToastWarning("Pertanyaan topik diskusi wajib diisi.");
      return;
    }

    if (editingTopic) {
      editAlignmentTopic(editingTopic.id, cleanQuestion, category);
      showToastSuccess("Topik diskusi berhasil diperbarui.");
    } else {
      addAlignmentTopic(cleanQuestion, category);
      showToastSuccess("Topik diskusi baru berhasil ditambahkan.");
    }
    setIsTopicModalOpen(false);
    setEditingTopic(null);
    setQuestion("");
  };

  return (
    <div className="space-y-6 min-w-0">
      <PageHeader
        id="tour-alignment-summary"
        accent="soga"
        icon={<HeartHandshake className="w-4 h-4" />}
        eyebrow="Keselarasan Pranikah"
        title="Pojok Bicara Pasangan"
        description="Ruang diskusi calon suami dan istri membahas finansial, tempat tinggal, serta batasan keluarga."
        meta={
          <span className="inline-flex min-h-[38px] items-center gap-2 rounded-full bg-white border border-[#E6DFD3] px-3.5 py-1.5 text-xs font-semibold text-[#166534] tabular-nums whitespace-nowrap">
            {agreedCount}/{alignmentTopics.length} Sepakat ({agreementPercent}%)
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {alignmentTopics.length > 0 && hasMissingRecommended ? (
              <button
                type="button"
                onClick={handleLoadRecommended}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#FBF5E8] hover:bg-[#F5E7C8] text-[#855F22] font-semibold text-xs transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                <span>Muat Topik Rekomendasi</span>
              </button>
            ) : null}
            <button
              id="tour-alignment-add"
              type="button"
              onClick={handleOpenAddTopic}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah Topik</span>
            </button>
          </div>
        }
      />

      <div id="tour-alignment-cards">
        {alignmentTopics.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center border border-dashed border-[#D5CBB8] space-y-4">
            <HeartHandshake className="w-10 h-10 text-[#8C3B2B] mx-auto" aria-hidden="true" />
            <div>
              <h2 className="font-bold text-[#1C1917] text-base font-serif">
                Belum Ada Topik Diskusi Pranikah
              </h2>
              <p className="text-xs text-[#57534E] max-w-md mx-auto mt-1 leading-relaxed">
                Mulai obrolan penting seputar finansial bersama, tempat tinggal, batasan keluarga, dan peran rumah tangga.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleOpenAddTopic}
                className="inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] text-white font-semibold text-xs transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Buat Topik Pertama</span>
              </button>
              <button
                type="button"
                onClick={handleLoadRecommended}
                className="inline-flex min-h-[44px] items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FBF5E8] hover:bg-[#F5E7C8] text-[#855F22] font-semibold text-xs transition-colors"
              >
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                <span>Muat Topik Rekomendasi</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {alignmentTopics.map((t, idx) => (
              <article
                key={t.id}
                className={`bg-white rounded-2xl p-5 sm:p-6 border shadow-editorial-sm flex flex-col justify-between gap-4 min-w-0 ${
                  t.isAgreed ? "border-[#A7F3D0]" : "border-[#E6DFD3]"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E6DFD3]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-[#57534E] bg-[#F3EFE8] px-2 py-0.5 rounded-md">
                        #{idx + 1} · {CATEGORY_LABELS[t.category] || t.category}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                          t.isAgreed
                            ? "bg-[#ECFDF5] text-[#166534]"
                            : "bg-[#FBF5E8] text-[#855F22]"
                        }`}
                      >
                        {t.isAgreed ? "Disepakati" : "Perlu Diskusi"}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenEditTopic(t)}
                        className="flex h-10 w-10 items-center justify-center text-[#57534E] hover:text-[#8C3B2B] hover:bg-[#F3EFE8] rounded-xl transition-colors"
                        title="Edit Pertanyaan"
                        aria-label={`Edit topik ${t.question}`}
                      >
                        <Edit2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTopic(t)}
                        className="flex h-10 w-10 items-center justify-center text-[#57534E] hover:text-[#991B1B] hover:bg-[#FEF2F2] rounded-xl transition-colors"
                        title="Hapus Topik"
                        aria-label={`Hapus topik ${t.question}`}
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <h2 className="font-bold text-[#1C1917] text-base font-serif leading-snug break-words">
                    {t.question}
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-4 rounded-xl bg-[#EDF2F7]/65 space-y-1.5 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1E3A5F] truncate">
                          Suami ({groomNameShort})
                        </span>
                        <button
                          type="button"
                          onClick={() => handleOpenAnswer(t.id, "GROOM", t.groomAnswer)}
                          className="flex h-9 w-9 shrink-0 items-center justify-center text-[#1E3A5F] hover:bg-white rounded-lg transition-colors"
                          aria-label={`Ubah jawaban suami untuk topik ${idx + 1}`}
                        >
                          <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <p className="text-xs text-[#1C1917] leading-relaxed break-words">
                        {t.groomAnswer || (
                          <span className="text-[#57534E] italic">Belum mengisi jawaban.</span>
                        )}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-[#F8ECE9]/70 space-y-1.5 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8C3B2B] truncate">
                          Istri ({brideNameShort})
                        </span>
                        <button
                          type="button"
                          onClick={() => handleOpenAnswer(t.id, "BRIDE", t.brideAnswer)}
                          className="flex h-9 w-9 shrink-0 items-center justify-center text-[#8C3B2B] hover:bg-white rounded-lg transition-colors"
                          aria-label={`Ubah jawaban istri untuk topik ${idx + 1}`}
                        >
                          <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <p className="text-xs text-[#1C1917] leading-relaxed break-words">
                        {t.brideAnswer || (
                          <span className="text-[#57534E] italic">Belum mengisi jawaban.</span>
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleAgreed(t)}
                  className={`w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                    t.isAgreed
                      ? "bg-[#F3EFE8] text-[#57534E] hover:bg-[#E6DFD3]"
                      : "bg-[#166534] text-white hover:bg-[#14532D]"
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>{t.isAgreed ? "Ubah Jadi Perlu Diskusi" : "Tandai Disepakati"}</span>
                </button>
              </article>
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={Boolean(answeringTopicId)}
        onClose={() => setAnsweringTopicId(null)}
        title={`Jawaban ${
          activeAnswerRole === "GROOM"
            ? `Calon Suami (${groomNameShort})`
            : `Calon Istri (${brideNameShort})`
        }`}
        description="Tuliskan pandangan atau prinsip Anda secara terbuka."
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setAnsweringTopicId(null)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-[#57534E] hover:bg-[#F3EFE8] transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              form={answerFormId}
              className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold bg-[#8C3B2B] hover:bg-[#732F22] text-white transition-colors"
            >
              Simpan Jawaban
            </button>
          </>
        }
      >
        <form id={answerFormId} onSubmit={handleSaveAnswer} className="space-y-3">
          <label htmlFor={answerInputId} className="block text-xs font-semibold text-[#1C1917]">
            Pandangan Anda
          </label>
          <textarea
            id={answerInputId}
            rows={4}
            required
            value={answerInput}
            onChange={(e) => setAnswerInput(e.target.value)}
            placeholder="Tulis pandangan atau kesepakatan yang Anda harapkan..."
            className="w-full text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl p-3 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none resize-none"
          />
        </form>
      </Modal>

      <Modal
        isOpen={isTopicModalOpen}
        onClose={() => setIsTopicModalOpen(false)}
        title={editingTopic ? "Edit Topik Diskusi" : "Tambah Topik Diskusi Pranikah"}
        description="Tambahkan pertanyaan penting yang ingin dibahas bersama pasangan."
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsTopicModalOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-[#57534E] hover:bg-[#F3EFE8] transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              form={topicFormId}
              className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold bg-[#8C3B2B] hover:bg-[#732F22] text-white transition-colors"
            >
              {editingTopic ? "Simpan Perubahan" : "Simpan Topik"}
            </button>
          </>
        }
      >
        <form id={topicFormId} onSubmit={handleSaveTopic} className="space-y-4">
          <div>
            <label htmlFor={topicCatId} className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Kategori
            </label>
            <select
              id={topicCatId}
              value={category}
              onChange={(e) => setCategory(e.target.value as AlignmentTopic["category"])}
              className="w-full min-h-[44px] text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl px-3 py-2.5 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
            >
              <option value="FINANCIAL">Finansial &amp; Pengelolaan Uang</option>
              <option value="LIVING">Tempat Tinggal &amp; Domisili</option>
              <option value="PARENTS">Batas Orang Tua &amp; Mertua</option>
              <option value="CAREER">Karir &amp; Peran Rumah Tangga</option>
            </select>
          </div>

          <div>
            <label
              htmlFor={topicQuestionId}
              className="block text-xs font-semibold text-[#1C1917] mb-1.5"
            >
              Pertanyaan Diskusi *
            </label>
            <textarea
              id={topicQuestionId}
              rows={3}
              required
              placeholder="Bagaimana rencana kita jika salah satu kehilangan pekerjaan?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="w-full text-base sm:text-sm bg-[#FAF8F5] border border-[#D5CBB8] rounded-xl p-3 text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none resize-none"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
