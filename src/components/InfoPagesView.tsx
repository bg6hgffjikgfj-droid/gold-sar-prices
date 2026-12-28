import {ArrowRight, Info, MessageSquare, ShieldCheck} from 'lucide-react';
import React, {useState} from 'react';
import type {InfoPageId} from '../types/market';
import {BrandLogo} from './BrandLogo';

interface InfoPagesViewProps {
  activePage: InfoPageId;
  onSelectPage: (page: InfoPageId) => void;
  onBack: () => void;
}

export const InfoPagesView: React.FC<InfoPagesViewProps> = ({
  activePage,
  onSelectPage,
  onBack,
}) => {
  const [noteText, setNoteText] = useState('');
  const [noteSaved, setNoteSaved] = useState(false);

  const handleSaveFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    try {
      const existing = JSON.parse(localStorage.getItem('saudi_gold_feedback_notes') || '[]');
      const next = [
        {text: noteText.trim(), createdAt: new Date().toISOString()},
        ...(Array.isArray(existing) ? existing : []),
      ].slice(0, 20);
      localStorage.setItem('saudi_gold_feedback_notes', JSON.stringify(next));
    } catch {
      // Ignore
    }
    setNoteText('');
    setNoteSaved(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 text-xs font-semibold text-neutral-800 hover:border-[#C59B27] dark:border-neutral-800 dark:bg-[#111816] dark:text-neutral-200"
        >
          <ArrowRight className="h-4 w-4" />
          <span>العودة</span>
        </button>

        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-neutral-200/70 p-1 dark:bg-[#111816]">
          {[
            {id: 'about' as const, label: 'من نحن', icon: Info},
            {id: 'privacy' as const, label: 'سياسة الخصوصية', icon: ShieldCheck},
            {id: 'contact' as const, label: 'اتصل بنا', icon: MessageSquare},
          ].map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectPage(item.id);
                  setNoteSaved(false);
                }}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-white text-[#093326] shadow-xs dark:bg-[#1B2622] dark:text-[#E5C158]'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <article className="mx-auto max-w-3xl rounded-3xl border border-neutral-200 bg-white p-6 sm:p-8 dark:border-neutral-800 dark:bg-[#111816]">
        <div className="flex items-center gap-3 border-b border-neutral-100 pb-5 dark:border-neutral-800">
          <BrandLogo size={44} />
          <div>
            <h1 className="font-display text-xl font-extrabold text-neutral-950 dark:text-white">
              {activePage === 'about'
                ? 'من نحن'
                : activePage === 'privacy'
                  ? 'سياسة الخصوصية'
                  : 'اتصل بنا'}
            </h1>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              أسعار الذهب والعملات السعودية · Saudi Gold &amp; Currency
            </p>
          </div>
        </div>

        {activePage === 'about' && (
          <div className="mt-6 space-y-4 text-sm leading-loose text-neutral-700 sm:text-base dark:text-neutral-200">
            <p>
              أسعار الذهب والعملات السعودية تطبيق يهدف إلى توفير معلومات أسعار الذهب والعملات بطريقة سهلة وسريعة، لمساعدة المستخدمين على متابعة تغيرات الأسعار واتخاذ قراراتهم بناءً على معلومات واضحة.
            </p>
            <div className="rounded-2xl bg-neutral-50 p-4 text-xs leading-relaxed text-neutral-600 dark:bg-[#0B0F0E] dark:text-neutral-400">
              يعمل التطبيق بأسلوب Offline-First عبر تخزين أحدث القراءات وسجل الأسعار التاريخي داخل جهازك، مع أدوات مدمجة تشمل حاسبة الذهب، ومحول العملات، والتنبيهات الذكية.
            </div>
          </div>
        )}

        {activePage === 'privacy' && (
          <div className="mt-6 space-y-4 text-sm leading-loose text-neutral-700 sm:text-base dark:text-neutral-200">
            <p>
              نحترم خصوصية مستخدمينا. نستخدم البيانات اللازمة لتشغيل التطبيق وحفظ إعدادات المستخدم وسجل الأسعار محلياً على جهازه فقط، ولا يتضمن التطبيق أي إعلانات أو خدمات تتبع إعلانية، ولا نبيع أو نشارك البيانات الشخصية للمستخدمين. باستخدام التطبيق، فإنك توافق على سياسة الخصوصية.
            </p>
          </div>
        )}

        {activePage === 'contact' && (
          <div className="mt-6 space-y-5 text-sm leading-loose text-neutral-700 sm:text-base dark:text-neutral-200">
            <p>
              يسعدنا استقبال آرائكم وملاحظاتكم واقتراحاتكم لتطوير التطبيق وتحسين خدماته. شكراً لثقتكم واستخدامكم تطبيق أسعار الذهب والعملات السعودية.
            </p>

            <form onSubmit={handleSaveFeedback} className="space-y-3 border-t border-neutral-100 pt-5 dark:border-neutral-800">
              <label
                htmlFor="user-suggestion-box"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300"
              >
                اكتب ملاحظتك أو اقتراحك (تحفظ محلياً في سجل الملاحظات)
              </label>
              <textarea
                id="user-suggestion-box"
                rows={3}
                value={noteText}
                onChange={(e) => {
                  setNoteText(e.target.value);
                  setNoteSaved(false);
                }}
                placeholder="شاركنا اقتراحك لتحسين التطبيق..."
                className="w-full rounded-2xl border border-neutral-300 bg-neutral-50 p-3.5 text-sm text-neutral-900 focus:border-[#C59B27] focus:bg-white focus:outline-none dark:border-neutral-700 dark:bg-[#0B0F0E] dark:text-white"
              />
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-[#093326] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0D4735] dark:bg-[#C59B27] dark:text-[#0B0F0E]"
              >
                حفظ الملاحظة
              </button>
              {noteSaved && (
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  تم استلام وحفظ ملاحظتك بنجاح، شكراً لمساهمتك.
                </p>
              )}
            </form>
          </div>
        )}
      </article>
    </div>
  );
};
