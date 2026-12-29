import type { AwardCard } from '../data/awards';
import './AudienceAwards.css';

export type { AwardCard };
type Props = AwardCard & { authorLogin?: string; mentions?: AwardCard[] };

export function AudienceAwards({ awardTitle, recipient, imageUrl, authorLogin, mentions }: Props) {
  return <div className="audience-awards" data-testid="winner-result">
    <div className="audience-main">
      {imageUrl && <img src={imageUrl} alt={awardTitle} />}
      <div>
        <span>Победитель</span>
        <strong>{awardTitle}</strong>
        <b>{recipient}</b>
        {authorLogin && <small>Предложил @{authorLogin}</small>}
      </div>
    </div>
    {Boolean(mentions?.length) && <div className="audience-list">
      <span>Достойны упоминания</span>
      {mentions?.map((item, index) => <div key={index} className="audience-item">
        <img src={item.imageUrl} alt={item.awardTitle} />
        <div><strong>{item.awardTitle}</strong><b>{item.recipient}</b></div>
      </div>)}
    </div>}
  </div>;
}
