'use client';
import {useState} from 'react';
import {ArrowUpRight} from 'lucide-react';
import {State} from './types';
import {Translate} from './panels';
import {FarmPeopleStrip} from '../components/shared/PeopleIcons';
export function Network({state,t,choose}:{state:State,t:Translate,choose:(id:number)=>void}){
 const [search,set]=useState(''),[filter,setFilter]=useState('');const current=new Map<number,string>();
 for(const c of state.cycles)if(!current.has(c.farm_id))current.set(c.farm_id,c.crop);
 const rows=state.farms.filter(f=>(f.name+' '+f.district).toLowerCase().includes(search.toLowerCase())&&(!filter||current.get(f.id)===filter));
 return <section><h2>{t('network')}</h2><div className="gridform"><label>{t('searchFarm')}<input type="search" value={search} onChange={e=>set(e.target.value)}/></label><label>{t('crop')}<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">{t('all')}</option>{[...new Set(current.values())].map(c=><option key={c} value={c}>{t(c)}</option>)}</select></label></div>{!rows.length&&<p>{t('noRecords')}</p>}{rows.map(f=><div className="network-line" key={f.id}><button className="farmrow" onClick={()=>choose(f.id)}><span><b>{f.name}</b><small>{f.district} · {t(current.get(f.id)||'')}</small><FarmPeopleStrip people={f.people} t={t}/></span><span>{f.area} ac <ArrowUpRight size={14}/></span></button><a href={'https://www.openstreetmap.org/?mlat='+f.lat+'&mlon='+f.lon+'#map=15/'+f.lat+'/'+f.lon} target="_blank" rel="noreferrer">{t('map')} ↗</a></div>)}</section>
}
export function History({state,t,id}:{state:State,t:Translate,id:number}){
 const rows=state.events.filter(e=>e.farm_id===id);return <section><h2>{t('history')}</h2>{!rows.length&&<p>{t('noRecords')}</p>}{rows.map(e=><article key={e.id}><small>{new Date(e.created*1000).toLocaleString()}</small><b>{t(e.kind)} · #{e.reference}</b></article>)}</section>
}
