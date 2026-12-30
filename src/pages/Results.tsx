import { SecondPlace, winnerCaption, percentLabel } from '../components/WinnerDetails';
import { AudienceAwards, type AwardCard } from '../components/AudienceAwards';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, LockKeyhole, Trophy as TrophyIcon } from 'lucide-react';
import { awards, type Category, type Nominee } from '../data/awards';
import { useAuth } from '../components/AuthProvider';
import { useAdminDialog } from '../components/admin/AdminDialog';
import './Results.css';
import { Layout } from '../components/Layout';
import { Trophy } from '../components/Trophy';
import { MediaView } from '../components/MediaView';
import { NomineeCard } from '../components/NomineeCard';
import { VideoPlayerModal } from '../components/VideoPlayerModal';
import { api, mutation } from '../lib/api';
import { votesLabel } from '../lib/plural';

type PublishedEntry = { candidateId: string; name: string; imageUrl: string; votes: number; percent: number; rank: number; isWinner: boolean; awardTitle?: string; authorLogin?: string; mentions?: AwardCard[] };
type PublishedNomination = { secondPhoto?: string; id: string; title: string; description: string; totalVotes: number; entries: PublishedEntry[] };
type PublishedResults = { published: boolean; nominations: PublishedNomination[] };

type AdminSnapshot = {
  snapshot: { id: string } | null; dirty: boolean;
  readiness: { ready: boolean; problems: { message: string }[] };
  entries: { nominationId: string; nominationTitle: string; candidateId: string; candidateName: string;
    imageUrl: string; voteCount: number; rank: number; isWinner: number }[];
  customAward: (AwardCard & { authorLogin: string; mentions?: AwardCard[] }) | null;
  secondPhoto?: string;
};

function previewNominations(data: AdminSnapshot): PublishedNomination[] {
  return awards.categories.flatMap<PublishedNomination>(category => {
    if (category.kind === 'custom') {
      const award = data.customAward;
      if (!award) return [];
      return [{ id: category.id, title: category.title, description: award.awardTitle, totalVotes: 0,
        entries: [{ ...award, name: award.recipient, candidateId: category.id, votes: 0, percent: 0, rank: 1, isWinner: true }] }];
    }
    const rows = data.entries.filter(row => row.nominationId === category.id);
    if (!rows.length) return [];
    const totalVotes = rows.reduce((sum, row) => sum + row.voteCount, 0);
    const entries = rows.filter((row, i) => category.kind !== 'chatter' || i < 10 || row.rank <= 2).map(row => ({
      candidateId: row.candidateId, name: row.candidateName, imageUrl: row.imageUrl, votes: row.voteCount,
      rank: row.rank, isWinner: Boolean(row.isWinner), percent: totalVotes ? 100 * row.voteCount / totalVotes : 0,
    }));
    return [{ id: category.id, title: rows[0].nominationTitle, description: category.intro, totalVotes, entries,
      secondPhoto: category.kind === 'chatter' ? data.secondPhoto : undefined }];
  });
}

function nomineeFor(entry: PublishedEntry): Nominee {
  return awards.categories.flatMap(category => category.nominees).find(nominee => nominee.id === entry.candidateId) ?? { id: entry.candidateId, name: entry.name, awardTitle: entry.awardTitle, authorLogin: entry.authorLogin, media: entry.imageUrl ? { src: entry.imageUrl, alt: entry.name } : undefined };
}

