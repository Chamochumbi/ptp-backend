import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('../radar/ptp_observatorio.js',import.meta.url),'utf8');
function setup(){const context={window:{},document:{readyState:'loading',addEventListener(){},querySelectorAll(){return []}},URL,Intl,Date,TextEncoder,Blob,AbortController,setInterval(){},setTimeout,clearTimeout,fetch:async()=>({ok:false})};vm.runInNewContext(code,context);return context.window;}
const sample={title:'Congresso de Ciência',partnerId:'esalq',start:'2026-12-20',city:'Piracicaba',url:'https://www.esalq.usp.br/eventos/congresso'};
test('curadoria inclui os cinco temas e nove eventos com fontes específicas',()=>{const r=setup().PTPRadar;const list=r.merge([]);assert.equal(list.length,9);for(const topic of ['ciencia','tecnologia','inovacao','empregabilidade','universidades'])assert(list.some(x=>x.topics.includes(topic)));assert(list.every(x=>x.url.startsWith('https://')&&r.day(x.start)));});
test('datas impossíveis e intervalos invertidos são recusados',()=>{const r=setup().PTPRadar;assert(!r.day('2026-02-30'));assert(!r.day('2026-13-01'));assert(r.day('2028-02-29'));assert.equal(r.normalize([{...sample,start:'2026-02-30'},{...sample,end:'2026-01-01'}]).length,0);});
test('feed exige cidade, fonte HTTPS, domínio exato e conteúdo temático',()=>{const r=setup().PTPRadar;const invalid=[{...sample,city:'São Paulo'},{...sample,url:'javascript:alert(1)'},{...sample,url:'https://www.esalq.usp.br.evil.test/eventos/'},{...sample,url:'https://bad@www.esalq.usp.br/eventos/'},{...sample,url:'https://www.esalq.usp.br/'},{...sample,partnerId:'unknown'},{...sample,partnerId:'ptp',url:'https://parquetecnologico.piracicaba.sp.gov.br/events/show',title:'Show musical'}];assert.equal(r.normalize(invalid).length,0);assert.equal(r.normalize([sample]).length,1);});
test('feed vazio ou indisponível preserva curadoria e informa estado real',()=>{const r=setup().PTPRadar;r.ingest({status:'ok',items:[]});assert.equal(r.select(undefined,undefined,'2026-11-14').length,9);r.unavailable();assert.match(r.render(),/Não foi possível atualizar/);assert.equal(r.select(undefined,undefined,'2026-11-14').length,9);});
test('feed inválido não é sinalizado como atualizado',()=>{const r=setup().PTPRadar;r.ingest({status:'ok',items:{}});assert.match(r.render(),/Não foi possível atualizar/);});
test('deduplicação por fonte e por título/data entre instituições',()=>{const r=setup().PTPRadar;assert.equal(r.merge([sample,sample]).length,10);const duplicate={...sample,partnerId:'ptp',url:'https://parquetecnologico.piracicaba.sp.gov.br/events/congresso'};assert.equal(r.merge([sample,duplicate]).length,10);});
test('filtros combinam busca sem acentos, tema, instituição e período',()=>{const r=setup().PTPRadar;const q={search:'ALIMENTOS',topic:'ciencia',source:'esalq',period:'30'};assert.equal(r.select(undefined,q,'2026-11-14').length,3);q.search='';q.topic='empregabilidade';q.source='fealq';q.period='7';assert.equal(r.select(undefined,q,'2026-11-14').length,1);});
test('datas vencidas saem, eventos em andamento permanecem e período inclui hoje',()=>{const r=setup().PTPRadar;const q={search:'',topic:'all',source:'all',period:'all'};assert.equal(r.select(undefined,q,'2026-12-11').length,0);assert(r.select(undefined,q,'2026-11-18').some(x=>x.id==='boas-praticas-2026'));q.period='7';assert.equal(r.select(undefined,q,'2026-11-14').length,2);});
test('renderização escapa conteúdo externo',()=>{const r=setup().PTPRadar;r.ingest({status:'ok',items:[{...sample,title:'Ciência <img src=x onerror=alert(1)>',description:'<script>alert(1)</script>'}]});const html=r.render();assert(!html.includes('<script>alert'));assert(!html.includes('<img src=x'));assert(html.includes('&lt;img'));});
test('agenda não oferece salvar data nem exportação de calendário',()=>{const r=setup().PTPRadar;assert.equal(r.calendar,undefined);assert(!/Salvar data|data-radar-save|BEGIN:VCALENDAR|text\/calendar/.test(code));assert(!/Salvar data|data-radar-save/.test(r.render()));});
test('observatório delega agenda e preserva notícias e fomento',()=>{const w=setup();assert.match(w.PTPObservatorio.view('agenda'),/Vitrine de eventos/);assert.match(w.PTPObservatorio.view('noticias'),/Notícias do Ecossistema/);assert.match(w.PTPObservatorio.view('fomento'),/Radar de Fomento/);assert.equal(w.PTPObservatorio.normalizeData('agenda',[sample]).length,1);});

