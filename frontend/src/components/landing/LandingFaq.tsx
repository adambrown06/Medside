import { useState } from "react";
import { Plus, Minus } from "lucide-react";

interface FaqItem {
  question: string;
  category: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    category: "Who we are",
    question: "Who is Medside built for?",
    answer:
      "Medside is a clinical training platform built for medical schools, clerkship directors, and students. We make it simple for students to get more bedside interviewing practice while keeping faculty fully in charge of assessment.",
  },
  {
    category: "What we do",
    question: "How does a Medside encounter work from interview to feedback?",
    answer:
      "Students talk with on-demand voice standardized patient scenarios anytime, then summarize their clinical reasoning in a brief post-encounter note. Each checklist item points to the exact moment in the conversation or note so nothing is guessed. Faculty review, edit, and add coaching notes before any feedback is shared with the student.",
  },
  {
    category: "Why Medside",
    question: "How does Medside avoid black-box or hallucinated AI scoring?",
    answer:
      "Every finding is backed by a direct, word-for-word quote from the student’s own transcript or note, with clear flags whenever human judgment is needed. Nothing is inferred without verifiable evidence in the encounter record.",
  },
  {
    category: "Faculty workflow",
    question: "How much time does it take faculty to review an encounter?",
    answer:
      "Reviews are organized around what needs attention first so attending clinicians can verify evidence, add timestamped coaching notes, and finish an encounter in just a few minutes.",
  },
  {
    category: "Curriculum fit",
    question: "Can medical schools use their own cases, scripts, and rubrics?",
    answer:
      "Yes. Schools can author custom clinical scenarios, upload existing case scripts, and pair diagnostic encounters or communication-focused encounters (such as SPIKES and NURSE for delivering difficult news) with their own curriculum standards.",
  },
  {
    category: "Governance & privacy",
    question: "How are student consent, vocal tone, and audio privacy handled?",
    answer:
      "Medside evaluates observable clinical wording and reasoning, never vocal tone, pitch, or accent. Students provide explicit consent before entering an encounter, and faculty can review or purge recorded audio at any time.",
  },
];

export function LandingFaq() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="reveal reveal-3 w-full bg-[#0F2942] text-[#FAF8F4] border-t-2 border-accent"
    >
      <div className="mx-auto max-w-6xl px-6 py-20 sm:px-10 grid grid-cols-1 gap-10 lg:grid-cols-12 items-start">
        <div className="lg:col-span-4 space-y-2.5">
          <p className="type-label text-[#5EEAD4]">Frequently asked questions</p>
          <h2 id="faq-heading" className="type-heading text-[#FAF8F4]">
            Everything you need to know about Medside.
          </h2>
          <p className="text-sm text-[#CBD5E1] leading-relaxed">
            Who we are, how encounters work, and why medical schools trust Medside for formative
            clinical training.
          </p>
        </div>

        <div className="lg:col-span-8 divide-y divide-white/15 border-t border-b border-white/15">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <article key={item.question} className="py-5">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full flex items-start justify-between gap-4 text-left cursor-pointer group"
                >
                  <div className="space-y-1">
                    <span className="text-xs text-[#5EEAD4] font-medium">{item.category}</span>
                    <h3 className="font-serif text-lg text-[#FAF8F4] group-hover:text-[#5EEAD4] transition-colors">
                      {item.question}
                    </h3>
                  </div>
                  <span
                    aria-hidden="true"
                    className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] border border-white/25 text-[#CBD5E1] group-hover:border-[#5EEAD4] group-hover:text-[#5EEAD4] transition-colors"
                  >
                    {isOpen ? <Minus className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  </span>
                </button>

                {isOpen && (
                  <p className="mt-3 text-sm leading-[1.7] text-[#CBD5E1] pr-8">
                    {item.answer}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
