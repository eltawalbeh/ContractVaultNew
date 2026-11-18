import {formatMoney} from '../data/template';
import type {Engagement,OfferSnapshot} from '../workflow/model';
export default function OfferPreview({engagement,offer}:{engagement:Engagement;offer:OfferSnapshot}){
 return <article id="printable-offer" className="cv-offer-paper"><header><div><span>CONTRACT VAULT</span><h1>Service Offer</h1></div><div className="cv-offer-ref">Offer v{offer.version}<small>{new Date(offer.createdAt).toLocaleDateString('en-GB')}</small></div></header>
  <div className="cv-offer-people"><div><span>PREPARED FOR</span><strong>{engagement.clientName||'Client'}</strong><small>{engagement.companyName}</small><small>{engagement.clientEmail}</small></div><div><span>SUBJECT</span><strong>{offer.title}</strong><small>Service proposal · Not a contract</small></div></div>
  <section><h2>Project needs & proposed scope</h2><p className="cv-offer-pre">{offer.scope}</p></section>
  <section><h2>Included services</h2><table><thead><tr><th>Description</th><th>Additional fee</th></tr></thead><tbody>{offer.lines.filter(x=>x.enabled).map(line=><tr key={line.id}><td><strong>{line.title}</strong><small>{line.description}</small></td><td>{line.optional?formatMoney(line.amount,offer.currency):'Included in base fee'}</td></tr>)}</tbody></table></section>
  {offer.lines.some(x=>!x.enabled)&&<section><h2>Not included</h2><p>{offer.lines.filter(x=>!x.enabled).map(x=>x.title).join(' · ')}</p></section>}
  <div className="cv-offer-price"><span>Base service fee</span><strong>{formatMoney(offer.basePrice,offer.currency)}</strong><span>Estimated delivery</span><strong>{offer.deliveryWeeks} weeks</strong><span>Total proposed fee</span><b>{formatMoney(offer.total,offer.currency)}</b></div>
  <section><h2>Notes and conditions</h2><p className="cv-offer-pre">{offer.terms}</p></section>
  <footer>Offer for review only. Acceptance must be recorded through an authorized workflow; this document is not a signed contract.</footer>
 </article>;
}