const catalog=JSON.parse(readFileSync(new URL('../radar/ptp_eventos.json',import.meta.url),'utf8'));
test('catálogo independente carrega todos os eventos e elimina diretórios públicos',()=>{const r=setup().PTPRadar;r.ingestCatalog(catalog);assert.equal(r.select(undefined,undefined,'2026-11-14').length,catalog.items.length);const html=r.render();assert(!/Consultar canal|Canais de universidades|CMCTI|Comunicar evento/.test(html));assert.match(html,/Detalhes e inscrições/);});
test('programação com datas alternadas filtra pela próxima sessão',()=>{const r=setup().PTPRadar;r.ingestCatalog(catalog);const x=catalog.items.find(x=>x.id==='simespi-metalurgia-2026');assert.equal(r.nextDay(x,'2026-11-17'),'2026-11-23');assert.equal(r.select([x],{search:'',topic:'all',source:'all',period:'1'},'2026-11-17').length,0);assert.equal(r.select([x],{search:'',topic:'all',source:'all',period:'7'},'2026-11-17').length,1);});
test('eventos distintos da mesma programação não são descartados',()=>{const r=setup().PTPRadar;r.ingestCatalog(catalog);assert.equal(r.select(undefined,{search:'',topic:'all',source:'simespi',period:'all'},'2026-11-14').length,11);});
test('catálogo vazio válido e cancelamentos retiram eventos sem ressuscitar fallback',()=>{const r=setup().PTPRadar;r.ingestCatalog({...catalog,items:catalog.items.map(x=>({...x,cancelled:true}))});assert.equal(r.select(undefined,undefined,'2026-11-14').length,0);r.unavailable();assert.equal(r.select(undefined,undefined,'2026-11-14').length,0);});
test('falha de validação preserva catálogo anterior',()=>{const r=setup().PTPRadar;r.ingestCatalog(catalog);assert.throws(()=>r.ingestCatalog({...catalog,items:[{...catalog.items[0],url:'https://evil.test/track'}]}));assert.equal(r.select(undefined,undefined,'2026-11-14').length,catalog.items.length);});
test('filtros de formato e gratuidade mantêm vínculo local',()=>{const r=setup().PTPRadar;r.ingestCatalog(catalog);const list=r.select(undefined,{search:'',topic:'all',source:'all',period:'all',modality:'Online',price:'free'},'2026-11-14');assert(list.some(x=>x.partnerId==='esalq'));assert(list.some(x=>x.id==='longevidade-intelectual-2026'));assert(list.every(x=>x.city==='Piracicaba'&&x.modality==='Online'&&/^Gratuito/.test(x.price)));});

test('edição antiga e data futura não substituem a programação confirmada',()=>{
 const r=setup().PTPRadar;r.ingestCatalog(catalog);
 for(const updatedAt of ['2026-01-01T00:00:00Z','2099-01-01T00:00:00Z'])assert.throws(()=>r.ingestCatalog({...catalog,updatedAt,items:[]}));
 assert.equal(r.select(undefined,undefined,'2026-11-14').length,catalog.items.length);
});
test('catálogo rejeitado não adiciona domínios ao conjunto confiável',()=>{
 const r=setup().PTPRadar;
 const sources=[{id:'unvalidated',name:'Fonte não validada',domains:['unvalidated.invalid']}];
 assert.throws(()=>r.ingestCatalog({...catalog,sources,items:[{...catalog.items[0],start:'invalid'}]}));
 assert.equal(r.normalize([{...sample,partnerId:'unvalidated',url:'https://unvalidated.invalid/evento'}]).length,0);
});
test('curadoria antiga tem aviso visível e não anuncia atualização recente',()=>{
 const r=setup().PTPRadar;r.ingestCatalog(catalog);const html=r.render();
 assert.match(html,/Há mais de sete dias sem nova curadoria/);assert(!html.includes('Programação atualizada.'));
});