export function Results() {
  const [results, setResults] = useState<PublishedResults | null>(null);
  const [viewer, setViewer] = useState<{ category: Category; nominee: Nominee } | null>(null);
  const auth = useAuth();
  const dialog = useAdminDialog();
  const { hash } = useLocation();
  const [preview, setPreview] = useState<PublishedNomination[] | null>(null);
  const [error, setError] = useState('');
  const [adminMessage, setAdminMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setError('');
    setAdminMessage('');
    setPreview(null);
    api<PublishedResults>('/api/results', { signal }).then(async published => {
      if (signal.aborted) return;
      setResults(published);
      if (!auth.isAdmin || published.nominations.length === awards.categories.length) return;
      try {
        const data = await api<AdminSnapshot>('/api/admin/results', { signal });
        if (signal.aborted) return;
        if (data.snapshot && !data.dirty) setPreview(previewNominations(data));
        if (!data.readiness.ready || !data.snapshot || data.dirty) {
          setAdminMessage(data.readiness.problems.map(p => p.message).join(' ') || 'Сначала зафиксируйте результаты в админке.');
        }
      } catch {
        if (!signal.aborted) setAdminMessage('Предпросмотр недоступен. Проверьте результаты в админке.');
      }
    }).catch(() => { if (!signal.aborted) setError('Не удалось загрузить итоги.'); });
    return () => controller.abort();
  }, [auth.isAdmin, reload]);

  const draft = auth.isAdmin && preview?.length ? preview : null;
  const nominations = draft ?? results?.nominations;
  useEffect(() => {
    if (!nominations) return;
    const target = document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [hash, nominations]);

  async function publish() {
    if (!auth.isAdmin || !draft || !auth.csrfToken || busy) return;
    if (!await dialog.confirm('Все результаты, включая «Вашу номинацию», станут видны зрителям без входа через Twitch.',
      { title: 'Опубликовать все итоги?', confirmLabel: 'Опубликовать' })) return;
    setBusy(true);
    try {
      await mutation('/api/admin/results/publish', 'POST', auth.csrfToken, { nominationIds: draft.map(n => n.id) });
      setResults(null);
      setPreview(null);
      setReload(n => n + 1);
    } catch (e) {
      setAdminMessage(e instanceof Error ? e.message : 'Не удалось опубликовать итоги.');
    } finally { setBusy(false); }
  }
  const controls = auth.isAdmin && (draft || adminMessage) && <div className="publish-results">
    {dialog.element}
    <div><strong>{draft ? 'Предпросмотр для ведущего' : 'Публикация итогов'}</strong>
      <p>{adminMessage || 'Зрители видят только опубликованные номинации.'}</p></div>
    {!adminMessage && draft && <button className="button primary" disabled={busy || !auth.csrfToken} onClick={publish}>
      {busy ? 'Публикуем…' : 'Опубликовать все итоги'}
    </button>}
    <Link className="button outline" to="/admin">В админку</Link>
  </div>;
  if (error) return <Layout><main className="archive-locked"><h1>{error}</h1><button className="button primary" onClick={() => setReload(n => n + 1)}>Повторить</button></main></Layout>;
  if (!results) return <Layout><main className="archive-locked"><Trophy small /><h1>Загружаем итоги</h1></main></Layout>;
  if (!nominations?.length) return <Layout><main className="archive-locked"><Trophy small /><div className="eyebrow"><LockKeyhole size={15} /> CAMCA63 AWARDS 2026</div>
    <h1>Церемония завершена</h1><p>Итоги ещё не опубликованы.</p>{controls}
    <Link to="/#nominations" className="button outline"><ArrowLeft size={17} /> Все номинации</Link></main></Layout>;
  return <Layout><main className="results-page"><div className="eyebrow">ВЫБОР КОМЬЮНИТИ / 2026</div><h1 className="sport-title">НАШИ <em>ПОБЕДИТЕЛИ</em></h1>{controls}
    <nav className="results-index" aria-label="Итоги по номинациям">
      {nominations.map((n, i) => <Link key={n.id} to={`#result-${n.id}`}>
        <span>{String(i + 1).padStart(2, '0')} / {n.title}</span>
        <strong>{n.entries.filter(e => e.isWinner).map(e => e.name).join(' · ') || 'Без победителя'}</strong>
      </Link>)}
    </nav>
    {nominations.map(nomination => {
    const staticCategory = awards.categories.find(category => category.id === nomination.id) ?? { id: nomination.id, title: nomination.title, intro: nomination.description, kind: 'frame' as const, icon: 'sparkles' as const, nominees: [], winnerId: null };
    const winners = nomination.entries.filter(entry => entry.isWinner);
    const winnerEntry = winners[0];
    const caption = winners.length ? winnerCaption(nomination.id, winners.map(nomineeFor)) : '';
    const second = nomination.entries.filter(e => e.rank === 2 && e.votes > 0).map(e => ({
      id: e.candidateId, name: e.name, percent: e.percent, imageUrl: e.imageUrl || nomineeFor(e).media?.src,
    }));
    if (nomination.id === 'custom-award' && winnerEntry) {
      return <section id={`result-${nomination.id}`} className="result-category" key={nomination.id}>
        <h2>{nomination.title}</h2>
        <AudienceAwards awardTitle={winnerEntry.awardTitle || nomination.description} recipient={winnerEntry.name}
          imageUrl={winnerEntry.imageUrl} authorLogin={winnerEntry.authorLogin} mentions={winnerEntry.mentions} />
      </section>;
    }
    return <section id={`result-${nomination.id}`} className="result-category" key={nomination.id}><h2>{nomination.title}</h2><p>{nomination.description}</p>
      {winners.length > 1 && <h3 className="nominees-label">Делят первое место</h3>}
      {winners.length ? winners.map(entry => (
        <div className="result-winner" key={entry.candidateId}>
          <div className="result-winner-media"><MediaView nominee={nomineeFor(entry)} contain={staticCategory.kind === 'poster' || staticCategory.kind === 'chatter'} playable /></div>
          <div>
            <span className="eyebrow"><TrophyIcon size={17} /> ПОБЕДИТЕЛЬ</span>
            <h3>{entry.name}</h3>
            <p>{votesLabel(entry.votes)} · {percentLabel(entry.percent)}</p>
          </div>
        </div>
      )) : <p className="result-pending">Без победителя</p>}
      {caption && <p className="result-caption">{caption}</p>}
      {winners.length > 0 && second.length > 0 && <SecondPlace entries={second} photo={nomination.secondPhoto} />}
      <h3 className="nominees-label">Итоговый рейтинг · {votesLabel(nomination.totalVotes)}</h3><div className="published-ranking">{nomination.entries.map(entry => <div key={entry.candidateId} className={entry.isWinner ? 'winner' : ''}><b>{entry.rank}</b><span>{entry.name}</span><i><em style={{ width: `${entry.percent}%` }} /></i><strong>{entry.votes} · {percentLabel(entry.percent)}</strong></div>)}</div>
      <div className="archive-nominees">{nomination.entries.map((entry, index) => <NomineeCard nominee={nomineeFor(entry)} category={staticCategory} index={index} key={entry.candidateId} playable onOpen={nominee => setViewer({ category: staticCategory, nominee })} />)}</div>
    </section>;
  })}</main>{viewer && <VideoPlayerModal category={viewer.category} nominee={viewer.nominee} onClose={() => setViewer(null)} />}</Layout>;
}
