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

export function ChatterSecond({ names, photo }: { names: string[]; photo?: string }) {
  return <div className="chatter-second">
    {photo && <img src={photo} alt="Иллюстрация к второму месту в номинации «Чаттер года»" />}
    <div>
      <span>{names.length > 1 ? 'Делят второе место' : 'Второе место'}</span>
      <strong>{names.join(' · ')}</strong>
    </div>
  </div>;
}
