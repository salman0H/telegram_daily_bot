import { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, ExternalLink, Feather, GraduationCap, Volume2 } from 'lucide-react';
import { LearningEnvelope, PoetryEnvelope, VocabularyEnvelope } from '../../schemas/dataSchemas';
import { MarkdownView } from '../MarkdownView';

interface LearningRoomProps {
  learning: LearningEnvelope | null;
  vocabulary: VocabularyEnvelope | null;
  poetry: PoetryEnvelope | null;
  loading: boolean;
}

export function LearningRoom({ learning, vocabulary, poetry, loading }: LearningRoomProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [hafezOpen, setHafezOpen] = useState(false);

  const playAudio = (url: string) => {
    if (!url) return;
    const audio = new Audio(url);
    audio.play().catch(() => {});
  };

  if (loading && !learning && !vocabulary && !poetry) {
    return <div className="room-loading">در حال بارگذاری نکات یادگیری و واژگان...</div>;
  }

  return (
    <div className="room-stack">
      {/* Personal Knowledge Bank Notes */}
      {learning && learning.data.items.length > 0 && (
        <section className="room-section">
          <div className="room-section-head">
            <div className="room-head-stack">
              <span className="kicker-tag">KNOWLEDGE BANK · یادداشت‌های شخصی و مهندسی</span>
              <h2 className="room-heading">
                <GraduationCap size={20} /> نکات یادگیری امروز
              </h2>
            </div>
          </div>
          <div className="learning-grid">
            {learning.data.items.map((item) => {
              const isLong = item.summary.length > 380;
              const isOpen = !!expanded[item.id];
              return (
                <article key={item.id} className="insight-block">
                  <div className="intel-card-top">
                    <span className="source-pill">{item.source || 'بانک دانش'}</span>
                    {item.topics[0] && <span className="mini-tag">{item.topics[0]}</span>}
                  </div>
                  <h3 className="intel-card-title" dir="auto">
                    {item.title}
                  </h3>
                  <MarkdownView content={item.summary} compact={isLong && !isOpen} />
                  {isLong && (
                    <button
                      type="button"
                      className="expand-btn"
                      onClick={() => setExpanded((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
                    >
                      {isOpen ? (
                        <>
                          بستن متن کامل <ChevronUp size={14} />
                        </>
                      ) : (
                        <>
                          نمایش کامل یادداشت <ChevronDown size={14} />
                        </>
                      )}
                    </button>
                  )}
                  <div className="bento-kpi static" style={{ marginTop: '0.4rem', borderRadius: '10px', padding: '0.55rem 0.8rem' }}>
                    🎯 تمرین امروز: {item.action}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Daily English Vocabulary */}
      {vocabulary && vocabulary.data.items.length > 0 && (
        <section className="room-section">
          <div className="room-section-head">
            <div className="room-head-stack">
              <span className="kicker-tag">DAILY VOCABULARY · واژگان انگلیسی روز</span>
              <h2 className="room-heading">
                <BookOpen size={20} /> جعبهٔ لغات امروز
              </h2>
            </div>
          </div>
          <div className="vocab-grid">
            {vocabulary.data.items.map((v) => (
              <article key={v.id} className="vocab-card">
                <div className="vocab-head">
                  <span className="vocab-word ltr">{v.word}</span>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    {v.part_of_speech && <span className="source-pill ltr">{v.part_of_speech}</span>}
                    {v.audio_url && (
                      <button
                        type="button"
                        className="bookmark-btn"
                        aria-label="تلفظ صوتی"
                        onClick={() => playAudio(v.audio_url)}
                      >
                        <Volume2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
                {v.ipa && <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>{v.ipa}</span>}
                {v.translation && <strong style={{ fontSize: '0.9rem' }}>{v.translation}</strong>}
                <p className="intel-card-desc" dir="auto">
                  {v.definition}
                </p>
                {v.examples[0] && (
                  <p className="intel-card-sub ltr" style={{ fontStyle: 'italic' }}>
                    “{v.examples[0]}”
                  </p>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Daily Hafez Ghazal — Same Literary Diwan Manuscript Style */}
      {poetry && (
        <section className="room-section">
          <div className="poem-manuscript">
            <div className="poem-manuscript-head">
              <span className="kicker-tag">
                <Feather size={12} style={{ verticalAlign: 'middle' }} /> فال حافظ روزانه
              </span>
              <a href={poetry.data.source_url} target="_blank" rel="noreferrer" className="source-pill">
                گنجور <ExternalLink size={11} style={{ verticalAlign: 'middle' }} />
              </a>
            </div>
            <div className="poem-manuscript-title-block">
              <h3 className="poem-manuscript-title">{poetry.data.title}</h3>
              <div className="poem-ornament" aria-hidden="true">─── ✦ ───</div>
            </div>
            <div className="poem-couplets-list">
              {poetry.data.couplets.map((pair, idx) => (
                <div key={idx} className="poem-couplet-row">
                  <span className="poem-hemistich">{pair[0]}</span>
                  <span className="poem-dot" aria-hidden="true">❖</span>
                  <span className="poem-hemistich">{pair[1]}</span>
                </div>
              ))}
            </div>
            {poetry.data.explanation && (
              <div style={{ marginTop: '1.35rem', textAlign: 'center' }}>
                <button type="button" className="btn-ghost" onClick={() => setHafezOpen((p) => !p)}>
                  {hafezOpen ? 'بستن برداشت ادبی' : 'نمایش برداشت ادبی'}
                </button>
                {hafezOpen && (
                  <p
                    style={{
                      marginTop: '0.85rem',
                      fontSize: '0.88rem',
                      color: 'var(--ink-secondary)',
                      textAlign: 'start',
                      lineHeight: 1.9,
                    }}
                  >
                    {poetry.data.explanation}
                  </p>
                )}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
