import type {ProjectTask} from './model';

export const dateISO=(date:Date)=>`${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,'0')}-${String(date.getUTCDate()).padStart(2,'0')}`;
export const calendarCells=(month:Date):Date[]=>{
 const year=month.getUTCFullYear(),index=month.getUTCMonth();
 const mondayOffset=(new Date(Date.UTC(year,index,1)).getUTCDay()+6)%7;
 return Array.from({length:42},(_,i)=>new Date(Date.UTC(year,index,i-mondayOffset+1)));
};
export const sortByDueDate=<T extends Pick<ProjectTask,'dueDate'|'status'>>(items:T[]):T[]=>
 [...items].filter(t=>Boolean(t.dueDate)).sort((a,b)=>(a.dueDate||'').localeCompare(b.dueDate||''));
export const countCompleted=(items:Pick<ProjectTask,'status'>[])=>items.filter(x=>x.status==='done').length;
