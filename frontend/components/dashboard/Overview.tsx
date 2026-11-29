"use client";
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowUpRight, MapPin, Sprout, ScanLine, Bell, CircleCheck, Clock3, Droplets, CloudSun, Wind, Thermometer, Layers } from "lucide-react";
import { api, type State, type Farm, type Weather } from "../../app/types";
import type { Translate } from "../../app/panels";
import type { ReactNode } from "react";

const Map = dynamic(() => import("./LeafletMap"), { ssr:false });
const COLORS = ["#285d11", "#789655", "#b0c68d", "#947d51", "#467d76", "#a3a898", "#678b32", "#c1ab7b"];
export function DashboardCard({ title, eyebrow, action, children, className = "" }: {title:string; eyebrow?:string; action?:ReactNode; children:ReactNode; className?:string}) {
  return <section className={`km-dash-card ${className}`}><div className="km-card-heading"><div>{eyebrow && <small className="km-eyebrow">{eyebrow}</small>}<h2>{title}</h2></div>{action}</div>{children}</section>;
}
export function Overview({state,t,locale,onFarm,onNavigate}:{state:State;t:Translate;locale:string;onFarm:(id:number)=>void;onNavigate:(tab:string)=>void}) {
  const [district,setDistrict] = useState("");
  const [crop,setCrop] = useState("");
  const farms = useMemo(() => state.farms.filter(f => (!district || f.district === district) && (!crop || state.cycles.find(c=>c.farm_id===f.id)?.crop === crop)), [state.farms,state.cycles,district,crop]);
  const ids = new Set(farms.map(f=>f.id));
  const cases = state.cases.filter(c=>ids.has(c.farm_id));
  const alerts = (state.alerts || []).filter(a=>ids.has(a.farm_id) && !a.read);
  const tasks = state.actions.filter(a=>ids.has(a.farm_id) && !a.done).sort((a,b)=>a.due.localeCompare(b.due)).slice(0,3);
  const reviewed = cases.filter(c=>!!c.reply).length;
  const groups = Array.from(new Set(state.cycles.map(c=>c.crop)));
  const distribution = groups.map(c=>({crop:c,count:farms.filter(f=>state.cycles.find(cy=>cy.farm_id===f.id)?.crop===c).length})).filter(c=>c.count);
  const total = distribution.reduce((n,c)=>n+c.count,0);
  let offset = 0;
  const gradient = distribution.map((c,i)=>{const from=offset; offset+=c.count/total*100; return `${COLORS[i%COLORS.length]} ${from}% ${offset}%`;}).join(",");
  const action = (tab:string) => <button className="km-card-link" aria-label={t(tab)} onClick={()=>onNavigate(tab)}><ArrowUpRight size={18}/></button>;
  const metrics = [
    ["farms", farms.length, Layers], ["area", Number(farms.reduce((n,f)=>n+f.area,0).toFixed(1)), MapPin],
    ["totalScans",cases.length,ScanLine], ["pending",cases.length-reviewed,Clock3], ["unreadAlerts",alerts.length,Bell], ["expertVerifiedCount",reviewed,CircleCheck],
  ] as const;
  return <div className="km-overview">
    <div className="km-filterbar"><span><Sprout size={17}/>{t("fieldOverview")}</span><div>
      <select aria-label={t("districtFilter")} value={district} onChange={e=>setDistrict(e.target.value)}><option value="">{t("allDistricts")}</option>{Array.from(new Set(state.farms.map(f=>f.district))).map(d=><option key={d}>{d}</option>)}</select>
      <select aria-label={t("cropFilter")} value={crop} onChange={e=>setCrop(e.target.value)}><option value="">{t("allCrops")}</option>{groups.map(c=><option value={c} key={c}>{t(c)}</option>)}</select>
      {(crop || district) && <button className="textbtn" onClick={()=>{setCrop("");setDistrict("");}}>{t("clearFilters")}</button>
    </div></div>
    <div className="km-kpi-grid">{metrics.map(([key,value,Icon])=><div className={`km-kpi km-kpi-${key}`} key={key}><span className="km-kpi-icon"><Icon size={18}/></span><small>{t(key)}</small><strong>{value.toLocaleString(locale)}</strong></div>)}</div>
    <div className="km-overview-main">
      <DashboardCard title={t("farmMap")} eyebrow={t("yourNetwork")} className="km-map-card" action={action("network")}>
        {farms.length ? <Map farms={farms} onSelectFarm={onFarm}/> : <p className="km-empty-state">{t("noMatchingFarms")}</p>}
        <div className="km-map-caption"><span className="km-dot"/>{t("mapHelp")}</div>
        <div className="km-farm-chips">{farms.slice(0,5).map(f=><button className="secondary" onClick={()=>onFarm(f.id)} key={f.id}><MapPin size={13}/>{f.name}<ArrowUpRight size={13}/></button>)}</div>
      </DashboardCard>
      <div className="km-overview-rail">
        <DashboardCard title={t("cropDistribution")} action={action("cropHealth")}>
          {total ? <div className="km-crop-mix"><div className="km-donut" role="img" aria-label={distribution.map(c=>`${t(c.crop)}: ${c.count}`).join(", ")} style={{background:`conic-gradient(${gradient})`}}><div><strong>{total}</strong><small>{t("farms")}</small></div></div>
          <ul>{distribution.map((c,i)=><li key={c.crop}><span className="km-dot" style={{background:COLORS[i%COLORS.length]}}/>{t(c.crop)}<b>{c.count}</b></li>)}</ul></div> : <p className="km-empty-state">{t("noRecords")}</p>}
        </DashboardCard>
        <DashboardCard title={t("reviewQueue")} eyebrow={t("cropHealth")} className="km-review-card" action={action("cases")}>
          <div className="km-review-count"><strong>{cases.length-reviewed}</strong><span>{t("pending")}</span></div>
          <p>{t("reviewHelp")}</p><button onClick={()=>onNavigate("cases")}>{t("openReviews")}<ArrowUpRight size={16}/></button>
        </DashboardCard>
      </div>
    </div>
    <div className="km-overview-bottom">
      <WeatherSummary farms={farms} t={t} locale={locale}/>
      <DashboardCard title={t("nextActions")} action={action("calendar")}>
        {tasks.length ? <ul className="km-action-list">{tasks.map(a=><li key={a.id}><span className="km-list-icon"><CalendarIcon/></span><div><b>{t(a.kind)}</b><small>{state.farms.find(f=>f.id===a.farm_id)?.name} · {a.due}</small></div><button className="km-card-link" aria-label={t("calendar")} onClick={()=>onNavigate("calendar")}><ArrowUpRight size={16}/></button></li>)}</ul> : <p className="km-empty-state">{t("noPendingTasks")}</p>}
        <button className="km-advisory-link" onClick={()=>onNavigate("irrigationIntel")}><Droplets size={17}/>{t("planWater")}<ArrowUpRight size={16}/></button>
      </DashboardCard>
      <DashboardCard title={t("recentScans")} action={action("cases")}>
        {cases.length ? <ul className="km-action-list">{[...cases].sort((a,b)=>b.created-a.created).slice(0,3).map(c=><li key={c.id}><span className="km-list-icon"><ScanLine size={17}/></span><div><b>{state.farms.find(f=>f.id===c.farm_id)?.name}</b><small>{new Date(c.created*1000).toLocaleDateString(locale)} · #{c.id}</small><span className="km-status-pill">{t(c.reply ? "expertVerifiedCount" : c.screening.status)}</span></div></li>)}</ul> : <p className="km-empty-state">{t("noScansYet")}</p>}
      </DashboardCard>
    </div>
    {alerts.length > 0 && <DashboardCard title={t("fieldAlerts")}><ul className="km-action-list">{alerts.slice(0,3).map(a=><li key={a.id}><Bell size={18}/><div><b>{a.title}</b><p>{a.message}</p><small>{state.farms.find(f=>f.id===a.farm_id)?.name} · {t(a.severity)}</small></div></li>)}</ul></DashboardCard>}
  </div>;
}
const CalendarIcon = () => <Clock3 size={17}/>;
function WeatherSummary({farms,t,locale}:{farms:Farm[];t:Translate;locale:string}) {
  const [selected,setSelected]=useState(0);
  const farm=farms.find(f=>f.id===selected)||farms[0];
  const [weather,setWeather]=useState<Weather|null>(null);
  const [failed,setFailed]=useState(false);
  const [attempt,retry]=useState(0);
  useEffect(()=>{let active=true;setWeather(null);setFailed(false);if(farm) api<Weather>(`/farms/${farm.id}/weather`).then(w=>{if(active)setWeather(w);}).catch(()=>{if(active)setFailed(true);});return()=>{active=false;};},[farm?.id,attempt]);
  const stale=weather && (!Number.isFinite(Date.parse(weather.fetched)) || Date.now()-Date.parse(weather.fetched)>86400000);
  const day=weather?.days?.[0];
  return <DashboardCard title={t("climateIntel")} eyebrow={farm?.district} className="km-weather-card">
    {!!farms.length && <select aria-label={t("weatherFarm")} value={farm?.id} onChange={e=>setSelected(+e.target.value)}>{farms.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select>}
    {!farm ? <p className="km-empty-state">{t("noMatchingFarms")}</p> : !weather ? <p role="status">{t(failed?"weatherError":"loading")}{failed && <button className="textbtn" onClick={()=>retry(attempt+1)}>{t("retry")}</button>}</p> : stale || !day ? <p>{t("weatherError")}</p> : <>
      <div className="km-weather-now"><CloudSun size={38}/><strong>{day.temp}°<small>{t("forecastHigh")}</small></strong><span><Droplets size={15}/>{day.rain} mm<small>{t("rain")}</small></span></div>
      <div className="km-weather-days">{weather.days.slice(0,4).map(d=><div key={d.date}><small>{new Date(d.date+"T12:00:00").toLocaleDateString(locale,{weekday:"short"})}</small><Thermometer size={15}/><b>{d.temp}°</b><small>{d.rain} mm</small></div>)}</div>
      <small className="km-weather-source"><a href={weather.source} target="_blank" rel="noreferrer">Open-Meteo ↗</a> · {new Date(weather.fetched).toLocaleTimeString(locale,{hour:"2-digit",minute:"2-digit"})}</small>
    </>}
  </DashboardCard>;
}
