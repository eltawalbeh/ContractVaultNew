export type SearchableClient={legal_name:string;company_name?:string|null;email?:string|null;phone?:string|null};
export type SearchableClause={title:string;body:string;lang?:string;service_type?:string|null;active?:boolean};
export type ClientInput=SearchableClient&{address?:string|null};
export type ClauseInput=Pick<SearchableClause,'title'|'body'>;

const normalized=(text:string|null|undefined)=>String(text||'').trim().toLocaleLowerCase();
export function matchesClient(client:SearchableClient,query:string):boolean{
 const q=normalized(query);
 return !q||[client.legal_name,client.company_name,client.email,client.phone].some(value=>normalized(value).includes(q));
}
export function matchesClause(clause:SearchableClause,query:string):boolean{
 const q=normalized(query);
 return !q||[clause.title,clause.body,clause.lang,clause.service_type].some(value=>normalized(value).includes(q));
}
export function validateClientInput(value:ClientInput):string[]{
 const errors:string[]=[];
 if(!value.legal_name?.trim())errors.push('Enter the client legal name.');
 else if(value.legal_name.trim().length>160)errors.push('Client legal name must be 160 characters or fewer.');
 if(value.email?.trim()&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email.trim()))errors.push('Enter a valid client email address.');
 if((value.email||'').length>254)errors.push('Client email must be 254 characters or fewer.');
 if((value.phone||'').length>40)errors.push('Phone must be 40 characters or fewer.');
 if((value.company_name||'').length>160)errors.push('Company name must be 160 characters or fewer.');
 if((value.address||'').length>500)errors.push('Address must be 500 characters or fewer.');
 return errors;
}
export function validateClauseInput(value:ClauseInput):string[]{
 const errors:string[]=[];
 if(!value.title?.trim())errors.push('Enter a clause title.');
 else if(value.title.trim().length>180)errors.push('Clause title must be 180 characters or fewer.');
 if(!value.body?.trim())errors.push('Enter clause text.');
 else if(value.body.trim().length>10000)errors.push('Clause text must be 10,000 characters or fewer.');
 return errors;
}
