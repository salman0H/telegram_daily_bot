import { Bookmark, Briefcase, Code2, Cpu, ExternalLink, Flame, Sparkles, Star } from 'lucide-react';
import { DevDeskEnvelope, HackerNewsEnvelope, JobsEnvelope } from '../../schemas/dataSchemas';
import { BookmarkItem } from '../../services/bookmarksService';

interface DevCareerRoomProps {
  devDesk: DevDeskEnvelope | null;
  jobs: JobsEnvelope | null;
  hackerNews: HackerNewsEnvelope | null;
  loading: boolean;
  bookmarks: BookmarkItem[];
  onToggleBookmark: (item: Omit<BookmarkItem, 'savedAt'>) => void;
}

export function DevCareerRoom({
  devDesk,
  jobs,
  hackerNews,
  loading,
  bookmarks,
  onToggleBookmark,
}: DevCareerRoomProps) {
  const isSaved = (id: string) => bookmarks.some((b) => b.id === id);

  if (loading && !devDesk && !jobs && !hackerNews) {
    return <div className="room-loading">در حال بارگذاری میز توسعه‌دهنده و فرصت‌های شغلی...</div>;
  }

  return (
    <div className="room-stack">
      {/* Career & Job Radar */}
      <section className="room-section">
        <div className="room-section-head">
          <div className="room-head-stack">
            <span className="kicker-tag">CAREER RADAR · منطبق با رزومهٔ شما</span>
            <h2 className="room-heading">
              <Briefcase size={20} /> فرصت‌های شغلی پیشنهادی
            </h2>
          </div>
          {jobs?.data.candidate_headline && (
            <span className="telemetry-pill ltr">{jobs.data.candidate_headline}</span>
          )}
        </div>

        {jobs && jobs.data.search_links.length > 0 && (
          <div className="quick-links-bar">
            {jobs.data.search_links.map((link) => (
              <a
                key={link.id || link.url}
                href={link.url}
                target="_blank"
                rel="noreferrer"
                className="quick-link-pill"
              >
                <span>{link.name}</span>
                <ExternalLink size={12} />
              </a>
            ))}
          </div>
        )}

        {jobs && jobs.data.jobs.length > 0 ? (
          <div className="editorial-grid-3">
            {jobs.data.jobs.map((job) => {
              const id = `job:${job.url}`;
              return (
                <article key={id} className="intel-card">
                  <div className="intel-card-top">
                    <span className="match-badge">{job.match_score}٪ تطابق</span>
                    <div className="intel-card-meta-right">
                      <span className="source-pill">{job.source}</span>
                      <button
                        type="button"
                        className={`bookmark-btn ${isSaved(id) ? 'saved' : ''}`}
                        aria-label="ذخیره فرصت شغلی"
                        onClick={() =>
                          onToggleBookmark({
                            id,
                            title: job.title,
                            url: job.url,
                            source: job.source || 'Jobs',
                            kind: 'job',
                          })
                        }
                      >
                        <Bookmark size={14} fill={isSaved(id) ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                  </div>
                  <h3 className="intel-card-title">
                    <a href={job.url} target="_blank" rel="noreferrer">
                      {job.title}
                    </a>
                  </h3>
                  <p className="intel-card-sub">
                    {job.company}
                    {job.location ? ` · ${job.location}` : ''}
                  </p>
                  {job.matched_skills.length > 0 && (
                    <div className="tag-row">
                      {job.matched_skills.map((skill) => (
                        <span key={skill} className="mini-tag ltr">
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">
            آگهی هم‌خوان مستقیم در این اجرا دریافت نشد — از لینک‌های فیلترشدهٔ بالا برای Jobinja، JobVision و LinkedIn استفاده کنید.
          </div>
        )}
      </section>

      {/* GitHub Trending Repos */}
      {devDesk && devDesk.data.github_repos.length > 0 && (
        <section className="room-section">
          <div className="room-section-head">
            <div className="room-head-stack">
              <span className="kicker-tag">OPEN SOURCE · ۱۴ روز اخیر</span>
              <h2 className="room-heading">
                <Code2 size={20} /> ریپوهای داغ و تازه‌نفس گیت‌هاب
              </h2>
            </div>
          </div>
          <div className="editorial-grid-3">
            {devDesk.data.github_repos.map((repo) => {
              const id = `repo:${repo.full_name}`;
              return (
                <article key={id} className="intel-card">
                  <div className="intel-card-top">
                    <span className="mono star-pill">
                      <Star size={12} /> {repo.stars.toLocaleString('en-US')}
                    </span>
                    <div className="intel-card-meta-right">
                      {repo.language && <span className="source-pill ltr">{repo.language}</span>}
                      <button
                        type="button"
                        className={`bookmark-btn ${isSaved(id) ? 'saved' : ''}`}
                        aria-label="ذخیره ریپو"
                        onClick={() =>
                          onToggleBookmark({
                            id,
                            title: repo.full_name,
                            url: repo.url,
                            source: 'GitHub',
                            kind: 'repo',
                          })
                        }
                      >
                        <Bookmark size={14} fill={isSaved(id) ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                  </div>
                  <h3 className="intel-card-title ltr">
                    <a href={repo.url} target="_blank" rel="noreferrer">
                      {repo.full_name}
                    </a>
                  </h3>
                  {repo.description && <p className="intel-card-desc ltr">{repo.description}</p>}
                  {repo.topics.length > 0 && (
                    <div className="tag-row">
                      {repo.topics.slice(0, 4).map((t) => (
                        <span key={t} className="mini-tag ltr">
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Hugging Face Papers & Models */}
      {devDesk && (devDesk.data.hf_papers.length > 0 || devDesk.data.hf_models.length > 0) && (
        <section className="room-section">
          <div className="room-section-head">
            <div className="room-head-stack">
              <span className="kicker-tag">AI & ML · HUGGING FACE</span>
              <h2 className="room-heading">
                <Cpu size={20} /> مقالات روز و مدل‌های ترند
              </h2>
            </div>
          </div>

          <div className="hf-split-grid">
            <div className="hf-col">
              <h3 className="sub-kicker">
                <Sparkles size={14} /> Daily Papers
              </h3>
              <div className="compact-list">
                {devDesk.data.hf_papers.map((paper) => {
                  const id = `paper:${paper.url}`;
                  return (
                    <article key={id} className="compact-row-card">
                      <div className="intel-card-top">
                        <span className="mono star-pill">▲ {paper.upvotes}</span>
                        <button
                          type="button"
                          className={`bookmark-btn ${isSaved(id) ? 'saved' : ''}`}
                          aria-label="ذخیره مقاله"
                          onClick={() =>
                            onToggleBookmark({
                              id,
                              title: paper.title,
                              url: paper.url,
                              source: 'HF Papers',
                              kind: 'paper',
                            })
                          }
                        >
                          <Bookmark size={14} fill={isSaved(id) ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                      <h4 className="intel-card-title ltr">
                        <a href={paper.url} target="_blank" rel="noreferrer">
                          {paper.title}
                        </a>
                      </h4>
                      {paper.summary && <p className="intel-card-desc ltr">{paper.summary}</p>}
                    </article>
                  );
                })}
              </div>
            </div>

            <div className="hf-col">
              <h3 className="sub-kicker">
                <Flame size={14} /> Trending Models
              </h3>
              <div className="compact-list">
                {devDesk.data.hf_models.map((model) => (
                  <a
                    key={model.id}
                    href={model.url}
                    target="_blank"
                    rel="noreferrer"
                    className="compact-row-card hf-model-row"
                  >
                    <div className="ltr" style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                      {model.id}
                    </div>
                    <div className="hf-model-meta">
                      {model.pipeline_tag && <span className="mini-tag ltr">{model.pipeline_tag}</span>}
                      <span className="mono">♥ {model.likes.toLocaleString('en-US')}</span>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Hacker News */}
      {hackerNews && hackerNews.data.items.length > 0 && (
        <section className="room-section">
          <div className="room-section-head">
            <div className="room-head-stack">
              <span className="kicker-tag">ENGINEERING · HACKER NEWS</span>
              <h2 className="room-heading">بحث‌های داغ مهندسی</h2>
            </div>
          </div>
          <div className="editorial-grid-3">
            {hackerNews.data.items.map((item) => (
              <article key={item.id} className="intel-card">
                <div className="intel-card-top">
                  <span className="mono star-pill">▲ {item.score ?? 0}</span>
                  {item.discussion_url && (
                    <a href={item.discussion_url} target="_blank" rel="noreferrer" className="source-pill">
                      {item.comments ?? 0} نظر
                    </a>
                  )}
                </div>
                <h3 className="intel-card-title">
                  <a href={item.url} target="_blank" rel="noreferrer">
                    {item.title}
                  </a>
                </h3>
                {item.summary && <p className="intel-card-desc">{item.summary}</p>}
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
