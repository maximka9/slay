import type { PlacedEntry } from '../data/awards';
import './WinnerDetails.css';

const captions: Record<string, string> = {
  game: 'Ни одна лошадь не пострадала.',
  'dota-clip': 'Самый спокойный стрим в этом году.',
  fail: 'Скрин души....',
  irl: 'Это всё из-за котика на экране, да?',
  chatter: 'Этот момент — твой. Эта награда — от комьюнити.',
};

export function winnerCaption(categoryId: string, leaders: { id: string; name: string }[]) {
  if (categoryId === 'event' && leaders.some(w => w.id === 'event-turnir-2' || w.name === 'The International 141')) {
    return 'Папа S[O]NDER не прощал.';
  }
  return captions[categoryId] ?? '';
}

export function percentLabel(value: number) {
  return (Math.round(value * 100) / 100).toLocaleString('ru-RU') + '%';
}

export function SecondPlace({ entries, photo }: { entries: PlacedEntry[]; photo?: string }) {
  return <section className="second-place">
    {photo && <img src={photo} alt="Иллюстрация к второму месту в номинации «Чаттер года»" />}
    <div>
      <span>{entries.length > 1 ? 'Делят второе место' : 'Второе место'}</span>
      {entries.map(entry => <div key={entry.id} className="runner">
        {!photo && entry.imageUrl && <img src={entry.imageUrl} alt="" />}
        <strong>{entry.name}</strong>
        <b>{percentLabel(entry.percent)}</b>
      </div>)}
    </div>
  </section>;
}
